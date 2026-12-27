import {
  AuthorizationResponseError,
  allowInsecureRequests,
  authorizationCodeGrant,
  buildAuthorizationUrl,
  type ClientAuth,
  ClientSecretBasic,
  ClientSecretPost,
  type Configuration,
  calculatePKCECodeChallenge,
  discovery,
  enableNonRepudiationChecks,
  fetchUserInfo,
  None,
  ResponseBodyError,
  randomNonce,
  randomPKCECodeVerifier,
  randomState
} from "openid-client"
import type { OidcAccess } from "./config.ts"
import { type Person, readPerson } from "./people.ts"

/** What has to survive the round trip to the provider. */
export interface Attempt {
  state: string
  nonce: string
  verifier: string
  next: string
}

/** The provider sent the person back without signing them in. */
export class SignInCancelled extends Error {}

export class SingleSignOn {
  private provider: Promise<Configuration> | null = null

  constructor(private readonly access: OidcAccess) {}

  /** Where to send the browser, and what to remember until it returns. */
  async start(
    next: string,
    { askAgain = false } = {}
  ): Promise<{ url: URL; attempt: Attempt }> {
    const attempt = {
      state: randomState(),
      nonce: randomNonce(),
      verifier: randomPKCECodeVerifier(),
      next
    }

    const url = buildAuthorizationUrl(await this.discover(), {
      redirect_uri: this.access.redirectUri.href,
      scope: this.access.scopes,
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge: await calculatePKCECodeChallenge(attempt.verifier),
      code_challenge_method: "S256",
      ...(askAgain && { prompt: "login" })
    })

    return { url, attempt }
  }

  /** Trades the code for an ID token, checks it and reads who it is about. */
  async finish(query: string, attempt: Attempt): Promise<Person> {
    const config = await this.discover()
    const callback = new URL(this.access.redirectUri)
    callback.search = query

    try {
      const tokens = await authorizationCodeGrant(config, callback, {
        expectedState: attempt.state,
        expectedNonce: attempt.nonce,
        pkceCodeVerifier: attempt.verifier
      })
      const claims = tokens.claims()
      if (!claims) throw new Error("The provider sent no ID token")

      const extra = this.isComplete(claims)
        ? {}
        : await fetchUserInfo(config, tokens.access_token, claims.sub)

      return readPerson({ ...extra, ...claims }, this.access.groupsClaim)
    } catch (error) {
      if (
        error instanceof AuthorizationResponseError &&
        error.error === "access_denied"
      ) {
        throw new SignInCancelled()
      }

      throw error
    }
  }

  /** Some providers keep the ID token small and answer the rest separately. */
  private isComplete(claims: Record<string, unknown>): boolean {
    const { admins, viewers, groupsClaim } = this.access
    const usesGroups = admins.groups.length > 0 || viewers.groups.length > 0

    return (
      "name" in claims &&
      "email" in claims &&
      (!usesGroups || groupsClaim in claims)
    )
  }

  private discover(): Promise<Configuration> {
    this.provider ??= this.fetchProvider().catch(error => {
      // the provider may be back by the next try
      this.provider = null
      throw error
    })

    return this.provider
  }

  private fetchProvider(): Promise<Configuration> {
    const { issuer, clientId, clientSecret } = this.access
    // signatures are checked too, as an http issuer has no TLS to vouch for it
    const execute = [enableNonRepudiationChecks]
    if (issuer.protocol === "http:") execute.push(allowInsecureRequests)

    return discovery(
      issuer,
      clientId,
      undefined,
      clientSecret ? sendSecret(clientSecret) : None(),
      { execute }
    )
  }
}

/** Basic is the default in the specification, but not every provider has it. */
function sendSecret(secret: string): ClientAuth {
  return (server, ...rest) => {
    const methods = server.token_endpoint_auth_methods_supported
    const isBasic = !methods || methods.includes("client_secret_basic")
    const send = isBasic ? ClientSecretBasic(secret) : ClientSecretPost(secret)

    return send(server, ...rest)
  }
}

/**
 * One line for the server log. The errors themselves can hold the tokens they
 * were complaining about.
 */
export function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  if (
    error instanceof ResponseBodyError ||
    error instanceof AuthorizationResponseError
  ) {
    return `${error.error}: ${error.error_description ?? error.message}`
  }

  const { cause } = error

  return cause instanceof Error
    ? `${error.message}: ${cause.message}`
    : error.message
}
