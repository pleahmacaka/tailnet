import { Cli, firstLine, parsePong } from "./cli"
import { TailcatError, TailcatExitError, TailcatTimeoutError } from "./errors"
import type {
  GenkeyOptions,
  ParsedAddress,
  PingOptions,
  Pong,
  ServeOptions,
  TailcatConnection,
  TailcatOptions,
  TailcatServer,
  TailcatService
} from "./types"

/** How long the CLI pings for when it is not told. */
const PING_TIMEOUT = 10_000

/** What the CLI gets on top, to start and to say how it went. */
const GRACE = 5000

/**
 * Drives the `tailcat` CLI: WireGuard tunnels between two machines with no
 * control plane, bootstrapped through a DERP relay.
 *
 * Needs the `tailcat` binary on `PATH` (or `binary` in the options) and the
 * Bun runtime. Tailcat itself promises no CLI stability, so pin the version
 * you tested against. This one was tested with 0.8.0.
 *
 * @example
 * ```typescript
 * const tailcat = new Tailcat()
 *
 * const server = await tailcat.serve([8080])
 * console.log(server.address)
 *
 * const pongs = await tailcat.ping(server.address)
 * server.stop()
 * ```
 */
export class Tailcat {
  private readonly cli: Cli

  constructor(options: TailcatOptions = {}) {
    this.cli = new Cli(options)
  }

  /** Decodes an address without connecting to anything. */
  async parse(address: string): Promise<ParsedAddress> {
    return JSON.parse(await this.cli.run(["parse", address])) as ParsedAddress
  }

  /** Turns a short address into a self-contained one with the relay embedded. */
  async resolve(address: string): Promise<string> {
    return (await this.cli.run(["resolve", address])).trim()
  }

  /** Reports the CLI version. */
  async version(): Promise<string> {
    return (await this.cli.run(["version"])).trim()
  }

  /**
   * Pings a server and reports each pong and the path it took.
   *
   * With `untilDirect`, rejects with {@link TailcatExitError} when no direct
   * path came up before the timeout.
   */
  ping(address: string, options: PingOptions = {}): Promise<Pong[]> {
    return this.pingAs(undefined, address, options)
  }

  private async pingAs(
    key: string | undefined,
    address: string,
    options: PingOptions
  ): Promise<Pong[]> {
    const args = ["ping"]
    if (options.untilDirect) args.push("--until-direct")
    if (options.timeout !== undefined)
      args.push(`--timeout=${options.timeout}ms`)
    args.push(address)

    const output = await this.cli.run(args, {
      key,
      timeout: Math.max(
        this.cli.timeout,
        (options.timeout ?? PING_TIMEOUT) + GRACE
      )
    })

    return output
      .split("\n")
      .map(parsePong)
      .filter((pong): pong is Pong => pong !== null)
  }

  /**
   * Starts a server and resolves once the other side can reach it.
   *
   * The CLI prints its address before it has joined the relay, so a client
   * acting on it at once gets its first packets dropped. This pings the new
   * server until a pong comes back, bounded by the `timeout` option. With
   * `allow` it cannot, and resolves as soon as the address is known.
   *
   * @throws {@link TailcatExitError} when the CLI refuses, for example a port
   * mapping it cannot read.
   *
   * @remarks
   * Risk: **write**. Anyone holding the address reaches the listed ports on
   * this machine until {@link TailcatServer.stop} is called. With a saved key
   * the address stays valid across restarts.
   */
  async serve(
    services: TailcatService[],
    options: ServeOptions = {}
  ): Promise<TailcatServer> {
    if (services.length === 0 && !options.files) {
      throw new TailcatError("serve needs at least one port or service")
    }

    const args = ["--json", "serve"]
    if (options.allow) {
      const keys = options.allow === "none" ? [] : options.allow
      // the CLI takes an empty list for everyone
      args.push(`--allow=${keys.join(",") || "none"}`)
    }
    if (options.sshAuthorizedKeys) {
      args.push(`--ssh-authorized-keys=${options.sshAuthorizedKeys.join(",")}`)
    }
    if (options.fullAddress) args.push("--full-address")
    if (options.files) args.push(`--files=${options.files}`)
    args.push(...services.map(String))

    const child = this.cli.spawn(args, "ignore")
    // read all along, since a full pipe would stop the server
    const log = new Response(child.stderr).text()

    let expired = false
    const timer = setTimeout(() => {
      expired = true
      child.kill()
    }, this.cli.timeout)

    try {
      const address = await this.listening(child.stdout)

      // whoever is not on the list gets no pong either
      while (address && !options.allow && !(await this.answers(address))) {
        if (child.killed || child.exitCode !== null) break
        // a ping that fails at once should not be started over in a tight loop
        await Bun.sleep(100)
      }

      if (!address || child.killed || child.exitCode !== null) {
        child.kill()
        const exitCode = await child.exited
        if (expired) {
          throw new TailcatTimeoutError(
            "The server did not become reachable",
            this.cli.timeout
          )
        }

        throw new TailcatExitError(exitCode, await log)
      }

      return {
        address,
        exited: child.exited,
        log,
        stop: () => child.kill()
      }
    } catch (error) {
      child.kill()

      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  /** The address a server prints, or `null` when it ends without one. */
  private async listening(
    stdout: ReadableStream<Uint8Array>
  ): Promise<string | null> {
    try {
      return JSON.parse(await firstLine(stdout)).listenAddr
    } catch {
      return null
    }
  }

  private async answers(address: string): Promise<boolean> {
    try {
      // the server's own key would make it ping itself, which never answers
      return (await this.pingAs("new", address, { timeout: 2000 })).length > 0
    } catch (error) {
      if (
        error instanceof TailcatExitError ||
        error instanceof TailcatTimeoutError
      ) {
        return false
      }

      throw error
    }
  }

  /**
   * Opens a tunnel to one port on a server. Bytes flow both ways until the
   * process ends.
   */
  connect(address: string, port: number): TailcatConnection {
    const child = this.cli.spawn([address, String(port)], "pipe")

    return {
      readable: child.stdout,
      writable: new WritableStream<Uint8Array>({
        write: async chunk => {
          child.stdin.write(chunk)
          // waits for the pipe, so a slow tunnel slows the writer down
          await child.stdin.flush()
        },
        close: async () => {
          await child.stdin.end()
        },
        abort: () => child.kill()
      }),
      exited: child.exited,
      log: new Response(child.stderr).text(),
      close: () => child.kill()
    }
  }

  /**
   * Generates and saves a key, returning the address it yields, or the public
   * key for a client identity.
   *
   * @remarks
   * Risk: **write**. Writes to the tailcat config directory. With `force`,
   * overwrites a key that other machines may already trust.
   */
  async genkey(name: string, options: GenkeyOptions = {}): Promise<string> {
    const args = ["genkey", `--key=${name}`]
    if (options.client) args.push("--client")
    if (options.region) args.push(`--region=${options.region}`)
    if (options.fixedRegion) args.push("--fixed-region")
    if (options.force) args.push("--force")

    // it refuses to run when a key to use is named as well
    return (await this.cli.run(args, { key: null })).trim()
  }
}
