import type { ControlPlaneKind } from "@tailnet/core"
import {
  AccessDeniedError,
  DaemonUnreachableError,
  type LoginProfile,
  type PingResult,
  type Prefs,
  type Status
} from "@tailnet/tailscaled"
import { PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import { parseRoute } from "#lib/server/cidr.ts"
import { parseControlUrl } from "#lib/server/control-url.ts"
import { FormError } from "#lib/server/errors.ts"
import { mutate, optionalText, text } from "#lib/server/forms.ts"
import { requirePlane } from "#lib/server/planes.ts"
import { change, daemon, operatorHelp, ping } from "#lib/server/tailscaled.ts"
import {
  toOfferView,
  toPeerViews,
  toSelfView,
  withExitNode
} from "#lib/tailnet/devices.ts"
import {
  controlKind,
  isSwitchField,
  LAN_SWITCH,
  PREF_SWITCHES,
  switchValues,
  TAILSCALE_CONTROL_URL
} from "#lib/tailnet/prefs.ts"

/** Listing profiles needs the right to change things, so it doubles as a check. */
async function readProfiles(): Promise<LoginProfile[] | null> {
  try {
    return await daemon.profiles.fetch()
  } catch (error) {
    if (error instanceof AccessDeniedError) return null

    throw error
  }
}

const LINK_PATIENCE = 10_000

/** Waits until the control server sent a link, or until it clearly will not. */
async function hasLoginLink(): Promise<boolean> {
  const deadline = Date.now() + LINK_PATIENCE

  while (Date.now() < deadline) {
    const { authUrl, backendState } = await daemon.status(false)
    if (authUrl || backendState === "Running") return true

    await new Promise(resolve => setTimeout(resolve, 250))
  }

  return false
}

/** Machine ids by node key, or `null` when the control plane cannot say. */
async function readMachines(kind: ControlPlaneKind) {
  try {
    const nodes = await requirePlane(kind).nodes.fetch()

    return new Map(nodes.map(node => [node.nodeKey, node.id]))
  } catch {
    return null
  }
}

/** Finds this machine on the control plane its daemon logged in to. */
async function findControl(planes: PlaneView[], prefs: Prefs, status: Status) {
  const kind = controlKind(prefs.controlUrl)
  const plane = planes.find(candidate => candidate.kind === kind)
  // the same health check already ran, so a dead server is not waited for twice
  const ids = plane?.health.status === "ok" ? await readMachines(kind) : null

  const membership = () => {
    if (!plane) return "unconfigured"
    if (!ids) return "unknown"

    return ids.has(status.self.publicKey) ? "member" : "stranger"
  }

  return {
    control: {
      kind,
      label: PLANE_LABELS[kind],
      url: prefs.controlUrl || TAILSCALE_CONTROL_URL,
      target: plane?.target ?? "",
      membership: membership()
    } as const,
    hrefOf(nodeKey: string) {
      const id = ids?.get(nodeKey)

      return id === undefined ? null : `/${kind}/machines/${id}`
    }
  }
}

/** The server a logged out machine most likely belongs to. */
function suggestLogin(planes: PlaneView[], { controlUrl }: Prefs): string {
  if (controlKind(controlUrl) === "headscale") return controlUrl

  const headscale = planes.find(({ kind }) => kind === "headscale")

  return headscale?.target ?? TAILSCALE_CONTROL_URL
}

export async function load({ parent }) {
  const { planes } = await parent()

  try {
    const [status, prefs, profiles, profile] = await Promise.all([
      daemon.status(),
      daemon.prefs.fetch(),
      readProfiles(),
      daemon.profiles.current()
    ])
    const { control, hrefOf } = await findControl(planes, prefs, status)
    const self = toSelfView(status)

    return {
      reachable: true as const,
      canChange: profiles !== null,
      operator: operatorHelp(),
      backend: {
        state: status.backendState,
        version: status.version.split("-")[0],
        authUrl: status.authUrl ?? "",
        health: status.health ?? [],
        tailnet: status.currentTailnet?.name ?? "",
        magicDnsSuffix: status.magicDnsSuffix ?? "",
        update: status.clientVersion?.latestVersion ?? ""
      },
      self: { ...self, href: hrefOf(self.nodeKey) },
      control,
      loginUrl: suggestLogin(planes, prefs),
      peers: toPeerViews(status).map(peer => ({
        ...peer,
        href: hrefOf(peer.nodeKey)
      })),
      switches: switchValues(prefs),
      exitNodeId: prefs.exitNodeId,
      offer: toOfferView(prefs.advertiseRoutes, status.self.allowedIps),
      profiles: (profiles ?? []).map(entry => ({
        id: entry.id,
        name: entry.name,
        tailnet: entry.networkProfile.domainName,
        controlUrl: entry.controlUrl,
        current: entry.id === profile?.id
      }))
    }
  } catch (error) {
    if (!(error instanceof DaemonUnreachableError)) throw error

    return { reachable: false as const, reason: error.message }
  }
}

function pathOf({ endpoint, peerRelay, derpRegionCode }: PingResult): string {
  if (endpoint) return `directly at ${endpoint}`

  return `through relay ${peerRelay || derpRegionCode || "unknown"}`
}

const labelOf = (field: string) =>
  [...PREF_SWITCHES, LAN_SWITCH].find(entry => entry.field === field)?.label

export const actions = {
  /** Patches one preference, so a page left open cannot undo the others. */
  setSwitch: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const field = text(form, "field")
      if (!isSwitchField(field)) throw new FormError(`Unknown setting ${field}`)

      const on = text(form, "value") === "on"
      await change(() => daemon.prefs.edit({ [field]: on }))

      return { message: `${labelOf(field)} is ${on ? "on" : "off"}` }
    })
  },

  setExitNode: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const exitNodeId = optionalText(form, "exitNodeId") ?? ""
      // an exit node chosen by address would otherwise win over the id
      await change(() => daemon.prefs.edit({ exitNodeId, exitNodeIp: "" }))

      return {
        message: exitNodeId
          ? "This machine's traffic now leaves through the exit node"
          : "This machine's traffic leaves directly again"
      }
    })
  },

  offerExitNode: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const offer = text(form, "value") === "on"
      await change(async () => {
        const { advertiseRoutes } = await daemon.prefs.fetch()
        await daemon.prefs.edit({
          advertiseRoutes: withExitNode(advertiseRoutes, offer)
        })
      })

      return {
        message: offer
          ? "Offered as an exit node"
          : "No longer offered as an exit node"
      }
    })
  },

  addRoute: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const route = parseRoute(text(form, "route"))
      await change(async () => {
        const { advertiseRoutes } = await daemon.prefs.fetch()
        await daemon.prefs.edit({
          advertiseRoutes: [...new Set([...(advertiseRoutes ?? []), route])]
        })
      })

      return { message: `Advertising ${route}` }
    })
  },

  removeRoute: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const route = text(form, "route")
      await change(async () => {
        const { advertiseRoutes } = await daemon.prefs.fetch()
        await daemon.prefs.edit({
          advertiseRoutes: (advertiseRoutes ?? []).filter(
            entry => entry !== route
          )
        })
      })

      return { message: `Stopped advertising ${route}` }
    })
  },

  ping: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const name = text(form, "name")
      const pong = await change(() => ping(text(form, "ip")))
      if (!pong) throw new FormError(`${name} did not answer`)
      if (pong.err) throw new FormError(`Could not ping ${name}: ${pong.err}`)

      const ms = Math.max(1, Math.round((pong.latencySeconds ?? 0) * 1000))

      return { message: `${name} answered in ${ms} ms, ${pathOf(pong)}` }
    })
  },

  connect: async () =>
    mutate(async () => {
      await change(() => daemon.prefs.edit({ wantRunning: true }))

      return { message: "Connecting" }
    }),

  disconnect: async () =>
    mutate(async () => {
      await change(() => daemon.prefs.edit({ wantRunning: false }))

      return { message: "Disconnected from the tailnet" }
    }),

  /** Names the server every time: logging out resets it to Tailscale's. */
  login: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      const controlUrl = parseControlUrl(text(form, "controlUrl"))

      await change(async () => {
        // the daemon only reads the server's address while it starts
        await daemon.start({ updatePrefs: { controlUrl, wantRunning: true } })
        await daemon.login()
      })
      if (!(await hasLoginLink())) {
        throw new FormError(`${controlUrl} did not answer with a login link`)
      }

      return { message: "The login link is ready" }
    })
  },

  switchProfile: async ({ request }) => {
    const form = await request.formData()

    return mutate(async () => {
      await change(() => daemon.profiles.switch(text(form, "id")))

      return { message: `Switched to ${text(form, "name")}` }
    })
  },

  logout: async () =>
    mutate(async () => {
      await change(() => daemon.logout())

      return { message: "Logged out" }
    }),

  reset: async () =>
    mutate(async () => {
      await change(() => daemon.resetAuth())

      return { message: "Every profile was removed" }
    })
}
