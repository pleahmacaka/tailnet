import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { PeerNotFoundError, Tailscaled } from "../../src"

const canSpawn = !!Bun.which("tailscaled")

/** Everything that changes a daemon runs on one that is not yours. */
describe.skipIf(!canSpawn).each([
  { name: "the socket", useCli: false },
  { name: "the tailscale command", useCli: true }
])("a daemon that never logged in, through $name", ({ useCli }) => {
  let daemon: Bun.Subprocess
  let directory: string
  let client: Tailscaled

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "tailnet-daemon-"))
    const socketPath = join(directory, "ts.sock")

    daemon = Bun.spawn(
      [
        "tailscaled",
        "--tun=userspace-networking",
        "--port=0",
        `--socket=${socketPath}`,
        `--statedir=${directory}`
      ],
      { stdout: "ignore", stderr: "ignore" }
    )

    client = new Tailscaled({ socketPath, useCli })
    for (let i = 0; i < 100 && !(await client.isRunning()); i++) {
      await Bun.sleep(50)
    }
  })

  afterAll(async () => {
    daemon.kill()
    await daemon.exited
    await rm(directory, { recursive: true, force: true })
  })

  test("has a status without any null to trip over", async () => {
    expect(await client.status()).toMatchObject({
      backendState: "NeedsLogin",
      tailscaleIps: [],
      certDomains: [],
      self: { tailscaleIps: [], peerApiUrl: [] },
      peer: {},
      user: {}
    })
  })

  test("has no profile, no relays and no peers", async () => {
    expect(await client.profiles.status()).toEqual({
      current: null,
      profiles: []
    })
    expect(await client.derpMap()).toBeNull()
    await expect(client.whois("100.64.0.1")).rejects.toThrow(PeerNotFoundError)
  })

  test("applies only the prefs in a patch", async () => {
    const before = await client.prefs.fetch()
    const after = await client.prefs.edit({
      hostname: "probe",
      exitNodeAllowLanAccess: true,
      advertiseRoutes: ["10.99.0.0/24"],
      autoUpdate: { check: !before.autoUpdate.check }
    })

    expect(after).toEqual({
      ...before,
      hostname: "probe",
      exitNodeAllowLanAccess: true,
      advertiseRoutes: ["10.99.0.0/24"],
      autoUpdate: { ...before.autoUpdate, check: !before.autoUpdate.check }
    })
  })

  test("says what is wrong with a pref", async () => {
    await expect(
      client.prefs.edit({ advertiseRoutes: ["10.99.0.1/24"] })
    ).rejects.toThrow(
      "HTTP 400: route 10.99.0.1/24 has non-address bits set; expected 10.99.0.0/24"
    )
  })

  test("starts with a patch and keeps the other prefs", async () => {
    const before = await client.prefs.fetch()
    await client.start({ updatePrefs: { hostname: "started" } })

    expect(await client.prefs.fetch()).toEqual({
      ...before,
      hostname: "started"
    })
  })

  test("has no config file to reload", async () => {
    expect(await client.reloadConfig()).toEqual({ reloaded: false, err: "" })
  })

  test("starts over after a reset", async () => {
    await client.resetAuth()

    expect((await client.prefs.fetch()).hostname).toBe("")
  })
})
