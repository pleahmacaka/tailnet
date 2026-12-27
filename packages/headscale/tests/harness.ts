import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Headscale } from "../src"

export const url = process.env.HEADSCALE_URL ?? "http://127.0.0.1:8080"

export const apiKey = process.env.HEADSCALE_API_KEY ?? "unset"

export const control = new Headscale({ url, apiKey })

export const serverUp = await control.isReachable()

export const breakingAllowed =
  serverUp && process.env.HEADSCALE_TEST_BREAKING === "1"

/**
 * `HEADSCALE_BIN` runs the private servers on another version. On 0.28 the tests
 * for turning key expiry off and checking a policy fail, since it can do neither.
 */
const headscaleBin = process.env.HEADSCALE_BIN ?? Bun.which("headscale")

/** Whether a test can start a server of its own. */
export const canServe = !!headscaleBin

/** Whether a test can have a machine of its own join that server. */
export const canJoin =
  canServe && !!Bun.which("tailscaled") && !!Bun.which("tailscale")

/** Unique per run, so tests clean up exactly what they made. */
export const probeName = `probe-${process.pid}`

/** Asks again until there is an answer, for ten seconds. */
async function until<T>(
  read: () => Promise<T | false | undefined>
): Promise<T> {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = await read().catch(() => undefined)
    if (value) return value
    await Bun.sleep(100)
  }

  throw new Error("Gave up waiting")
}

/**
 * Runs a real `tailscaled` with a throwaway identity that logs in without an
 * auth key, and hands back the id at the end of the URL it prints.
 */
export async function startMachine(server: string, flags: string[] = []) {
  const directory = await mkdtemp(join(tmpdir(), "tailnet-node-"))
  const socket = join(directory, "ts.sock")

  const daemon = Bun.spawn(
    [
      "tailscaled",
      "--tun=userspace-networking",
      "--port=0",
      `--socket=${socket}`,
      `--statedir=${directory}`
    ],
    { stdout: "ignore", stderr: "ignore" }
  )

  await until(async () => (await Bun.file(socket).stat()).isSocket())

  const output = Bun.file(join(directory, "up.log"))
  const login = Bun.spawn(
    [
      "tailscale",
      `--socket=${socket}`,
      "up",
      `--login-server=${server}`,
      `--hostname=${probeName}`,
      "--accept-dns=false",
      ...flags
    ],
    { stdout: "ignore", stderr: output }
  )

  async function stop() {
    login.kill()
    daemon.kill()
    await Promise.all([login.exited, daemon.exited])
    await rm(directory, { recursive: true, force: true })
  }

  let authId: string
  try {
    authId = await until(
      async () =>
        /\/(?:register|auth)\/([\w-]+)\s/.exec(await output.text())?.[1]
    )
  } catch {
    const printed = await output.text()
    await stop()
    throw new Error(`tailscale up printed no login URL: ${printed}`)
  }

  return {
    authId,
    /** Resolves to the exit code once the server lets the machine in. */
    loggedIn: login.exited,
    stop
  }
}

/** Holds every port open until all are known, so none is handed out twice. */
async function freePorts() {
  const listen = () =>
    Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } })
  const [api, metrics, grpc] = [listen(), listen(), listen()]
  const stun = await Bun.udpSocket({ hostname: "127.0.0.1" })
  const ports = {
    api: api.port,
    metrics: metrics.port,
    grpc: grpc.port,
    stun: stun.port
  }

  for (const socket of [api, metrics, grpc]) socket.stop(true)
  stun.close()

  return ports
}

/** Starts a private Headscale, for what your own server is not set up for. */
export async function startServer(policy: Record<string, string>) {
  const directory = await mkdtemp(join(tmpdir(), "tailnet-headscale-"))
  const config = join(directory, "config.yaml")
  const ports = await freePorts()
  const address = `127.0.0.1:${ports.api}`

  // JSON is YAML
  await Bun.write(
    config,
    JSON.stringify({
      server_url: `http://${address}`,
      listen_addr: address,
      metrics_listen_addr: `127.0.0.1:${ports.metrics}`,
      grpc_listen_addr: `127.0.0.1:${ports.grpc}`,
      unix_socket: join(directory, "headscale.sock"),
      noise: { private_key_path: join(directory, "noise.key") },
      prefixes: { v4: "100.64.0.0/10", v6: "fd7a:115c:a1e0::/48" },
      derp: {
        urls: [],
        auto_update_enabled: false,
        server: {
          enabled: true,
          region_id: 999,
          stun_listen_addr: `127.0.0.1:${ports.stun}`,
          private_key_path: join(directory, "derp.key")
        }
      },
      database: {
        type: "sqlite",
        sqlite: { path: join(directory, "db.sqlite") }
      },
      dns: {
        magic_dns: true,
        base_domain: "probe.internal",
        nameservers: { global: ["127.0.0.53"] }
      },
      disable_check_updates: true,
      policy
    })
  )

  const command = [headscaleBin ?? "headscale", "--config", config]
  const server = Bun.spawn([...command, "serve"], {
    cwd: directory,
    stdout: "ignore",
    stderr: Bun.file(join(directory, "log"))
  })

  async function stop() {
    server.kill("SIGKILL")
    await server.exited
    await rm(directory, { recursive: true, force: true })
  }

  try {
    await until(async () => (await fetch(`http://${address}/health`)).ok)
  } catch {
    const log = await Bun.file(join(directory, "log")).text()
    await stop()
    throw new Error(`Headscale did not start: ${log}`)
  }

  const created = await Bun.$`${command} apikeys create --expiration 1h`.quiet()
  const key = created.stdout.toString().trim().split("\n").at(-1) ?? ""

  return { url: `http://${address}`, apiKey: key, stop }
}
