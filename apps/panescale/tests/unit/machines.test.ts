import { describe, expect, test } from "bun:test"
import {
  expiryConsequence,
  type MachineContext,
  toMachineDetails,
  toMachineViews
} from "../../src/lib/tailnet/machines.ts"
import { headscaleNode, inDays, NOW, tailscaleNode } from "./fixtures.ts"

function attention(
  node: ReturnType<typeof headscaleNode>,
  kind: MachineContext["kind"] = "headscale"
) {
  const [machine] = toMachineViews([node], { kind, now: NOW })

  return machine?.attention.map(({ kind, label }) => `${kind}: ${label}`)
}

describe("why a machine needs attention", () => {
  test("nothing on a healthy machine", () => {
    expect(attention(headscaleNode({ expires: inDays(30) }))).toEqual([])
    expect(attention(headscaleNode({ expires: null }))).toEqual([])
  })

  test("an expired key and one about to expire", () => {
    expect(attention(headscaleNode({ expires: inDays(-3) }))).toEqual([
      "expired: Key expired 3 days ago"
    ])
    expect(attention(headscaleNode({ expires: inDays(6.9) }))).toEqual([
      "expiring: Key expires in 7 days"
    ])
    expect(attention(headscaleNode({ expires: inDays(7.1) }))).toEqual([])
  })

  test("Go's zero time is not an expired key", () => {
    expect(
      attention(headscaleNode({ expires: "0001-01-01T00:00:00Z" }))
    ).toEqual([])
  })

  test("routes waiting for approval, with both exit routes as one", () => {
    const routes = ["0.0.0.0/0", "::/0", "10.0.0.0/24", "192.168.1.0/24"]

    expect(attention(headscaleNode({ advertisedRoutes: routes }))).toEqual([
      "routes: Exit node and 2 routes waiting for approval"
    ])
    expect(
      attention(
        headscaleNode({
          advertisedRoutes: routes,
          enabledRoutes: ["0.0.0.0/0", "::/0", "10.0.0.0/24"]
        })
      )
    ).toEqual(["routes: 1 route waiting for approval"])
  })

  test("what only Tailscale reports", () => {
    expect(
      attention(
        tailscaleNode({}, { authorized: false, updateAvailable: true }),
        "tailscale"
      )
    ).toEqual([
      "approval: Waiting for device approval",
      "update: Client update available"
    ])
  })

  test("nothing on a shared machine, since nobody here can act on it", () => {
    const shared = tailscaleNode(
      { expires: inDays(-1) },
      { isExternal: true, authorized: false, updateAvailable: true }
    )

    expect(attention(shared, "tailscale")).toEqual([])
  })
})

describe("machine details", () => {
  test("the expiry Tailscale brings back is kept while expiry is off", () => {
    const node = tailscaleNode(
      { expires: null },
      { expires: inDays(-2), machineKey: "mkey:1" }
    )

    expect(toMachineDetails(node, "tailscale").storedExpiry).toBe(inDays(-2))
    expect(toMachineDetails(headscaleNode(), "headscale").storedExpiry).toBe(
      null
    )
  })

  test("only Headscale lets a later date bring a machine back", () => {
    expect(expiryConsequence("headscale")).toContain("set a later expiry date")
    expect(expiryConsequence("tailscale")).not.toContain("later")
  })
})
