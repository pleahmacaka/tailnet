import { expect, test } from "bun:test"
import { initials, toUserViews } from "../../src/lib/tailnet/users.ts"
import { isHeadscaleBefore } from "../../src/lib/tailnet/version.ts"
import { headscaleNode, user } from "./fixtures.ts"

test("machines are counted by owner, tagged ones belong to nobody", () => {
  const views = toUserViews(
    [user("bob", { provider: "" }), user("alice", { provider: "oidc" })],
    [
      headscaleNode(),
      headscaleNode({ id: "2" }),
      headscaleNode({ id: "3", owner: null, tags: ["tag:server"] })
    ],
    "headscale"
  )

  expect(
    views.map(({ name, machineCount, provider }) => [
      name,
      machineCount,
      provider
    ])
  ).toEqual([
    ["alice", 2, "oidc"],
    ["bob", 0, ""]
  ])
})

test("initials stand in for a missing picture", () => {
  expect(initials({ name: "alice", displayName: "" })).toBe("AL")
  expect(initials({ name: "alice", displayName: "Alice Example" })).toBe("AE")
  expect(initials({ name: "a.jones@example.com", displayName: "" })).toBe("AJ")
  expect(initials({ name: "", displayName: "" })).toBe("")
})

test("a server without a release number counts as new", () => {
  expect(isHeadscaleBefore("v0.28.0", 29)).toBe(true)
  expect(isHeadscaleBefore("0.29.9", 29)).toBe(false)
  expect(isHeadscaleBefore("v1.0.0", 29)).toBe(false)
  expect(isHeadscaleBefore("dev", 29)).toBe(false)
  expect(isHeadscaleBefore(null, 29)).toBe(false)
})
