import { AccessDeniedError, LocalApiError, PeerNotFoundError } from "./errors"
import { DnsManager } from "./managers/dns"
import { MetricsManager } from "./managers/metrics"
import { mergePrefs, PrefsManager } from "./managers/prefs"
import { ProfileManager } from "./managers/profiles"
import { jsonInit, Transport } from "./transport"
import type {
  ClientOptions,
  DERPMap,
  PeerStatus,
  PingResult,
  PingType,
  ReloadConfigResult,
  StartOptions,
  Status,
  Whois
} from "./types"

/** Go sends an empty list as `null`. */
function withLists(peer: PeerStatus): PeerStatus {
  return {
    ...peer,
    tailscaleIps: peer.tailscaleIps ?? [],
    addrs: peer.addrs ?? [],
    peerApiUrl: peer.peerApiUrl ?? []
  }
}

/**
 * A connection to the tailscaled daemon running on this machine.
 *
 * Methods without a risk note only read. Anything that changes or destroys
 * state names the risk in its `@remarks`.
 *
 * @example
 * ```typescript
 * const client = new Tailscaled()
 *
 * const status = await client.status()
 * await client.prefs.edit({ routeAll: true })
 * ```
 */
export class Tailscaled {
  /** Reads and edits `ipn.Prefs`. */
  readonly prefs: PrefsManager

  /** Login profiles stored on this machine. */
  readonly profiles: ProfileManager

  /** Name resolution inside the tailnet. */
  readonly dns: DnsManager

  /** Prometheus metrics and stack dumps. */
  readonly metrics: MetricsManager

  readonly transport: Transport

  constructor(options: ClientOptions = {}) {
    this.transport = new Transport(options)
    this.prefs = new PrefsManager(this.transport)
    this.profiles = new ProfileManager(this.transport)
    this.dns = new DnsManager(this.transport)
    this.metrics = new MetricsManager(this.transport)
  }

  /**
   * Returns the daemon's view of the tailnet.
   *
   * @param peers - Set to `false` to skip the peer list, which is much faster
   * on a large tailnet.
   */
  async status(peers = true): Promise<Status> {
    const status = await this.transport.json<Status>(
      peers ? "status" : "status?peers=false"
    )

    return {
      ...status,
      tailscaleIps: status.tailscaleIps ?? [],
      health: status.health ?? [],
      certDomains: status.certDomains ?? [],
      self: withLists(status.self),
      peer: Object.fromEntries(
        Object.entries(status.peer ?? {}).map(([key, peer]) => [
          key,
          withLists(peer)
        ])
      ),
      user: status.user ?? {}
    }
  }

  /**
   * Resolves which node and user own a tailnet address, and what that node
   * reports about its system in `node.hostinfo`.
   *
   * @param addr - An IP, an `ip:port`, or a node key like `nodekey:1234...`.
   * @throws {@link PeerNotFoundError} when nothing in the tailnet has it.
   *
   * @example
   * ```typescript
   * const { node } = await client.whois("100.64.0.1")
   *
   * console.log(node.hostinfo.os, node.hostinfo.ipnVersion)
   * ```
   */
  async whois(addr: string): Promise<Whois> {
    if (!addr) throw new Error("whois requires an address")

    try {
      const whois = await this.transport.json<Whois>(
        `whois?addr=${encodeURIComponent(addr)}`
      )

      return {
        ...whois,
        node: { ...whois.node, hostinfo: whois.node.hostinfo ?? {} }
      }
    } catch (error) {
      if (error instanceof LocalApiError && error.status === 404) {
        throw new PeerNotFoundError(`Nothing in the tailnet has ${addr}`)
      }

      throw error
    }
  }

  /** Returns the DERP relay map in use, or `null` before the first login. */
  derpMap(): Promise<DERPMap | null> {
    return this.transport.json<DERPMap | null>("derpmap")
  }

