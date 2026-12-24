import type { PeerStatus, Status } from "@tailnet/tailscaled"
import { shortName, timeAgo } from "./format.ts"

/** How packets reach a peer. Tailscale only knows while there is traffic. */
export type Connection =
  | { kind: "direct"; via: string }
  | { kind: "relayed"; via: string }
  | { kind: "idle" }
  | { kind: "offline"; lastSeen: string }

export interface PeerView {
  id: string
  name: string
  dnsName: string
  nodeKey: string
  owner: string
  os: string
  addresses: string[]
  tags: string[]
  online: boolean
  connection: Connection
  offersExitNode: boolean
  isExitNode: boolean
  rxBytes: number
  txBytes: number
}

export interface SelfView {
  name: string
  dnsName: string
  nodeKey: string
  addresses: string[]
  tags: string[]
  relay: string
}

const withoutDot = (name: string) => name.replace(/\.$/, "")

function connection(peer: PeerStatus, now: number): Connection {
  if (!peer.online) {
    return { kind: "offline", lastSeen: timeAgo(peer.lastSeen, now) }
  }
  if (!peer.active) return { kind: "idle" }
  if (peer.curAddr) return { kind: "direct", via: peer.curAddr }
  if (peer.peerRelay) return { kind: "relayed", via: peer.peerRelay }
  if (peer.relay) return { kind: "relayed", via: peer.relay }

  return { kind: "idle" }
}

export function toSelfView(status: Status): SelfView {
  const { self } = status

  return {
    name: shortName(self.dnsName, self.hostName),
    dnsName: withoutDot(self.dnsName),
    nodeKey: self.publicKey,
    addresses: self.tailscaleIps,
    tags: self.tags ?? [],
    relay: self.relay
  }
}

export function toPeerViews(status: Status, now = Date.now()): PeerView[] {
  return Object.values(status.peer ?? {})
    .map(peer => {
      const tags = peer.tags ?? []

      return {
        id: peer.id,
        name: shortName(peer.dnsName, peer.hostName),
        dnsName: withoutDot(peer.dnsName),
        nodeKey: peer.publicKey,
        owner: tags.length ? "" : (status.user?.[peer.userId]?.loginName ?? ""),
        os: peer.os,
        addresses: peer.tailscaleIps,
        tags,
        online: peer.online,
        connection: connection(peer, now),
        offersExitNode: peer.exitNodeOption,
        isExitNode: peer.exitNode,
        rxBytes: peer.rxBytes,
        txBytes: peer.txBytes
      }
    })
    .sort(
      (a, b) =>
        Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)
    )
}

export interface RouteView {
  route: string
  /** Whether the control plane lets this machine serve it. */
  granted: boolean
}

const EXIT_ROUTES = ["0.0.0.0/0", "::/0"]

/** What this machine offers to the tailnet, and what of it was approved. */
export function toOfferView(
  advertised: string[] | null,
  allowed: string[] | undefined
) {
  const offered = advertised ?? []
  const granted = new Set(allowed)

  return {
    routes: offered
      .filter(route => !EXIT_ROUTES.includes(route))
      .map((route): RouteView => ({ route, granted: granted.has(route) })),
    exitNode: EXIT_ROUTES.some(route => offered.includes(route)),
    exitNodeGranted: EXIT_ROUTES.some(route => granted.has(route))
  }
}

/** Offers or withdraws this machine as an exit node, leaving routes alone. */
export function withExitNode(advertised: string[] | null, offer: boolean) {
  const routes = (advertised ?? []).filter(
    route => !EXIT_ROUTES.includes(route)
  )

  return offer ? [...routes, ...EXIT_ROUTES] : routes
}
