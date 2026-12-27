import { Http, type HttpOptions, type TokenSource } from "@tailnet/core"
import type { TailscaleOAuthClient } from "./types"

/** Renews this long before the end, so no request leaves with a dying token. */
const MARGIN = 60_000

interface TokenResponse {
  access_token: string
  /** Seconds. */
  expires_in: number
}

/**
 * Trades an OAuth client for access tokens and keeps the current one.
 *
 * @internal
 */
export class OAuthTokens implements TokenSource {
  private readonly http: Http

  private readonly form: string

  private current: { token: string; staleAt: number } | undefined

  /** Shared by everyone who needs a token while one is being fetched. */
  private pending: Promise<string> | undefined

  constructor(
    client: TailscaleOAuthClient,
    options: Omit<HttpOptions, "apiKey">
  ) {
    if (!client.clientId || !client.clientSecret) {
      throw new Error("An OAuth client needs an id and a secret")
    }

    this.http = new Http({ ...options, apiKey: null })
    this.form = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: client.clientId,
      client_secret: client.clientSecret
    }).toString()
  }

  async token(rejected?: string): Promise<string> {
    const { current } = this
    if (current && current.token !== rejected && Date.now() < current.staleAt) {
      return current.token
    }

    this.pending ??= this.renew().finally(() => {
      this.pending = undefined
    })

    return this.pending
  }

  private async renew(): Promise<string> {
    const askedAt = Date.now()
    const { access_token: token, expires_in: seconds } =
      await this.http.json<TokenResponse>("/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: this.form
      })

    this.current = { token, staleAt: askedAt + seconds * 1000 - MARGIN }

    return token
  }
}
