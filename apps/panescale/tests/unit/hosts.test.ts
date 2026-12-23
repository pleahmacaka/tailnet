import { expect, test } from "bun:test"
import type { PeerStatus, Status } from "@tailnet/tailscaled"
import { hostsByNodeKey } from "../../src/lib/tailnet/hosts.ts"
import { toMachineViews } from "../../src/lib/tailnet/machines.ts"
import { headscaleNode } from "./fixtures.ts"

const peer = (publicKey: string, rest: Partial<PeerStatus> = {}) =>
  ({
    publicKey,
    os: "linux",
    dnsName: "db.example.net.",
    tailscaleIps: ["100.64.0.2"],
    active: false,
    curAddr: "",
    relay: "",
    rxBytes: 0,
    txBytes: 0,
    ...rest
  }) as PeerStatus

const status = (self: PeerStatus, ...peers: PeerStatus[]) =>
  ({
    self,
    peer: Object.fromEntries(peers.map(entry => [entry.publicKey, entry]))
  }) as Status

test("machines are matched to daemon peers by node key", () => {
  const hosts = hostsByNodeKey(
    status(peer("nodekey:1"), peer("nodekey:2", { os: "windows" }))
  )
  const views = toMachineViews(
    [
      headscaleNode({ id: "1", nodeKey: "nodekey:1" }),
      headscaleNode({ id: "2", nodeKey: "nodekey:2" }),
      headscaleNode({ id: "3", nodeKey: "nodekey:3" })
    ],
    { kind: "headscale", hosts }
  )

  expect(views.map(({ os, isSelf }) => [os, isSelf])).toEqual([
    ["linux", true],
    ["windows", false],
    ["", false]
  ])
  expect(views[0]?.fqdn).toBe("db.example.net")
})

test("a path is only claimed while there is traffic", () => {
  const paths = [
    peer("idle", { curAddr: "192.0.2.1:41641", relay: "fra" }),
    peer("direct", { active: true, curAddr: "192.0.2.1:41641", relay: "fra" }),
    peer("relay", { active: true, relay: "fra" }),
    peer("nothing", { active: true })
  ]
  const hosts = hostsByNodeKey(status(peer("me"), ...paths))

  expect(
    paths.map(({ publicKey }) => {
      const host = hosts.get(publicKey)

      return [host?.connection, host?.via]
    })
  ).toEqual([
    ["idle", ""],
    ["direct", "192.0.2.1:41641"],
    ["relay", "fra"],
    ["idle", ""]
  ])
  expect(hosts.get("me")?.connection).toBe("self")
})

test("a daemon without peers is not an error", () => {
  expect(hostsByNodeKey({} as Status).size).toBe(0)
})
