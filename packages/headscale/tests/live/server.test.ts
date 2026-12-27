import { describe, expect, test } from "bun:test"
import { Headscale, NotFoundError, TailnetError } from "../../src"
import { control, serverUp, url } from "../harness"

const UNKNOWN_AUTH_ID = `hskey-authreq-${"a".repeat(24)}`

describe.skipIf(!serverUp)("the server", () => {
  test("reports its version", async () => {
    expect(await control.version()).toMatch(/^v?\d+\.\d+\.\d+/)
  })

  test("reports a healthy database", async () => {
    expect(await control.databaseHealthy()).toBe(true)
  })

  test("is healthy with the right key", async () => {
    expect(await control.health()).toEqual({
      status: "ok",
      version: await control.version()
    })
  })

  test("tells a wrong key from a dead port", async () => {
    const wrongKey = new Headscale({ url, apiKey: "nope" })
    expect(await wrongKey.health()).toMatchObject({
      status: "unauthorized",
      version: await control.version()
    })

    const deadPort = new Headscale({
      url: "http://127.0.0.1:1",
      apiKey: "nope"
    })
    expect(await deadPort.health()).toMatchObject({
      status: "unreachable",
      version: null
    })
  })
})

describe.skipIf(!serverUp)("login requests nobody is waiting on", () => {
  test("cannot be approved or rejected", async () => {
    await expect(control.auth.approve(UNKNOWN_AUTH_ID)).rejects.toThrow(
      NotFoundError
    )
    await expect(control.auth.reject(UNKNOWN_AUTH_ID)).rejects.toThrow(
      NotFoundError
    )
  })

  test("cannot be registered", async () => {
    await expect(
      control.auth.register(UNKNOWN_AUTH_ID, "no-such-user")
    ).rejects.toThrow(TailnetError)
  })
})
