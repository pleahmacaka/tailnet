import { afterEach, describe, expect, test } from "bun:test"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  AccessDeniedError,
  DaemonTimeoutError,
  DaemonUnreachableError,
  LocalApiError,
  PeerNotFoundError,
  Tailscaled,
  TailscaledError
} from "../../src"

const socketPath = join(tmpdir(), `tailnet-fake-${process.pid}.sock`)

let server: { stop(closeActiveConnections?: boolean): unknown } | undefined

afterEach(() => server?.stop(true))

/** A daemon that always gives the same answer. */
function answering(body: string, status = 200): Tailscaled {
  server = Bun.serve({
    unix: socketPath,
    fetch: () => new Response(body, { status })
  })

  return new Tailscaled({ socketPath })
}

/** A daemon that sends these bytes and nothing more. */
function sending(bytes: string, hangUp: boolean): Tailscaled {
  server = Bun.listen({
    unix: socketPath,
    socket: {
      data(socket) {
        if (hangUp) socket.end(bytes)
        else socket.write(bytes)
      }
    }
  })

  return new Tailscaled({ socketPath, timeout: 200 })
}

describe("a daemon that does not answer properly", () => {
  test("is unreachable when nothing listens", async () => {
    const client = new Tailscaled({ socketPath: "/nowhere/ts.sock" })

    await expect(client.status()).rejects.toThrow(DaemonUnreachableError)
    await expect(client.status()).rejects.toThrow(
      /^Cannot reach the tailscaled daemon at \/nowhere\/ts\.sock$/
    )
    expect(await client.isRunning()).toBe(false)
  })

  test("times out while the body is still coming", async () => {
    const client = sending(
      "HTTP/1.1 200 OK\r\nContent-Length: 9\r\n\r\n{",
      false
    )

    await expect(client.status()).rejects.toThrow(DaemonTimeoutError)
  })

  test("is unreachable when it hangs up", async () => {
    await expect(sending("", true).status()).rejects.toThrow(
      DaemonUnreachableError
    )
  })

  test("is not trusted to send JSON", async () => {
    await expect(answering("<html>").status()).rejects.toThrow(
      "something other than JSON"
    )
  })
})

describe("errors", () => {
  test("carry the message out of a JSON body", async () => {
    const client = answering('{"Error":"route has bits set"}', 400)

    await expect(client.prefs.fetch()).rejects.toThrow(
      "HTTP 400: route has bits set"
    )
  })

  test("only call it a missing peer when a peer was asked for", async () => {
    const client = answering("404 page not found\n", 404)

    await expect(client.whois("100.64.0.9")).rejects.toThrow(PeerNotFoundError)
    await expect(client.derpMap()).rejects.toThrow(LocalApiError)
  })

  test("still mean that a daemon is running", async () => {
    expect(await answering("status access denied", 403).isRunning()).toBe(true)
  })
})

describe("profiles", () => {
  test("cannot be listed by a user without rights, who has no current one", async () => {
    const client = answering("profiles access denied", 403)

    await expect(client.profiles.fetch()).rejects.toThrow(AccessDeniedError)
    expect(await client.profiles.current()).toBeNull()
  })

  test("report anything else that goes wrong", async () => {
    await expect(answering("oops", 500).profiles.current()).rejects.toThrow(
      TailscaledError
    )
  })
})

test("a config that does not load is reported, though the daemon says nothing", async () => {
  expect(await answering("").reloadConfig()).toMatchObject({
    reloaded: false,
    err: expect.stringContaining("Its log says why")
  })
})
