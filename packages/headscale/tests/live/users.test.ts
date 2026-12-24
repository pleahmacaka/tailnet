import { afterAll, describe, expect, test } from "bun:test"
import { TailnetError } from "../../src"
import { control, probeName, serverUp } from "../harness"

const name = `${probeName}-user`

describe.skipIf(!serverUp)("users", () => {
  let id = ""

  afterAll(async () => {
    if (id) await control.users.delete(id)
  })

  test("creates with everything it can hold", async () => {
    const created = await control.users.create({
      name,
      displayName: "Probe",
      email: `${name}@example.com`,
      pictureUrl: "https://example.com/probe.png"
    })
    id = created.id

    expect(created).toMatchObject({
      name,
      displayName: "Probe",
      email: `${name}@example.com`,
      profilePicUrl: "https://example.com/probe.png"
    })
  })

  test("lists and resolves them", async () => {
    const listed = (await control.users.fetch()).find(user => user.id === id)

    expect(listed?.name).toBe(name)
    expect(await control.users.byId(id)).toEqual(listed ?? null)
    expect(await control.users.byName(name)).toEqual(listed ?? null)
  })

  test("refuses a name that is taken", async () => {
    await expect(control.users.create({ name })).rejects.toThrow(TailnetError)
  })

  test("renames", async () => {
    const renamed = await control.users.rename(id, `${name}-x`)

    expect(renamed).toMatchObject({ id, name: `${name}-x` })
  })

  test("returns null for a user that does not exist", async () => {
    expect(await control.users.byName("no-such-user-here")).toBeNull()
    expect(await control.users.byId("999999")).toBeNull()
    // the server takes these for "no filter" and answers with everyone
    expect(await control.users.byName("")).toBeNull()
    expect(await control.users.byId("0")).toBeNull()
  })

  test("deletes", async () => {
    await control.users.delete(id)
    const deleted = id
    id = ""

    expect(await control.users.byId(deleted)).toBeNull()
  })
})
