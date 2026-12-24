import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { chmod, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Tailcat, TailcatExitError, TailcatTimeoutError } from "../../src"

const installed = Bun.which("tailcat")

let directory: string
let binary: string

const echo = Bun.listen<undefined>({
  hostname: "127.0.0.1",
  port: 0,
  socket: {
    data(socket, data) {
      socket.write(data)
    }
  }
})

/**
 * Runs the real CLI with its own relay and its own place to keep keys. The
 * relay goes by the name `T`, which must not be looked for behind a proxy.
 */
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "tailnet-tailcat-"))
  binary = join(directory, "tailcat-with-relay")

  await Bun.write(
    binary,
    `#!/bin/sh
export NO_PROXY="$NO_PROXY,T" no_proxy="$no_proxy,T"
export TS_DEBUG_TAILCAT_LOCAL_DERP=1 XDG_CONFIG_HOME='${directory}' XDG_CACHE_HOME='${directory}'
exec '${installed}' "$@"
`
  )
  await chmod(binary, 0o755)
})

afterAll(async () => {
  echo.stop(true)
  await rm(directory, { recursive: true, force: true })
})

const connect = (key?: string, timeout?: number) =>
  new Tailcat({ binary, key, timeout })

/** Sends a line through the tunnel and returns what comes back. */
async function roundTrip(tailcat: Tailcat, address: string): Promise<string> {
  const tunnel = tailcat.connect(address, echo.port)
  const writer = tunnel.writable.getWriter()
  await writer.write(new TextEncoder().encode("meow\n"))

  const { value } = await tunnel.readable.getReader().read()
  await writer.close()
  tunnel.close()

  return new TextDecoder().decode(value)
}

describe.skipIf(!installed)("tailcat", () => {
  test("reports a version", async () => {
    // only releases carry a number, the dev shell builds tailcat from source
    expect(await connect().version()).toMatch(/^(v?\d+\.\d+|\(devel\)$)/)
  })

  test("serves, pings and tunnels to a local port", async () => {
    const tailcat = connect("new")
    const server = await tailcat.serve([echo.port], { fullAddress: true })

    try {
      const parsed = await tailcat.parse(server.address)
      expect(parsed.ServerPublic).toStartWith("nodekey:")
      expect(parsed.Region?.[0]?.Nodes).toHaveLength(1)

      expect(await tailcat.ping(server.address)).not.toBeEmpty()
      expect(await roundTrip(tailcat, server.address)).toBe("meow\n")
    } finally {
      server.stop()
    }

    expect(await server.log).toContain("Server listening")
  }, 60_000)

  test("serves with a saved key, to a client on the list", async () => {
    const tailcat = connect("server")
    // a client that has a key of its own can still make others
    await tailcat.genkey("server")
    const allowed = await tailcat.genkey("client", { client: true })

    const server = await tailcat.serve([echo.port], { allow: [allowed] })

    try {
      expect(await roundTrip(connect("client"), server.address)).toBe("meow\n")
      await expect(
        connect("new").ping(server.address, { timeout: 1000 })
      ).rejects.toThrow(TailcatExitError)
    } finally {
      server.stop()
    }
  }, 60_000)

  test("serves with a saved key to everyone", async () => {
    const tailcat = connect("everyone")
    await tailcat.genkey("everyone")
    const server = await tailcat.serve([echo.port])
    server.stop()

    expect(server.address).toStartWith("tc")
  }, 60_000)

  test("says why it cannot serve", async () => {
    await expect(connect("new").serve(["1:not a target"])).rejects.toThrow(
      TailcatExitError
    )
  })

  test("gives up on a server that takes too long", async () => {
    await expect(connect("new", 1).serve([echo.port])).rejects.toThrow(
      TailcatTimeoutError
    )
  })

  test("says why it cannot connect", async () => {
    const tunnel = connect().connect("tcnotanaddress", 80)

    expect(await tunnel.exited).not.toBe(0)
    expect(await tunnel.log).not.toBeEmpty()
  })
})
