import { describe, expect, test } from "bun:test"
import {
  isSameApiKey,
  keyState,
  toApiKeyViews,
  toKeyViews
} from "../../src/lib/tailnet/keys.ts"
import { authKey, inDays, NOW } from "./fixtures.ts"

describe("key state", () => {
  test("active while the server accepts it", () => {
    expect(keyState(authKey(), NOW)).toBe("active")
    expect(keyState(authKey({ reusable: true, used: true }), NOW)).toBe(
      "active"
    )
  })

  test("used once a single use key has let a machine in", () => {
    const key = authKey({ valid: false, used: true, expires: inDays(-1) })

    expect(keyState(key, NOW)).toBe("used")
  })

  test("expired by its date, reusable or not", () => {
    expect(
      keyState(
        authKey({
          valid: false,
          reusable: true,
          used: true,
          expires: inDays(-1)
        }),
        NOW
      )
    ).toBe("expired")
  })

  test("revoked when Tailscale says so, whatever the date", () => {
    const raw = { revoked: inDays(-1) }

    expect(
      keyState(authKey({ valid: false, expires: inDays(-1), raw }), NOW)
    ).toBe("revoked")
    expect(keyState(authKey({ valid: false }), NOW)).toBe("revoked")
  })
})

test("a Tailscale key gets the name behind its user id", () => {
  const keys = [
    authKey({ id: "a", owner: null, raw: { userId: "u3" } }),
    authKey({ id: "b", owner: null, raw: {} })
  ]
  const views = toKeyViews(keys, [{ id: "u3", name: "carol@example.com" }], NOW)

  expect(views.map(({ owner }) => owner?.name ?? null)).toEqual([
    "carol@example.com",
    null
  ])
})

describe("the API key PaneScale signs in with", () => {
  const secret = "hskey-api-Zp__UxLVlDt1-aVeryLongSecretPart"

  test("is recognised by its masked prefix", () => {
    expect(isSameApiKey("hskey-api-Zp__UxLVlDt1-***", secret)).toBe(true)
    expect(isSameApiKey("hskey-api-p8vlqkRLs0yQ-***", secret)).toBe(false)
    expect(isSameApiKey("Zp__UxL***", "Zp__UxL.legacySecret")).toBe(true)
  })

  test("an empty prefix matches nothing", () => {
    expect(isSameApiKey("***", secret)).toBe(false)
    expect(isSameApiKey("", secret)).toBe(false)
  })

  test("never leaves the server whole", () => {
    const views = toApiKeyViews(
      [
        {
          id: "1",
          prefix: "hskey-api-Zp__UxLVlDt1-***",
          expiration: inDays(-1),
          createdAt: inDays(-2),
          lastSeen: null
        }
      ],
      { server: secret },
      NOW
    )

    expect(views[0]).toMatchObject({ usedBy: "server", expired: true })
    expect(JSON.stringify(views)).not.toContain("aVeryLongSecretPart")
  })

  test("is told apart from the one somebody signed in with", () => {
    const listed = ["aaaaaaaaaaaa", "bbbbbbbbbbbb", "cccccccccccc"].map(
      (name, index) => ({
        id: String(index),
        prefix: `hskey-api-${name}-***`,
        expiration: inDays(1),
        createdAt: inDays(-index),
        lastSeen: null
      })
    )
    const users = (server?: string, session?: string) =>
      toApiKeyViews(listed, { server, session }, NOW).map(key => key.usedBy)

    const [a, b] = ["hskey-api-aaaaaaaaaaaa-x", "hskey-api-bbbbbbbbbbbb-y"]
    expect(users(a, b)).toEqual(["server", "session", null])
    expect(users(a, a)).toEqual(["server", null, null])
    expect(users(undefined, b)).toEqual([null, "session", null])
  })
})