  /**
   * Probes a peer and reports how the packets got there.
   *
   * This sends one packet once. The first to a peer can get lost while a path
   * is set up, and then this waits until the `timeout` option runs out, so give
   * it a short one and ask again. A result with `err` set means the daemon could
   * not even try.
   *
   * @param size - Bytes to pad the packet to. Only for `disco`.
   */
  ping(
    ip: string,
    type: PingType = "disco",
    size?: number
  ): Promise<PingResult> {
    const params = new URLSearchParams({ ip, type })
    if (size !== undefined) params.set("size", String(size))

    return this.transport.json<PingResult>(`ping?${params}`, jsonInit("POST"))
  }

  /** Warns if IP forwarding is off while this node advertises routes. */
  checkIpForwarding(): Promise<{ warning?: string }> {
    return this.transport.json<{ warning?: string }>("check-ip-forwarding")
  }

  /** Reports whether the daemon marks its own packets with SO_MARK. */
  checkSoMark(): Promise<{ useSoMark: boolean }> {
    return this.transport.json<{ useSoMark: boolean }>("check-so-mark-in-use")
  }

  /** Returns `true` when a daemon answers, even if it only refuses. */
  async isRunning(): Promise<boolean> {
    try {
      await this.status(false)

      return true
    } catch (error) {
      return (
        error instanceof AccessDeniedError || error instanceof LocalApiError
      )
    }
  }

  /**
   * Starts an interactive login.
   *
   * Poll {@link Tailscaled.status} afterwards and open the `authUrl` it
   * reports.
   *
   * @remarks
   * Risk: **write**. Brings the backend up and may replace the current
   * session.
   */
  login(): Promise<void> {
    return this.transport.send("login-interactive", jsonInit("POST"))
  }

  /**
   * Brings the backend up, optionally with an auth key and a prefs patch.
   *
   * An auth key logs in at once, unless this machine is logged in already.
   * It only connects while `wantRunning` is on, which it is not on a machine
   * that never logged in.
   *
   * @remarks
   * Risk: **write**. Connects this machine to a tailnet.
   *
   * @example
   * ```typescript
   * await client.start({
   *   authKey,
   *   updatePrefs: { controlUrl: "https://headscale.example.com", wantRunning: true }
   * })
   * ```
   */
  async start(options: StartOptions = {}): Promise<void> {
    const { authKey, updatePrefs } = options

    await this.transport.send(
      "start",
      jsonInit("POST", {
        authKey,
        // the daemon takes these as all of its prefs, and resets the rest
        updatePrefs:
          updatePrefs && mergePrefs(await this.prefs.fetch(), updatePrefs)
      })
    )

    // the daemon only keeps the auth key for when somebody asks for a login
    if (authKey && !(await this.status(false)).haveNodeKey) await this.login()
  }

  /**
   * Reloads the daemon's config file.
   *
   * `reloaded` is `false` without an `err` when the daemon was started without
   * a config file.
   *
   * @remarks
   * Risk: **write**. Applies whatever is on disk right now.
   */
  async reloadConfig(): Promise<ReloadConfigResult> {
    const result = await this.transport.json<ReloadConfigResult | null>(
      "reload-config",
      jsonInit("POST")
    )

    // a config that does not load gets an empty answer, without the reason
    return (
      result ?? {
        reloaded: false,
        err: "The daemon could not load its config file. Its log says why."
      }
    )
  }

  /**
   * Logs this machine out of its tailnet.
   *
   * @remarks
   * Risk: **breaking**. The node key is dropped and the backend lands in
   * `NeedsLogin`. On a headless machine reached only over Tailscale, this
   * cuts off remote access.
   */
  logout(): Promise<void> {
    return this.transport.send("logout", jsonInit("POST"))
  }

  /**
   * Clears stored credentials entirely.
   *
   * @remarks
   * Risk: **breaking**. Unlike {@link Tailscaled.logout}, this also drops every
   * saved profile and resets the prefs, so the next login starts from scratch.
   */
  resetAuth(): Promise<void> {
    return this.transport.send("reset-auth", jsonInit("POST"))
  }

  /**
   * Stops the daemon.
   *
   * Refused with {@link AccessDeniedError} unless this machine's system policy
   * sets `AllowTailscaledRestart`.
   *
   * @remarks
   * Risk: **breaking**. Nothing in this library can start it again; whatever
   * supervises `tailscaled` has to.
   */
  shutdown(): Promise<void> {
    return this.transport.send("shutdown", jsonInit("POST"))
  }
}
