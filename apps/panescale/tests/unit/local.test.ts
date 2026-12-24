import { describe, expect, test } from "bun:test"
import type { PeerStatus, Status } from "@tailnet/tailscaled"
import { parseRoute } from "#lib/server/cidr.ts"
import { parseControlUrl } from "#lib/server/control-url.ts"
import { FormError } from "#lib/server/errors.ts"
import { toOfferView, toPeerViews, withExitNode } from "#lib/tailnet/devices.ts"
import { controlKind } from "#lib/tailnet/prefs.ts"

const peer = (fields: Partial<PeerStatus>) =>
  ({
    id: "1",
    dnsName: "db.dev.internal.",
    hostName: "db",
    publicKey: "nodekey:1",
    online: true,
    active: true,
    curAddr: "",
    relay: "fra",
    lastSeen: "0001-01-01T00:00:00Z",
    ...fields
  }) as PeerStatus

const statusWith = (...peers: PeerStatus[]) =>
  ({
    peer: Object.fromEntries(peers.map(entry => [entry.id, entry])),
    user: { "7": { loginName: "alice" } }
  }) as unknown as Status

const viewOf = (fields: Partial<PeerStatus>) =>
  toPeerViews(statusWith(peer(fields)))[0]

describe("peers", () => {
  test("say how packets reach them", () => {
    expect(viewOf({ curAddr: "10.0.0.2:41641" })?.connection).toEqual({
      kind: "direct",
      via: "10.0.0.2:41641"
    })
    expect(viewOf({})?.connection).toEqual({ kind: "relayed", via: "fra" })
    expect(viewOf({ peerRelay: "10.0.0.9:7" })?.connection).toEqual({
      kind: "relayed",
      via: "10.0.0.9:7"
    })
  })

  test("without traffic have no connection to report", () => {
    // the daemon keeps the last address around after the traffic stops
    const idle = viewOf({ active: false, curAddr: "10.0.0.2:41641" })

    expect(idle?.connection).toEqual({ kind: "idle" })
    expect(viewOf({ online: false })?.connection.kind).toBe("offline")
  })

  test("that are tagged have no owner", () => {
    const owned = { userId: 7 } as Partial<PeerStatus>

    expect(viewOf(owned)?.owner).toBe("alice")
    expect(viewOf({ ...owned, tags: ["tag:server"] })?.owner).toBe("")
  })

  test("are sorted with the online ones first", () => {
    const views = toPeerViews(
      statusWith(
        peer({ id: "1", dnsName: "a.x.", online: false }),
        peer({ id: "2", dnsName: "c.x." }),
        peer({ id: "3", dnsName: "b.x." })
      )
    )

    expect(views.map(({ name }) => name)).toEqual(["b", "c", "a"])
  })
})

describe("offers", () => {
  test("keep the exit node apart from the subnets", () => {
    const offer = toOfferView(
      ["10.0.0.0/24", "10.1.0.0/24", "0.0.0.0/0", "::/0"],
      ["100.64.0.1/32", "10.0.0.0/24"]
    )

    expect(offer).toEqual({
      routes: [
        { route: "10.0.0.0/24", granted: true },
        { route: "10.1.0.0/24", granted: false }
      ],
      exitNode: true,
      exitNodeGranted: false
    })
  })

  test("of an exit node leave the subnets alone", () => {
    const offered = withExitNode(["10.0.0.0/24"], true)

    expect(offered).toEqual(["10.0.0.0/24", "0.0.0.0/0", "::/0"])
    expect(withExitNode(offered, true)).toEqual(offered)
    expect(withExitNode(offered, false)).toEqual(["10.0.0.0/24"])
    expect(withExitNode(null, false)).toEqual([])
  })
})

describe("parseRoute", () => {
  test.each([
    "10.0.0.0/24",
    "10.0.0.1/32",
    "0.0.0.0/0",
    "192.168.50.128/25",
    "fd00::/8",
    "fd7a:115c:a1e0::1/128",
    "2001:db8:0:1::/64"
  ])("accepts %s", route => {
    expect(parseRoute(route)).toBe(route)
  })

  test.each([
    "",
    "10.0.0.0",
    "10.0.0.0/",
    "10.0.0.0/33",
    "10.0.0.0/24/8",
    "10.0.0/24",
    "example.com/24",
    "fd00::/129",
    "::ffff:10.0.0.0/120"
  ])("refuses %p", route => {
    expect(() => parseRoute(route)).toThrow(FormError)
  })

  test.each(["10.0.0.1/24", "192.168.50.64/25", "2001:db8::1/64"])(
    "refuses %s, which has host bits",
    route => {
      expect(() => parseRoute(route)).toThrow("address inside a subnet")
    }
  )
})

describe("control servers", () => {
  test("are told apart by their address", () => {
    expect(controlKind("")).toBe("tailscale")
    expect(controlKind("https://controlplane.tailscale.com")).toBe("tailscale")
    expect(controlKind("https://login.tailscale.com/")).toBe("tailscale")
    expect(controlKind("https://headscale.example.com")).toBe("headscale")
    expect(controlKind("https://tailscale.com.example.org")).toBe("headscale")
  })

  test("need a web address", () => {
    expect(parseControlUrl("https://hs.example.com/")).toBe(
      "https://hs.example.com"
    )
    expect(() => parseControlUrl("hs.example.com")).toThrow(FormError)
    expect(() => parseControlUrl("file:///etc/passwd")).toThrow(FormError)
  })
})
