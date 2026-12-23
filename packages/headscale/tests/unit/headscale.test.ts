import { afterEach, describe, expect, test } from "bun:test"
import { Headscale, UnsupportedError } from "../../src"

type Reply = { status?: number; body?: unknown } | undefined

let server: ReturnType<typeof Bun.serve> | undefined
let requests: string[] = []

/** A server of a given version that answers from a table. */
function pretend(version: string | null, replies: Record<string, Reply> = {}) {
  requests = []
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname, search } = new URL(request.url)
      const line = `${request.method} ${pathname.replace("/api/v1", "")}`
      requests.push(line + search)

      if (pathname === "/version" && version) return Response.json({ version })

      const reply = replies[line]

      return reply
        ? Response.json(reply.body ?? {}, { status: reply.status })
        : Response.json({ code: 5, message: "Not Found" }, { status: 404 })
    }
  })

  return new Headscale({ url: server.url.origin, apiKey: "k" })
}

afterEach(() => server?.stop(true))

const USER = { id: "1", name: "alice" }

const NODE = {
  id: "7",
  machineKey: "mkey:a",
  nodeKey: "nodekey:b",
  discoKey: "discokey:c",
  ipAddresses: ["100.64.0.7"],
  name: "Alice's Laptop",
  user: USER,
  lastSeen: null,
  expiry: "0001-01-01T00:00:00Z",
  preAuthKey: null,
  createdAt: "2026-01-01T00:00:00Z",
  registerMethod: "REGISTER_METHOD_CLI",
  givenName: "alices-laptop",
  online: true,
  approvedRoutes: ["10.0.0.0/24"],
  availableRoutes: ["10.0.0.0/24", "10.0.1.0/24"],
  subnetRoutes: [],
  tags: []
}

const KEY = {
  id: "3",
  key: "hskey-auth-abcdefghijkl-***",
  user: USER,
  reusable: false,
  ephemeral: false,
  used: false,
  expiration: null,
  createdAt: "2026-01-01T00:00:00Z",
  aclTags: []
}

describe("Headscale", () => {
  test("targets the v1 API under the given url", () => {
    expect(
      new Headscale({ url: "http://x:8080/", apiKey: "k" }).http.baseUrl
    ).toBe("http://x:8080/api/v1")
  })
})

describe("nodes", () => {
  test("map onto the shared node shape", async () => {
    const [node] = await pretend("v0.29.9", {
      "GET /node": { body: { nodes: [NODE] } }
    }).nodes.fetch()

    expect(node).toMatchObject({
      name: "alices-laptop",
      hostname: "Alice's Laptop",
      owner: { id: "1", name: "alice" },
      expires: null,
      lastSeen: null,
      advertisedRoutes: ["10.0.0.0/24", "10.0.1.0/24"],
      enabledRoutes: ["10.0.0.0/24"]
    })
  })

  test("belong to their tags once tagged, with or without a placeholder user", async () => {
    const tagged = { ...NODE, tags: ["tag:server"] }
    const nodes = await pretend("v0.29.9", {
      "GET /node": {
        body: {
          nodes: [
            { ...tagged, user: { id: "2147455555", name: "tagged-devices" } },
            { ...tagged, user: null }
          ]
        }
      }
    }).nodes.fetch()

    expect(nodes.map(node => node.owner)).toEqual([null, null])
  })
})

describe("auth keys", () => {
  const list = (...preAuthKeys: object[]) =>
    pretend("v0.29.9", {
      "GET /preauthkey": { body: { preAuthKeys } }
    }).keys.fetch()

  test("never show the whole of a key from before 0.28", async () => {
    const [key] = await list({
      ...KEY,
      key: "0123456789abcdef0123456789abcdef"
    })

    expect(key?.preview).toBe("01234567***")
  })

  test("do not claim a reusable key was never used", async () => {
    const [single, reusable] = await list(KEY, { ...KEY, reusable: true })

    expect(single?.used).toBe(false)
    expect(reusable?.used).toBeNull()
  })

  test("belong to nobody when tagged, whoever created them", async () => {
    const [key] = await list({ ...KEY, aclTags: ["tag:server"] })

    expect(key?.owner).toBeNull()
    expect(key?.tags).toEqual(["tag:server"])
  })
})

describe("older servers", () => {
  test("before 0.28 are refused with a clear error", async () => {
    const control = pretend("v0.27.1")

    await expect(control.nodes.fetch()).rejects.toThrow(UnsupportedError)
    await expect(control.nodes.fetch()).rejects.toThrow(
      "needs Headscale 0.28 or newer, but the server runs v0.27.1"
    )
    expect(await control.health()).toMatchObject({
      status: "error",
      version: "v0.27.1",
      message: expect.stringContaining("0.28 or newer")
    })
    expect(requests.every(line => line === "GET /version")).toBe(true)
  })

  test("0.28 never gets the request it would take for an expiry", async () => {
    const control = pretend("v0.28.0", { "POST /node/7/expire": {} })

    await expect(control.nodes.setKeyExpiry("7", false)).rejects.toThrow(
      "needs Headscale 0.29"
    )
    expect(requests).not.toContainEqual(expect.stringContaining("/expire"))

    await control.nodes.setKeyExpiry("7", true)
    expect(requests.at(-1)).toStartWith("POST /node/7/expire?expiry=")
  })

  test("0.28 registers machines through its own endpoint", async () => {
    const control = pretend("v0.28.0", {
      "POST /node/register": { body: { node: NODE } }
    })

    expect((await control.auth.register("reg", "alice")).id).toBe("7")
    expect(requests.at(-1)).toBe("POST /node/register?user=alice&key=reg")
  })

  test("0.28 says what it cannot do", async () => {
    const control = pretend("v0.28.0")

    await expect(control.policy.check("{}")).rejects.toThrow(UnsupportedError)
    await expect(control.auth.approve("x")).rejects.toThrow(UnsupportedError)
  })
})

describe("the version check", () => {
  const replies = { "GET /node": { body: { nodes: [] } } }

  test("happens once", async () => {
    const control = pretend("v0.29.9", replies)
    await Promise.all([control.nodes.fetch(), control.nodes.fetch()])
    await control.nodes.fetch()

    expect(requests.filter(line => line === "GET /version")).toHaveLength(1)
  })

  test.each([null, "dev", "v1.0.0"])(
    "lets a server through that reports %p",
    async version => {
      expect(await pretend(version, replies).nodes.fetch()).toEqual([])
    }
  )
})
