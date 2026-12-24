import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Headscale, InvalidRequestError, UnauthorizedError } from "../../src"
import { control, probeName, serverUp, url } from "../harness"

const name = `${probeName}-keys`

describe.skipIf(!serverUp)("auth keys", () => {
  let userId = ""
  const created: string[] = []

  beforeAll(async () => {
    userId = (await control.users.create({ name })).id
  })

  afterAll(async () => {
    for (const id of created) await control.keys.delete(id)
    await control.users.delete(userId)
  })

  const listed = async (id: string) =>
    (await control.keys.fetch()).find(key => key.id === id)

  test("issues one for a user, whose secret is shown once", async () => {
    const key = await control.keys.create({
      userId,
      reusable: true,
      ephemeral: true,
      expirySeconds: 3600
    })
    created.push(key.id)

    expect(key.secret).toStartWith("hskey-auth-")
    expect(key).toMatchObject({
      owner: { id: userId, name },
      reusable: true,
      ephemeral: true,
      tags: [],
      valid: true
    })

    const again = await listed(key.id)
    expect(again?.secret).toBeNull()
    expect(again?.preview).toBe(key.preview)
    expect(JSON.stringify(again)).not.toContain(key.secret as string)
  })

  test("issues one for tags alone", async () => {
    const key = await control.keys.create({ tags: ["tag:probe"] })
    created.push(key.id)

    expect(await listed(key.id)).toMatchObject({
      owner: null,
      tags: ["tag:probe"],
      reusable: false,
      used: false,
      valid: true
    })

    const lifetime = Date.parse(key.expires ?? "") - Date.now()
    expect(lifetime / 1000 / 60 / 60).toBeCloseTo(24, 1)
  })

  test("needs one or the other", async () => {
    await expect(control.keys.create({})).rejects.toThrow(InvalidRequestError)
  })

  test("revoking leaves the record, deleting takes it away", async () => {
    const { id } = await control.keys.create({ userId })

    await control.keys.revoke(id)
    expect((await listed(id))?.valid).toBe(false)

    await control.keys.delete(id)
    expect(await listed(id)).toBeUndefined()
  })
})

describe.skipIf(!serverUp)("api keys", () => {
  /** Finds a key by the secret it was created with. */
  const listed = async (secret: string) =>
    (await control.apiKeys.fetch()).find(key =>
      secret.startsWith(key.prefix.replace("***", ""))
    )

  test("work until they are expired, and are gone once deleted", async () => {
    const secret = await control.apiKeys.create(3600)
    const other = new Headscale({ url, apiKey: secret })
    expect(await other.isReachable()).toBe(true)

    const key = await listed(secret)
    if (!key) throw new Error("The new key is not listed")
    expect(key.prefix).not.toContain(secret)
    expect(Date.parse(key.expiration ?? "")).toBeGreaterThan(Date.now())

    await control.apiKeys.expire(key.prefix)
    await expect(other.users.fetch()).rejects.toThrow(UnauthorizedError)
    const expired = await listed(secret)
    expect(Date.parse(expired?.expiration ?? "")).toBeLessThanOrEqual(
      Date.now()
    )

    await control.apiKeys.delete(key.prefix)
    expect(await listed(secret)).toBeUndefined()
  })
})
