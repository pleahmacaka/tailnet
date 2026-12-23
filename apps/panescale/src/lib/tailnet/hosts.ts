import type { PeerStatus, Status } from "@tailnet/tailscaled"
import { realDate } from "./format.ts"

/** What the daemon next to PaneScale knows about a machine on its tailnet. */
export interface HostInfo {
  isSelf: boolean
  address: string
  os: string
  /** Empty until someone asks the daemon about this machine alone. */
  clientVersion: string
  dnsName: string
  /** How packets get there from here. `idle` until something talks to it. */
  connection: "self" | "direct" | "peer-relay" | "relay" | "idle"
  /** The address or relay behind {@link HostInfo.connection}. */
  via: string
  rxBytes: number
  txBytes: number
  lastHandshake: string | null
}

function toConnection(peer: PeerStatus): Pick<HostInfo, "connection" | "via"> {
  if (!peer.active) return { connection: "idle", via: "" }
  if (peer.curAddr) return { connection: "direct", via: peer.curAddr }
  if (peer.peerRelay) return { connection: "peer-relay", via: peer.peerRelay }
  if (peer.relay) return { connection: "relay", via: peer.relay }

  return { connection: "idle", via: "" }
}

function toHostInfo(peer: PeerStatus, isSelf: boolean): HostInfo {
  return {
    isSelf,
    address: peer.tailscaleIps?.[0] ?? "",
    os: peer.os,
    clientVersion: "",
    dnsName: peer.dnsName.replace(/\.$/, ""),
    ...(isSelf ? { connection: "self" as const, via: "" } : toConnection(peer)),
    rxBytes: peer.rxBytes,
    txBytes: peer.txBytes,
    lastHandshake: realDate(peer.lastHandshake)
  }
}

/**
 * Indexes the daemon's peers by node key, which is what a control plane knows
 * them by. On a different tailnet no key matches, so nothing gets mixed up.
 */
export function hostsByNodeKey(status: Status): Map<string, HostInfo> {
  const hosts = new Map(
    Object.values(status.peer ?? {}).map(peer => [
      peer.publicKey,
      toHostInfo(peer, false)
    ])
  )
  if (status.self) {
    hosts.set(status.self.publicKey, toHostInfo(status.self, true))
  }

  return hosts
}
