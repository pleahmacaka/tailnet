import { describe, expect, test } from "bun:test"
import { PeerNotFoundError } from "../../src"
import { client, daemonUp } from "../harness"

describe.skipIf(!daemonUp)("status", () => {
  test("reports a backend state and version", async () => {
    const status = await client.status()

    expect(status.backendState).toBeString()
    expect(status.version.length).toBeGreaterThan(0)
  })

  test("camelizes self into the documented shape", async () => {
    const status = await client.status()

    expect(status.self.hostName).toBeString()
    expect(status.self.tailscaleIps).toBeInstanceOf(Array)
  })

  test("keys peers by their node key", async () => {
    const { peer = {} } = await client.status()

    for (const [key, { publicKey }] of Object.entries(peer)) {
      expect(key).toBe(publicKey)
    }
  })

  test("skips peers when asked", async () => {
    const status = await client.status(false)

    expect(Object.keys(status.peer ?? {})).toHaveLength(0)
  })
})

describe("whois", () => {
  test("rejects an empty address", async () => {
    await expect(client.whois("")).rejects.toThrow("whois requires an address")
  })

  test.skipIf(!daemonUp)("resolves our own address", async () => {
    const self = (await client.status(false)).tailscaleIps?.[0]
    if (!self) return

    const whois = await client.whois(self)

    expect(whois.node.name).toBeString()
    expect(whois.userProfile.loginName).toBeString()
  })

  test.skipIf(!daemonUp)(
    "finds a node by ip, ip:port or node key",
    async () => {
      const { self } = await client.status(false)
      const ip = self.tailscaleIps.find(address => address.includes("."))
      if (!ip) return

      for (const address of [ip, `${ip}:80`, self.publicKey]) {
        expect((await client.whois(address)).node.key).toBe(self.publicKey)
      }
    }
  )

  test.skipIf(!daemonUp)("tells what a node reports about itself", async () => {
    const { peer = {} } = await client.status()

    for (const { publicKey, os, hostName } of Object.values(peer)) {
      const { hostinfo } = (await client.whois(publicKey)).node

      expect(hostinfo).toMatchObject({ os, hostname: hostName })
      expect(hostinfo.ipnVersion).toMatch(/^\d+\.\d+/)
      expect(hostinfo.osVersion).toBeString()
    }
  })

  test.skipIf(!daemonUp)("fails outside the tailnet", async () => {
    await expect(client.whois("1.2.3.4")).rejects.toThrow(PeerNotFoundError)
  })
})

describe.skipIf(!daemonUp)("derp map", () => {
  test("returns regions keyed by id", async () => {
    const derpMap = await client.derpMap()

    expect(Object.values(derpMap?.regions ?? {}).length).toBeGreaterThan(0)
  })
})
