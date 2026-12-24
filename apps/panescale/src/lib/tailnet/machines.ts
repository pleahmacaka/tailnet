import type { ControlPlaneKind, TailnetNode, TailnetUser } from "@tailnet/core"
import type { HeadscaleNode, RegisterMethod } from "@tailnet/headscale"
import type { TailscaleDevice } from "@tailnet/tailscale"
import { plural, realDate, timeAgo } from "./format.ts"
import type { HostInfo } from "./hosts.ts"
import { type Person, toPerson } from "./people.ts"
import {
  isExitRoute,
  type RouteView,
  type Serving,
  toRouteViews
} from "./routes.ts"

const DAY = 86_400_000

/** How long before a key expires the machine starts asking for attention. */
export const EXPIRY_WARNING_DAYS = 7

export interface Attention {
  kind: "expired" | "expiring" | "routes" | "approval" | "copied" | "update"
  /** The reason in a few words, ready to show on the row. */
  label: string
}

export interface MachineView {
  id: string
  name: string
  hostname: string
  fqdn: string
  /** `null` for a tagged machine, which belongs to its tags. */
  owner: Person | null
  addresses: string[]
  tags: string[]
  online: boolean
  createdAt: string | null
  lastSeen: string | null
  /** `null` when the key never expires. */
  expires: string | null
  ephemeral: boolean
  os: string
  clientVersion: string
  routes: RouteView[]
  /** Shared in from another tailnet, so only that tailnet can change it. */
  external: boolean
  /** `false` while device approval on Tailscale holds it back. */
  authorized: boolean
  /** The machine PaneScale itself runs on. */
  isSelf: boolean
  attention: Attention[]
}

/** The rarely needed rest, which only the machine's own page shows. */
export interface MachineDetails {
  nodeKey: string
  machineKey: string
  discoKey: string
  registeredWith: string
  authKey: string
  /**
   * The expiry that comes back when it is turned on again. Tailscale keeps it;
   * Headscale starts over.
   */
  storedExpiry: string | null
}

export interface MachineContext {
  kind: ControlPlaneKind
  hosts?: Map<string, HostInfo>
  /** Turns the login of an owner into a name. */
  users?: TailnetUser[]
  now?: number
}

const REGISTER_METHODS: Record<RegisterMethod, string> = {
  REGISTER_METHOD_UNSPECIFIED: "",
  REGISTER_METHOD_AUTH_KEY: "Auth key",
  REGISTER_METHOD_CLI: "Approved by an administrator",
  REGISTER_METHOD_OIDC: "Identity provider"
}

function describeWaiting(routes: RouteView[]): string {
  const waiting = routes.filter(route => route.state === "waiting")
  const subnets = waiting.filter(route => !route.isExit).length
  const parts = [
    waiting.length > subnets && "Exit node",
    subnets > 0 && plural(subnets, "route")
  ].filter(Boolean)

  return parts.length ? `${parts.join(" and ")} waiting for approval` : ""
}

function toAttention(
  machine: Omit<MachineView, "attention">,
  device: TailscaleDevice | undefined,
  now: number
): Attention[] {
  // nothing here can be acted on for a machine another tailnet owns
  if (machine.external) return []

  const reasons: Attention[] = []
  if (!machine.authorized) {
    reasons.push({ kind: "approval", label: "Waiting for device approval" })
  }

  if (machine.expires) {
    const left = Date.parse(machine.expires) - now
    const when = timeAgo(machine.expires, now)

    if (left <= 0) {
      reasons.push({ kind: "expired", label: `Key expired ${when}` })
    } else if (left <= EXPIRY_WARNING_DAYS * DAY) {
      reasons.push({ kind: "expiring", label: `Key expires ${when}` })
    }
  }

  const waiting = describeWaiting(machine.routes)
  if (waiting) reasons.push({ kind: "routes", label: waiting })

  if (device?.multipleConnections) {
    reasons.push({ kind: "copied", label: "Two machines share this node key" })
  }

  if (device?.updateAvailable) {
    reasons.push({ kind: "update", label: "Client update available" })
  }

  return reasons
}

/** Headscale names the machine that carries each approved route. */
function servedRoutes(node: TailnetNode): string[] {
  return (node.raw as HeadscaleNode).subnetRoutes
}

function routeServers(nodes: TailnetNode[]): Serving["servers"] {
  return new Map(
    nodes.flatMap(node =>
      servedRoutes(node)
        .filter(route => !isExitRoute(route))
        .map(route => [route, { id: node.id, name: node.name }] as const)
    )
  )
}

export function toMachineViews(
  nodes: TailnetNode[],
  context: MachineContext
): MachineView[] {
  const { kind, hosts, users = [], now = Date.now() } = context
  const servers =
    kind === "headscale" ? routeServers(nodes) : new Map<string, never>()

  return nodes.map(node => {
    const host = hosts?.get(node.nodeKey)
    const device =
      kind === "tailscale" ? (node.raw as TailscaleDevice) : undefined

    const machine = {
      id: node.id,
      name: node.name,
      hostname: node.hostname,
      fqdn: node.fqdn || host?.dnsName || "",
      owner: toPerson(node.owner, users),
      addresses: node.addresses,
      tags: node.tags,
      online: node.online,
      createdAt: realDate(node.createdAt),
      lastSeen: realDate(node.lastSeen),
      expires: realDate(node.expires),
      ephemeral: node.ephemeral,
      os: node.os || host?.os || "",
      clientVersion: node.clientVersion || host?.clientVersion || "",
      routes: toRouteViews(
        node,
        kind === "headscale" ? { routes: servedRoutes(node), servers } : null
      ),
      external: device?.isExternal ?? false,
      authorized: device?.authorized ?? true,
      isSelf: host?.isSelf ?? false
    }

    return {
      ...machine,
      attention: toAttention(machine, device, now)
    }
  })
}

export function toMachineDetails(
  node: TailnetNode,
  kind: ControlPlaneKind
): MachineDetails {
  if (kind === "tailscale") {
    const device = node.raw as TailscaleDevice

    return {
      nodeKey: node.nodeKey,
      machineKey: device.machineKey,
      discoKey: "",
      registeredWith: "",
      authKey: "",
      storedExpiry: realDate(device.expires)
    }
  }

  const raw = node.raw as HeadscaleNode

  return {
    nodeKey: node.nodeKey,
    machineKey: raw.machineKey,
    discoKey: raw.discoKey,
    registeredWith: REGISTER_METHODS[raw.registerMethod] ?? "",
    authKey: raw.preAuthKey?.key ?? "",
    storedExpiry: null
  }
}

/** What someone about to expire keys has to know, for one machine or several. */
export function expiryConsequence(kind: ControlPlaneKind, one = true): string {
  const [cut, back, on] = one
    ? ["It is cut off right away", "It comes back", "it"]
    : ["They are cut off right away", "They come back", "each of them"]
  const signIn = `someone signs in on ${on} again`

  // Headscale lets an expired machine back in as soon as its date moves
  return kind === "headscale"
    ? `${cut}. ${back} when ${signIn}, or when you set a later expiry date.`
    : `${cut}. ${back} only when ${signIn}.`
}
