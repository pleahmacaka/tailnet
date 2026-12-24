import { Http, Tailnet, trimTrailingSlash } from "@tailnet/core"
import { TailscaleDeviceOps } from "./managers/devices"
import { TailscaleDnsOps } from "./managers/dns"
import { TailscaleKeyOps } from "./managers/keys"
import { TailscalePolicyOps } from "./managers/policy"
import { TailscaleSettingsOps } from "./managers/settings"
import { TailscaleUserOps } from "./managers/users"
import { OAuthTokens } from "./oauth"
import { describeProblems, type PolicyProblems } from "./problems"
import type { TailscaleOptions } from "./types"

const DEFAULT_BASE_URL = "https://api.tailscale.com/api/v2"

function readErrorMessage(body: unknown, raw: string): string {
  const problems = body as PolicyProblems | null

  return problems?.message ? describeProblems(problems) : raw.trim()
}

/**
 * Tailscale's hosted control plane.
 *
 * @example
 * ```typescript
 * const control = new Tailscale({ apiKey })
 *
 * await control.nodes.fetch()
 * await control.dns.nameservers()
 * ```
 *
 * @example
 * With an OAuth client, whose access tokens are fetched and renewed for you:
 *
 * ```typescript
 * const control = new Tailscale({ oauth: { clientId, clientSecret } })
 * ```
 */
export class Tailscale extends Tailnet {
  readonly name = "tailscale"

  readonly tailnet: string

  /** @internal */
  readonly http: Http

  readonly nodes: TailscaleDeviceOps

  readonly users: TailscaleUserOps

  readonly keys: TailscaleKeyOps

  readonly policy: TailscalePolicyOps

  /** Tailnet-wide DNS settings. */
  readonly dns: TailscaleDnsOps

  /** Tailnet-wide settings, such as device approval and key lifetime. */
  readonly settings: TailscaleSettingsOps

  constructor(options: TailscaleOptions) {
    super()

    this.tailnet = options.tailnet || "-"

    const connection = {
      baseUrl: trimTrailingSlash(options.baseUrl ?? DEFAULT_BASE_URL),
      timeout: options.timeout,
      readErrorMessage
    }
    this.http = new Http({
      ...connection,
      apiKey: options.oauth
        ? new OAuthTokens(options.oauth, connection)
        : options.apiKey
    })

    this.nodes = new TailscaleDeviceOps(this.http, this.tailnet)
    this.users = new TailscaleUserOps(this.http, this.tailnet)
    this.keys = new TailscaleKeyOps(this.http, this.tailnet)
    this.policy = new TailscalePolicyOps(this.http, this.tailnet)
    this.dns = new TailscaleDnsOps(this.http, this.tailnet)
    this.settings = new TailscaleSettingsOps(this.http, this.tailnet)
  }

  /** Tailscale's hosted service has no version to report. */
  async version(): Promise<null> {
    return null
  }

  protected probe(): Promise<unknown> {
    return this.http.json(
      `/tailnet/${encodeURIComponent(this.tailnet)}/devices`
    )
  }
}
