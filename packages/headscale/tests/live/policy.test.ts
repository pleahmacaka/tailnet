import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Headscale, UnsupportedError } from "../../src"
import { canServe, probeName, startServer } from "../harness"

type Server = Awaited<ReturnType<typeof startServer>>

const POLICY = `{
  // one machine may reach another over SSH
  "hosts": { "laptop": "100.64.0.1", "db": "100.64.0.2" },
  "acls": [{ "action": "accept", "src": ["laptop"], "dst": ["db:22"] }],
}
`

const withTests = (accept: string) =>
  POLICY.replace(
    /}\n$/,
    `  "tests": [{ "src": "laptop", "accept": ["${accept}"] }],\n}\n`
  )

/** A private server, so your own policy is never at stake. */
describe.skipIf(!canServe)("policy in the database", () => {
  let server: Server
  let control: Headscale

  beforeAll(async () => {
    server = await startServer({ mode: "database" })
    control = new Headscale(server)
  }, 30_000)

  afterAll(() => server?.stop())

  test("is empty on a server that never had one", async () => {
    expect(await control.policy.fetch()).toEqual({
      policy: "",
      updatedAt: null,
      version: null,
      mode: "database"
    })
  })

  test("comes back exactly as it was written", async () => {
    const saved = await control.policy.set(POLICY)

    expect(saved.policy).toBe(POLICY)
    expect(Date.parse(saved.updatedAt ?? "")).toBeGreaterThan(0)
    expect(await control.policy.fetch()).toEqual(saved)
  })

  test("is refused when it does not parse, and stays as it was", async () => {
    await expect(control.policy.set("{ not json")).rejects.toThrow("parsing")

    expect((await control.policy.fetch()).policy).toBe(POLICY)
  })

  test("can be checked without storing it", async () => {
    expect(await control.policy.check("{}")).toEqual({ valid: true })
    expect(await control.policy.check("{ not json")).toMatchObject({
      valid: false,
      message: expect.stringContaining("parsing")
    })
    expect((await control.policy.fetch()).policy).toBe(POLICY)
  })

  test("is held to its own tests", async () => {
    expect(await control.policy.check(withTests("db:22"))).toEqual({
      valid: true
    })

    const failing = withTests("db:80")
    expect(await control.policy.check(failing)).toMatchObject({
      valid: false,
      message: expect.stringContaining("test(s) failed")
    })
    await expect(control.policy.set(failing)).rejects.toThrow("test(s) failed")
    expect((await control.policy.fetch()).policy).toBe(POLICY)
  })
})

describe.skipIf(!canServe)("policy in a file", () => {
  let server: Server
  let control: Headscale

  const start = async (path: string) => {
    server = await startServer({ mode: "file", path })
    control = new Headscale(server)
  }

  test("can be read and checked, not written", async () => {
    const path = join(tmpdir(), `${probeName}.hujson`)
    await Bun.write(path, POLICY)

    try {
      await start(path)

      expect(await control.policy.fetch()).toMatchObject({
        policy: POLICY,
        mode: "file"
      })
      expect(await control.policy.check("{}")).toEqual({ valid: true })
      await expect(control.policy.set("{}")).rejects.toThrow(UnsupportedError)
    } finally {
      await server?.stop()
      await Bun.file(path).delete()
    }
  }, 30_000)

  test("is empty when the config names no file, as by default", async () => {
    try {
      await start("")

      expect(await control.policy.fetch()).toMatchObject({
        policy: "",
        mode: "file"
      })
    } finally {
      await server?.stop()
    }
  }, 30_000)
})
