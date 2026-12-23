import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Headscale, InvalidRequestError, NotFoundError } from "../../src"
import {
  canJoin,
  probeName,
  serverUp,
  startMachine,
  startServer,
  control as yours
} from "../harness"

const DAY = 24 * 60 * 60 * 1000

describe.skipIf(!serverUp)("listing nodes", () => {
  test("maps onto the shared node shape", async () => {
    for (const node of await yours.nodes.fetch()) {
      expect(node.id).toMatch(/^\d+$/)
      expect(node.addresses).not.toBeEmpty()
      expect(node.nodeKey).toStartWith("nodekey:")
      expect(node.owner === null).toBe(node.tags.length > 0)
      expect(Date.parse(node.createdAt)).toBeGreaterThan(0)
    }
  })

  test("resolves the same node by id as in the list", async () => {
    for (const listed of await yours.nodes.fetch()) {
      const { raw: _raw, lastSeen: _seen, ...node } = listed

      expect(await yours.nodes.fetch(listed.id)).toMatchObject(node)
    }
  })

  test("says so when there is no such node", async () => {
    await expect(yours.nodes.fetch("999999")).rejects.toThrow(NotFoundError)
  })

  test("filters by user name, not id", async () => {
    const owner = (await yours.nodes.fetch()).find(node => node.owner)?.owner
    if (!owner) return

    const owned = await yours.nodes.byUser(owner.name)
    expect(owned).not.toBeEmpty()
    expect(owned.every(node => node.owner?.name === owner.name)).toBe(true)

    await expect(yours.nodes.byUser("no-such-user")).rejects.toThrow(
      "user not found"
    )
  })
})

/** Everything that changes a node runs on a server and a machine of its own. */
describe.skipIf(!canJoin)("a machine that joins without an auth key", () => {
  let server: Awaited<ReturnType<typeof startServer>>
  let machine: Awaited<ReturnType<typeof startMachine>>
  let control: Headscale
  let userId = ""
  let id = ""

  beforeAll(async () => {
    server = await startServer({ mode: "database" })
    control = new Headscale(server)
    await control.policy.set('{ "tagOwners": { "tag:probe": [] } }')
    userId = (await control.users.create({ name: probeName })).id
    machine = await startMachine(server.url, [
      "--advertise-exit-node",
      "--advertise-routes=10.99.0.0/24"
    ])
  }, 30_000)

  afterAll(async () => {
    await machine?.stop()
    await server?.stop()
  })

  test("waits until it is registered to a user", async () => {
    const node = await control.auth.register(machine.authId, probeName)
    id = node.id

    expect(node.owner).toEqual({ id: userId, name: probeName })
    expect(node.hostname).toBe(probeName)
    expect(await machine.loggedIn).toBe(0)
    expect((await control.nodes.fetch(id)).online).toBe(true)
  }, 30_000)

  test("offers routes that carry nothing until they are approved", async () => {
    const node = await control.nodes.fetch(id)

    expect(node.advertisedRoutes.toSorted()).toEqual([
      "0.0.0.0/0",
      "10.99.0.0/24",
      "::/0"
    ])
    expect(node.enabledRoutes).toEqual([])
  })

  test("approves subnet routes", async () => {
    await control.nodes.setRoutes(id, ["10.99.0.0/24"])

    expect((await control.nodes.fetch(id)).enabledRoutes).toEqual([
      "10.99.0.0/24"
    ])
  })

  test("approves both exit routes when given one", async () => {
    await control.nodes.setRoutes(id, ["10.99.0.0/24", "0.0.0.0/0"])

    expect((await control.nodes.fetch(id)).enabledRoutes.toSorted()).toEqual([
      "0.0.0.0/0",
      "10.99.0.0/24",
      "::/0"
    ])
  })

  test("withdraws every route", async () => {
    await control.nodes.setRoutes(id, [])

    expect((await control.nodes.fetch(id)).enabledRoutes).toEqual([])
  })

  test("renames, leaving the hostname alone", async () => {
    await control.nodes.rename(id, `${probeName}-renamed`)

    expect(await control.nodes.fetch(id)).toMatchObject({
      name: `${probeName}-renamed`,
      hostname: probeName
    })
  })

  test("refuses a name that is no DNS label", async () => {
    await expect(control.nodes.rename(id, "not_valid")).rejects.toThrow(
      "not_valid"
    )
  })

  test("turns key expiry on for 180 days, and off again", async () => {
    await control.nodes.setKeyExpiry(id, true)
    const { expires } = await control.nodes.fetch(id)
    const days = (Date.parse(expires ?? "") - Date.now()) / DAY
    expect(days).toBeGreaterThan(179)
    expect(days).toBeLessThanOrEqual(180)

    await control.nodes.setKeyExpiry(id, false)
    expect((await control.nodes.fetch(id)).expires).toBeNull()
  })

  test("expires at the exact moment asked for", async () => {
    const when = new Date(Date.now() + 7 * DAY)
    await control.nodes.expireAt(id, when)

    const { expires } = await control.nodes.fetch(id)
    expect(Date.parse(expires ?? "")).toBe(when.getTime())
  })

  test("only takes tags the policy knows, and never gives them back", async () => {
    await expect(control.nodes.setTags(id, ["tag:nope"])).rejects.toThrow(
      InvalidRequestError
    )

    await control.nodes.setTags(id, ["tag:probe"])
    const tagged = await control.nodes.fetch(id)
    expect(tagged.tags).toEqual(["tag:probe"])
    expect(tagged.owner).toBeNull()

    await expect(control.nodes.setTags(id, [])).rejects.toThrow(
      "cannot remove all tags"
    )
  })

  test("drops off when its key is expired", async () => {
    await control.nodes.expire(id)

    const { expires, online } = await control.nodes.fetch(id)
    expect(Date.parse(expires ?? "")).toBeLessThanOrEqual(Date.now())
    expect(online).toBe(false)
  })

  test("is gone once deleted", async () => {
    await control.nodes.delete(id)

    await expect(control.nodes.fetch(id)).rejects.toThrow(NotFoundError)
  })
})
