import { describe, expect, test } from "bun:test"
import { personLabel, toPerson } from "../../src/lib/tailnet/people.ts"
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
  expect(initials("alice")).toBe("AL")
  expect(initials("Alice Example")).toBe("AE")
  expect(initials("a.jones")).toBe("AJ")
  expect(initials("")).toBe("")
})

describe("what to call someone", () => {
  test("their name, or their login without the domain", () => {
    expect(personLabel("alice@example.com", "Alice Example")).toBe(
      "Alice Example"
    )
    expect(personLabel("alice@example.com", " ")).toBe("alice")
    expect(personLabel("alice")).toBe("alice")
    expect(personLabel("@odd")).toBe("@odd")
  })

  test("an owner nobody knows keeps the login that finds them", () => {
    const users = [user("alice", {}, { displayName: "Alice Example" })]

    expect(toPerson({ name: "alice" }, users)?.label).toBe("Alice Example")
    expect(toPerson({ name: "someone@partner.example" }, users)).toEqual({
      name: "someone@partner.example",
      label: "someone",
      picture: ""
    })
    expect(toPerson(null, users)).toBeNull()
  })
})

test("a server without a release number counts as new", () => {
  expect(isHeadscaleBefore("v0.28.0", 29)).toBe(true)
  expect(isHeadscaleBefore("0.29.9", 29)).toBe(false)
  expect(isHeadscaleBefore("v1.0.0", 29)).toBe(false)
  expect(isHeadscaleBefore("dev", 29)).toBe(false)
  expect(isHeadscaleBefore(null, 29)).toBe(false)
})
