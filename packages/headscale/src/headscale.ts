import { Http, Tailnet, trimTrailingSlash } from "@tailnet/core"
import { HeadscaleApiKeyOps } from "./managers/apiKeys"
import { HeadscaleAuthOps } from "./managers/auth"
import { HeadscaleKeyOps } from "./managers/keys"
import { HeadscaleNodeOps } from "./managers/nodes"
import { HeadscalePolicyOps } from "./managers/policy"
import { HeadscaleUserOps } from "./managers/users"
import type { HeadscaleOptions, HeadscaleVersion } from "./types"

function readErrorMessage(body: unknown, raw: string): string {
  const message = (body as { message?: string } | null)?.message

  return message ?? raw.trim()
}

/**
 * A Headscale server.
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
  readonly http: Http

  private readonly root: Http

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

    const url = trimTrailingSlash(options.url)
    const shared = {
      apiKey: options.apiKey,
      timeout: options.timeout,
      readErrorMessage
    }

    this.http = new Http({ ...shared, baseUrl: `${url}/api/v1` })
    this.root = new Http({ ...shared, baseUrl: url })

    this.nodes = new HeadscaleNodeOps(this.http)
    this.users = new HeadscaleUserOps(this.http)
    this.keys = new HeadscaleKeyOps(this.http)
    this.policy = new HeadscalePolicyOps(this.http)
    this.apiKeys = new HeadscaleApiKeyOps(this.http)
    this.auth = new HeadscaleAuthOps(this.http)
  }

  async version(): Promise<string | null> {
    const { version } = await this.root.json<HeadscaleVersion>("/version")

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
