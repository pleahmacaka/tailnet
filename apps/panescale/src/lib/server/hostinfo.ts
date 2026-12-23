import { setTimeout as wait } from "node:timers/promises"
import type { Hostinfo } from "@tailnet/tailscaled"
import { type HostInfo, hostsByNodeKey } from "#lib/tailnet/hosts.ts"
import { daemon } from "./tailscaled.ts"

/** What a machine reports about its own system. */
export interface HostDetails {
  clientVersion: string
  osVersion: string
}

// a page never waits longer than this for something it can do without
const DEADLINE = 1000

const HOSTS_TTL = 5000
const DETAILS_TTL = 60_000

// versions take one request per machine, too many to ask for on a large tailnet
const MAX_VERSIONED = 250

const cache = new Map<string, { at: number; value: Promise<unknown> }>()

function cached<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>
): Promise<T | null> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl) return hit.value as Promise<T | null>

  const value = Promise.race([
    load().catch(() => null),
    wait(DEADLINE, null, { ref: false })
  ])
  cache.set(key, { at: Date.now(), value })

  return value
}

type Distro = { distro?: string; distroVersion?: string }

function toDetails(hostinfo: Hostinfo & Distro): HostDetails {
  return {
    clientVersion: hostinfo.ipnVersion ?? "",
    osVersion: [hostinfo.distro, hostinfo.distroVersion ?? hostinfo.osVersion]
      .filter(Boolean)
      .join(" ")
  }
}

/** The system details of one machine, or `null` when the daemon cannot say. */
export async function hostDetails(
  address: string
): Promise<HostDetails | null> {
  const whois = await cached(`whois ${address}`, DETAILS_TTL, () =>
    daemon.whois(address)
  )

  return whois?.node?.hostinfo ? toDetails(whois.node.hostinfo) : null
}

/**
 * The machines the local daemon can see, by node key. Empty when there is no
 * daemon to ask, which is a normal way to run PaneScale.
 */
export async function localHosts(): Promise<Map<string, HostInfo>> {
  const status = await cached("status", HOSTS_TTL, () => daemon.status())

  return status ? hostsByNodeKey(status) : new Map()
}

/**
 * The same with client versions, for a control plane that does not report them.
 * The daemon is asked about every machine separately, so this only happens
 * where that is a round trip on a socket and not a new `tailscale` process.
 */
export async function localHostsWithVersions(): Promise<Map<string, HostInfo>> {
  const hosts = await localHosts()
  if (daemon.transport.useCli || hosts.size > MAX_VERSIONED) return hosts

  const entries = await Promise.all(
    [...hosts].map(async ([nodeKey, host]) => {
      const details = await hostDetails(host.address)

      return [
        nodeKey,
        { ...host, clientVersion: details?.clientVersion ?? "" }
      ] as const
    })
  )

  return new Map(entries)
}
