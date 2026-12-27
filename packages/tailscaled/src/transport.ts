import { camelizeKeys } from "./camel"
import {
  AccessDeniedError,
  DaemonTimeoutError,
  DaemonUnreachableError,
  LocalApiError,
  PreconditionsFailedError,
  TailscaledError
} from "./errors"
import type { ClientOptions } from "./types"

const API_VERSION = "v0"
const DEFAULT_SOCKET_PATH = "/var/run/tailscale/tailscaled.sock"
const DEFAULT_TIMEOUT = 30_000

/** What a socket that nobody listens on fails with. */
const NOT_LISTENING = new Set(["ENOENT", "ECONNREFUSED"])

function socketIsUnreachable(platform: string): boolean {
  return platform === "win32" || platform === "darwin"
}

export function jsonInit(method: string, body?: unknown): LocalApiRequest {
  if (body === undefined) return { method }

  return { method, body: JSON.stringify(body) }
}

export interface LocalApiRequest {
  method?: string
  body?: string
}

export class Transport {
  readonly socketPath: string

  readonly timeout: number

  readonly useCli: boolean

  /** Set when somebody named a socket, instead of leaving it to the default. */
  private readonly chosenSocket: string | undefined

  constructor(options: ClientOptions = {}) {
    this.chosenSocket =
      options.socketPath ??
      process.env.TAILSCALE_LOCALAPI_SOCKET ??
      process.env.TS_LOCALAPI_SOCKET
    this.socketPath = this.chosenSocket ?? DEFAULT_SOCKET_PATH
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT
    this.useCli =
      options.useCli ??
      (this.chosenSocket === undefined && socketIsUnreachable(process.platform))
  }

  /** Resolves to `null` when the daemon answers with nothing. */
  async json<T>(endpoint: string, init: LocalApiRequest = {}): Promise<T> {
    const raw = await this.text(endpoint, init)

    try {
      return camelizeKeys(JSON.parse(raw || "null")) as T
    } catch {
      throw new TailscaledError(
        `The daemon answered ${endpoint} with something other than JSON`
      )
    }
  }

  text(endpoint: string, init: LocalApiRequest = {}): Promise<string> {
    return this.useCli
      ? this.viaCli(endpoint, init)
      : this.viaSocket(endpoint, init)
  }

  async send(endpoint: string, init: LocalApiRequest = {}): Promise<void> {
    await this.text(endpoint, init)
  }

  private async viaSocket(
    endpoint: string,
    init: LocalApiRequest
  ): Promise<string> {
    const signal = AbortSignal.timeout(this.timeout)

    let response: Response
    let body: string
    try {
      response = await fetch(
        `http://local-tailscaled.sock/localapi/${API_VERSION}/${endpoint}`,
        { ...init, signal, unix: this.socketPath }
      )
      body = await response.text()
    } catch (error) {
      if (signal.aborted) throw new DaemonTimeoutError(this.timeout)

      throw new DaemonUnreachableError(this.socketPath, describeFailure(error))
    }

    if (!response.ok) throw toApiError(response.status, body)

    return body
  }

  private async viaCli(
    endpoint: string,
    init: LocalApiRequest
  ): Promise<string> {
    if (!Bun.which("tailscale")) {
      throw new DaemonUnreachableError(
        "the tailscale CLI",
        "there is no tailscale command on PATH"
      )
    }

    const args = [
      "tailscale",
      ...(this.chosenSocket ? [`--socket=${this.chosenSocket}`] : []),
      "debug",
      "localapi",
      init.method ?? "GET",
      `${API_VERSION}/${endpoint}`,
      // on the command line, every user of this machine could read an auth key
      ...(init.body === undefined ? [] : ["-"])
    ]

    const signal = AbortSignal.timeout(this.timeout)
    const child = Bun.spawn(args, {
      stdin: init.body === undefined ? "ignore" : new Blob([init.body]),
      stdout: "pipe",
      stderr: "pipe",
      signal
    })

    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited
    ])

    if (exitCode === 0) return stdout
    if (signal.aborted) throw new DaemonTimeoutError(this.timeout)

    throw toCliError(stdout, stderr)
  }
}

/** Says nothing for a socket nobody listens on, whose message adds nothing. */
function describeFailure(error: unknown): string | undefined {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  if (NOT_LISTENING.has(code ?? "")) return
  if (code === "EACCES") return "this user may not open the socket"

  return message
}

/** Some endpoints wrap the message in JSON, most send it as it is. */
function errorMessage(body: string): string {
  try {
    const { Error: upper, error: lower } = JSON.parse(body)

    return upper || lower || body.trim()
  } catch {
    return body.trim()
  }
}

function toApiError(status: number, body: string): TailscaledError {
  const message = errorMessage(body)

  if (status === 403) return new AccessDeniedError(message || "Access denied")

  if (status === 412)
    return new PreconditionsFailedError(message || "Preconditions failed")

  return new LocalApiError(status, message)
}

function toCliError(stdout: string, stderr: string): TailscaledError {
  // the CLI prints the status among its own notes, and the body on stdout
  const status = /^# Response status (\d+)/m.exec(stderr)?.[1]
  if (status) return toApiError(Number(status), stdout)

  const lines = stderr.split("\n").filter(line => line && line[0] !== "#")

  return new DaemonUnreachableError("the tailscale CLI", lines.join(" "))
}
