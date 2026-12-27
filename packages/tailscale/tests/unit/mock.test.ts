import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import {
  ApiError,
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  Tailscale,
  UnauthorizedError
} from "../../src"
import { MOCK_API_KEY, startMock } from "../mock"

let mock: ReturnType<typeof startMock>
let control: Tailscale

beforeEach(() => {
  mock = startMock()
  control = new Tailscale({ apiKey: MOCK_API_KEY, baseUrl: mock.baseUrl })
})

afterEach(() => mock.stop())

async function deviceNamed(name: string) {
  const node = (await control.nodes.fetch()).find(entry => entry.name === name)
  if (!node) throw new Error(`No device named ${name}`)

  return node
}

describe("devices", () => {
  test("leaves routes out without fields=all, as the real API does", async () => {
    const response = await fetch(`${mock.baseUrl}/tailnet/-/devices`, {
      headers: { Authorization: `Bearer ${MOCK_API_KEY}` }
    })
    const { devices } = (await response.json()) as { devices: object[] }

    expect(devices).not.toBeEmpty()
    for (const device of devices) {
      expect(device).not.toHaveProperty("advertisedRoutes")
      expect(device).not.toHaveProperty("enabledRoutes")
    }
  })

  test("approves routes the device advertises", async () => {
    const router = await deviceNamed("office-router")
    expect(router.advertisedRoutes).toContain("0.0.0.0/0")
    expect(router.enabledRoutes).toEqual(["10.0.0.0/24"])

    await control.nodes.setRoutes(router.id, router.advertisedRoutes)

    expect(await control.nodes.routes(router.id)).toEqual({
      advertisedRoutes: router.advertisedRoutes,
      enabledRoutes: router.advertisedRoutes
    })
  })

  test("tags take over from the owner, and clearing them gives it back", async () => {
    const { id } = await deviceNamed("alice-laptop")

    await control.nodes.setTags(id, ["tag:server"])
    const tagged = await control.nodes.fetch(id)
    expect(tagged.owner).toBeNull()
    expect(tagged.tags).toEqual(["tag:server"])

    await control.nodes.setTags(id, [])
    expect((await control.nodes.fetch(id)).owner?.name).toBe(
      "alice@example.com"
    )

    await expect(control.nodes.setTags(id, ["tag:nope"])).rejects.toThrow(
      InvalidRequestError
    )
  })

  test("renames, and an empty name goes back to the hostname", async () => {
    const { id } = await deviceNamed("bob-phone")

    await control.nodes.rename(id, "pocket")
    expect(await control.nodes.fetch(id)).toMatchObject({
      name: "pocket",
      hostname: "Bob-Phone",
      fqdn: "pocket.tail1234.ts.net"
    })

    await control.nodes.rename(id, "")
    expect((await control.nodes.fetch(id)).name).toBe("bob-phone")
  })

  test("key expiry comes back as it was before it was turned off", async () => {
    const { id, expires } = await deviceNamed("alice-laptop")

    await control.nodes.setKeyExpiry(id, false)
    expect((await control.nodes.fetch(id)).expires).toBeNull()

    await control.nodes.setKeyExpiry(id, true)
    expect((await control.nodes.fetch(id)).expires).toBe(expires)
  })

  test("authorizes a device that is waiting for approval", async () => {
    const { id, raw } = await deviceNamed("dave-desktop")
    expect(raw).toMatchObject({ authorized: false })

    await control.nodes.setAuthorized(id, true)
    expect((await control.nodes.fetch(id)).raw).toMatchObject({
      authorized: true
    })
  })

  test("expires and deletes", async () => {
    const { id } = await deviceNamed("alice-laptop")

    await control.nodes.expire(id)
    expect((await control.nodes.fetch(id)).online).toBe(false)

    await control.nodes.delete(id)
    await expect(control.nodes.fetch(id)).rejects.toThrow(NotFoundError)
  })

  test("cannot delete a device shared in from another tailnet", async () => {
    const { id } = await deviceNamed("partner-api")

    await expect(control.nodes.delete(id)).rejects.toThrow(ApiError)
  })
})

describe("users", () => {
  const statusOf = async (id: string) =>
    (await control.users.detailed()).find(user => user.id === id)?.status

  test("approves, suspends and restores", async () => {
    expect(await statusOf("u4")).toBe("needs-approval")

    await control.users.approve("u4")
    expect(await statusOf("u4")).toBe("active")

    await control.users.suspend("u4")
    expect(await statusOf("u4")).toBe("suspended")

    await control.users.restore("u4")
    expect(await statusOf("u4")).toBe("active")
  })

  test("changes a role", async () => {
    await control.users.setRole("u2", "it-admin")

    expect(
      (await control.users.detailed()).find(user => user.id === "u2")?.role
    ).toBe("it-admin")
  })

  test("deletes a user along with their machines", async () => {
    await control.users.delete("u2")

    expect((await control.users.fetch()).map(user => user.id)).not.toContain(
      "u2"
    )
    expect((await control.nodes.fetch()).map(node => node.name)).not.toContain(
      "bob-phone"
    )
  })

  test("a token cannot change its own user", async () => {
    await expect(control.users.suspend("u1")).rejects.toThrow(UnauthorizedError)
  })
})

