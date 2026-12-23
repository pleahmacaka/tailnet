export interface TailcatOptions {
  /** Path to the `tailcat` binary. Defaults to `tailcat` on `PATH`. */
  binary?: string

  /**
   * `new` for an ephemeral key, a saved key name, or a path to a
   * `*.private.json`. Empty means the CLI's own default: the saved
   * `default` key in server mode, `client-default` in client modes, else an
   * ephemeral key.
   */
  key?: string

  /** URL of the JSON DERP map used to pick or resolve a region. */
  derpMapUrl?: string

  /** Milliseconds to wait for one-shot commands before killing them. */
  timeout?: number
}

/**
 * What to serve:
 *
 * - a port on this machine, or a range of them like `8000-8010`
 * - a port that leads elsewhere, like `8080:80`, `5555:10.0.0.7:5555` or
 *   `8022:/run/app.sock`
 * - a Unix socket on its own, like `/run/app.sock`, for every other port
 * - one of the named services
 *
 * `exit-node` opens everything this machine can reach, and `no-auth-ssh` a
 * shell, to anyone with the address.
 */
export type TailcatService =
  | number
  | `${number}-${number}`
  | `${number}:${string}`
  | `/${string}`
  | "all"
  | "exit-node"
  | "ssh"
  | "no-auth-ssh"
  | "files"
  | "perf"

export interface ServeOptions {
  /**
   * Public keys allowed to connect. An empty list or `none` allows nobody.
   * Leave it out to allow everyone who has the address.
   *
   * With this set, `serve` cannot check that the server is reachable, because
   * the server would not answer it either.
   */
  allow?: string[] | "none"

  /**
   * Who may log in to the `ssh` service: `authorized_keys` files, public keys,
   * or GitHub users like `alice@github`.
   */
  sshAuthorizedKeys?: string[]

  /** Embed the DERP server info in the address so clients skip the map fetch. */
  fullAddress?: boolean

  /**
   * Directory for the `files` service, with an optional suffix: `:ro` to read,
   * which is the default, `:rw` to write too, `:wo` to only drop files off, or
   * `:wo+` to drop off whole directories. Implies the `files` service.
   */
  files?: string
}

export interface TailcatServer {
  /** The connection token to hand to the other side. */
  address: string

  /** Resolves with the exit code once the server process ends. */
  exited: Promise<number>

  /** Resolves with everything the CLI logged once the process ends. */
  log: Promise<string>

  /** Stops the server. The address dies with it when the key was ephemeral. */
  stop(): void
}

export interface TailcatConnection {
  /** Bytes arriving from the remote port. */
  readable: ReadableStream<Uint8Array>

  /** Bytes to send to the remote port. Closing it half-closes the tunnel. */
  writable: WritableStream<Uint8Array>

  /** Resolves with the exit code once the tunnel process ends. */
  exited: Promise<number>

  /**
   * Resolves with everything the CLI logged once the process ends. When it
   * could not connect, this says why.
   */
  log: Promise<string>

  close(): void
}

export interface DerpNode {
  Name?: string
  RegionID?: number
  HostName?: string
  CertName?: string
  IPv4?: string
  IPv6?: string
  STUNPort?: number
  DERPPort?: number
}

export interface ParsedAddress {
  ServerPublic: string
  /** The key the server is found by, which is not a secret. */
  ServerDiscoPublic?: string
  /** Mixed into the handshake. Whoever has it can connect, so keep it safe. */
  PresharedKey?: string
  /** Set when the server uses the post-quantum handshake. */
  Hybrid?: boolean
  /** Present on short tokens that reference a region of the DERP map. */
  RegionID?: number
  /** Present on self-contained tokens with the relay info embedded. */
  Region?: {
    RegionID?: number
    RegionCode?: string
    RegionName?: string
    Nodes?: DerpNode[]
  }[]
}

export interface PingOptions {
  /** Keep pinging until a pong arrives over a direct path. */
  untilDirect?: boolean

  /** Milliseconds before the CLI gives up. Defaults to 10 seconds. */
  timeout?: number
}

export type Pong =
  | { via: "derp"; relay: string; latencyMs: number }
  | { via: "direct"; endpoint: string; latencyMs: number }

export interface GenkeyOptions {
  /** Generate a client identity instead of a server key. */
  client?: boolean

  /** Region id, code, substring, or DERP hostname(s). Defaults to `auto`. */
  region?: string

  /** Pick the nearest region now and bake it into the key and token. */
  fixedRegion?: boolean

  /** Overwrite an existing key of the same name. */
  force?: boolean
}
