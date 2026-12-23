import { Tailnet, trimTrailingSlash } from "@tailnet/core"
import { HeadscaleHttp } from "./http"
import { HeadscaleApiKeyOps } from "./managers/apiKeys"
import { HeadscaleAuthOps } from "./managers/auth"
import { HeadscaleKeyOps } from "./managers/keys"
import { HeadscaleNodeOps } from "./managers/nodes"
import { HeadscalePolicyOps } from "./managers/policy"
import { HeadscaleUserOps } from "./managers/users"
import type { HeadscaleOptions } from "./types"

function readErrorMessage(body: unknown, raw: string): string {
  const message = (body as { message?: string } | null)?.message

  return message ?? raw.trim()
}

/**
 * A Headscale server, 0.28 or newer.
 *
 * An older server is refused with `UnsupportedError`, and so is a call that
 * needs a newer one than 0.28. Headscale answers 500 to many bad requests, such
 * as a name that is taken, so those arrive as `ApiError` with its message.
 *
 * @example
 * ```typescript
 * const control = new Headscale({ url: "http://127.0.0.1:8080", apiKey })
 *
 * await control.nodes.fetch()
 * await control.users.create({ name: "ci" })
 * ```
 */
export class Headscale extends Tailnet {
  readonly name = "headscale"

  /** @internal */
  readonly http: HeadscaleHttp

  readonly nodes: HeadscaleNodeOps

  readonly users: HeadscaleUserOps

  readonly keys: HeadscaleKeyOps

  readonly policy: HeadscalePolicyOps

  /** Keys that grant access to the Headscale API itself. */
  readonly apiKeys: HeadscaleApiKeyOps

  /** Machines and SSH sessions waiting for approval. */
  readonly auth: HeadscaleAuthOps

  constructor(options: HeadscaleOptions) {
    super()

    this.http = new HeadscaleHttp({
      baseUrl: trimTrailingSlash(options.url),
      apiKey: options.apiKey,
      timeout: options.timeout,
      readErrorMessage
    })

    this.nodes = new HeadscaleNodeOps(this.http)
    this.users = new HeadscaleUserOps(this.http)
    this.keys = new HeadscaleKeyOps(this.http)
    this.policy = new HeadscalePolicyOps(this.http)
    this.apiKeys = new HeadscaleApiKeyOps(this.http)
    this.auth = new HeadscaleAuthOps(this.http)
  }

  async version(): Promise<string | null> {
    const { version } = await this.http.version()

    return version || null
  }

  /** Whether the server can reach its own database. */
  async databaseHealthy(): Promise<boolean> {
    const { databaseConnectivity } = await this.http.json<{
      databaseConnectivity: boolean
    }>("/health")

    return databaseConnectivity
  }

  protected probe(): Promise<unknown> {
    return this.http.json("/health")
  }
}