describe("keys", () => {
  test("lists everyone's auth keys but no API tokens or OAuth clients", async () => {
    const ids = (await control.keys.fetch()).map(key => key.id)

    expect(ids).toContain("kSomeoneElse1CNTRL")
    expect(ids).not.toContain("kApi1CNTRL")
    expect(ids).not.toContain("kClient1CNTRL")
    // the list already has every field, so nothing is looked up one by one
    expect(mock.requests).toEqual(["GET /tailnet/-/keys?all=true"])
  })

  test("marks an expired key as no longer valid", async () => {
    const keys = await control.keys.fetch()

    expect(keys.find(key => key.id === "kExpired1CNTRL")?.valid).toBe(false)
    expect(keys.find(key => key.id === "kReusable1CNTRL")?.valid).toBe(true)
  })

  test("creates and revokes", async () => {
    const created = await control.keys.create({
      description: "ci runner",
      tags: ["tag:ci"],
      ephemeral: true,
      expirySeconds: 3600
    })
    expect(created.secret).toStartWith("tskey-auth-")
    expect(created).toMatchObject({
      description: "ci runner",
      tags: ["tag:ci"],
      ephemeral: true,
      reusable: false,
      valid: true
    })

    const listed = (await control.keys.fetch()).find(
      key => key.id === created.id
    )
    expect(listed?.secret).toBeNull()

    await control.keys.revoke(created.id)
    expect((await control.keys.fetch()).map(key => key.id)).not.toContain(
      created.id
    )
  })
})

describe("policy", () => {
  test("round-trips HuJSON with its comments", async () => {
    const current = await control.policy.fetch()
    const edited = `${current.policy}// edited\n`

    const saved = await control.policy.set(edited, current.version ?? undefined)

    expect(saved.policy).toBe(edited)
    expect(saved.version).not.toBe(current.version)
    expect((await control.policy.fetch()).policy).toBe(edited)
  })

  test("refuses to overwrite someone else's change", async () => {
    const { policy, version } = await control.policy.fetch()
    await control.policy.set(`${policy}// someone else\n`)

    await expect(
      control.policy.set(policy, version ?? undefined)
    ).rejects.toThrow(ConflictError)
  })

  test("says which of the policy's own tests fail", async () => {
    const { policy } = await control.policy.fetch()
    const broken = policy.replace("tag:server:80,443", "tag:server:*")
    const expected = 'address "tag:server:22": want: Drop, got: Accept'

    expect(await control.policy.check(policy)).toEqual({ valid: true })

    const checked = await control.policy.check(broken)
    expect(checked.valid).toBe(false)
    expect(checked).toHaveProperty("message", expect.stringContaining(expected))

    await expect(control.policy.set(broken)).rejects.toThrow(expected)
  })

  test("rejects a policy it cannot parse", async () => {
    expect(await control.policy.check("{ nope")).toMatchObject({ valid: false })
  })
})

describe("dns", () => {
  test("replaces everything in one document", async () => {
    const before = await control.dns.configuration()
    expect(before.preferences).toEqual({
      magicDNS: true,
      overrideLocalDNS: false
    })

    await control.dns.setConfiguration({
      ...before,
      nameservers: [{ address: "9.9.9.9", useWithExitNode: true }],
      splitDNS: { "a.example": [{ address: "10.0.0.1" }] },
      preferences: { magicDNS: true, overrideLocalDNS: true }
    })

    expect(await control.dns.configuration()).toEqual({
      nameservers: [{ address: "9.9.9.9", useWithExitNode: true }],
      splitDNS: {
        "a.example": [{ address: "10.0.0.1", useWithExitNode: false }]
      },
      searchPaths: before.searchPaths,
      preferences: { magicDNS: true, overrideLocalDNS: true }
    })
    expect(await control.dns.nameservers()).toEqual(["9.9.9.9"])
    expect(await control.dns.splitDns()).toEqual({ "a.example": ["10.0.0.1"] })
  })

  test("removing every nameserver turns MagicDNS off", async () => {
    await control.dns.setNameservers([])

    expect(await control.dns.preferences()).toEqual({ magicDNS: false })
    await expect(
      control.dns.setPreferences({ magicDNS: true })
    ).rejects.toThrow(InvalidRequestError)
  })

  test("setSplitDns replaces the map, updateSplitDns changes part of it", async () => {
    await control.dns.setSplitDns({ "a.example": ["10.0.0.1"] })
    expect(await control.dns.splitDns()).toEqual({ "a.example": ["10.0.0.1"] })

    await control.dns.updateSplitDns({ "b.example": ["10.0.0.2"] })
    await control.dns.updateSplitDns({ "a.example": null })
    expect(await control.dns.splitDns()).toEqual({ "b.example": ["10.0.0.2"] })

    expect(await control.dns.setSplitDns({})).toEqual({})
  })

  test("replaces search paths", async () => {
    expect(await control.dns.setSearchPaths(["a.example"])).toEqual([
      "a.example"
    ])
  })
})

describe("settings", () => {
  test("changes only what it is given", async () => {
    const before = await control.settings.fetch()

    await control.settings.update({ devicesKeyDurationDays: 30 })

    expect(await control.settings.fetch()).toEqual({
      ...before,
      devicesKeyDurationDays: 30
    })
  })

  test("passes on why a value was refused", async () => {
    await expect(
      control.settings.update({ devicesKeyDurationDays: 999 })
    ).rejects.toThrow("between 1 and 180")
  })
})

describe("health", () => {
  test("is ok with the right key", async () => {
    expect(await control.health()).toEqual({ status: "ok", version: null })
  })

  test("reports a wrong key as unauthorized", async () => {
    const wrong = new Tailscale({ apiKey: "nope", baseUrl: mock.baseUrl })

    expect(await wrong.health()).toMatchObject({ status: "unauthorized" })
  })

  test("reports a tailnet it cannot see as an error", async () => {
    const other = new Tailscale({
      apiKey: MOCK_API_KEY,
      baseUrl: mock.baseUrl,
      tailnet: "other.example"
    })

    expect(await other.health()).toMatchObject({ status: "error" })
  })
})
