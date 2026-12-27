import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { OidcAccess } from "#lib/server/auth/config.ts"
import {
  describeFailure,
  SignInCancelled,
  SingleSignOn
} from "#lib/server/auth/oidc.ts"
import { roleOf } from "#lib/server/auth/people.ts"
import { type Fault, type PersonName, startProvider } from "../oidcProvider.ts"

type Provider = Awaited<ReturnType<typeof startProvider>>

let provider: Provider
let guarded: Provider

beforeAll(async () => {
  provider = await startProvider()
  guarded = await startProvider({
    clientSecret: "s3cret-value",
    smallTokens: true
  })
})

afterAll(() => {
  provider.stop()
  guarded.stop()
})

function accessTo(issuer: string, extra: Partial<OidcAccess> = {}): OidcAccess {
  return {
    issuer: new URL(issuer),
    clientId: "panescale",
    scopes: "openid profile email",
    groupsClaim: "groups",
    admins: { emails: ["alice@example.com"], groups: [] },
    viewers: { emails: [], groups: ["netops"] },
    redirectUri: new URL("http://127.0.0.1:9/login/callback"),
    ...extra
  }
}

/** Plays the browser's part and returns the query it comes back with. */
async function visit(url: URL, as: PersonName, fault?: Fault) {
  url.searchParams.set("as", as)
  if (fault) url.searchParams.set("fault", fault)
  const response = await fetch(url, { redirect: "manual" })

  return new URL(response.headers.get("location") ?? "").search
}

async function signIn(as: PersonName, fault?: Fault) {
  const sso = new SingleSignOn(accessTo(provider.issuer))
  const { url, attempt } = await sso.start("/")

  return sso.finish(await visit(url, as, fault), attempt)
}

describe("single sign-on", () => {
  test("asks for a code with PKCE, state and nonce", async () => {
    const sso = new SingleSignOn(accessTo(provider.issuer))
    const { url, attempt } = await sso.start("/headscale/dns")

    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: "code",
      client_id: "panescale",
      redirect_uri: "http://127.0.0.1:9/login/callback",
      code_challenge_method: "S256",
      state: attempt.state,
      nonce: attempt.nonce
    })
    expect(url.href).not.toContain(attempt.verifier)
    expect(attempt.next).toBe("/headscale/dns")
  })

  test("reads who signed in", async () => {
    const alice = await signIn("alice")
    expect(alice).toEqual({
      subject: "u-alice",
      name: "Alice Kim",
      email: "alice@example.com",
      groups: ["staff"]
    })
    expect(roleOf(alice, accessTo(provider.issuer))).toBe("admin")
  })

  test("does not believe an unverified email", async () => {
    const mallory = await signIn("mallory")
    expect(mallory.email).toBeUndefined()
    expect(roleOf(mallory, accessTo(provider.issuer))).toBeNull()
  })

  test("sends a client secret and falls back to userinfo", async () => {
    const access = accessTo(guarded.issuer, { clientSecret: "s3cret-value" })
    const sso = new SingleSignOn(access)
    const { url, attempt } = await sso.start("/")
    const bob = await sso.finish(await visit(url, "bob"), attempt)

    expect(bob.email).toBe("bob@example.com")
    expect(roleOf(bob, access)).toBe("viewer")
  })

  test("reports a wrong client secret without leaking it", async () => {
    const sso = new SingleSignOn(
      accessTo(guarded.issuer, { clientSecret: "wrong-secret" })
    )
    const { url, attempt } = await sso.start("/")
    const failure = await sso
      .finish(await visit(url, "bob"), attempt)
      .catch(describeFailure)

    expect(failure).toContain("invalid_client")
    expect(failure).not.toContain("wrong-secret")
  })

  const faults: Fault[] = [
    "nonce",
    "audience",
    "issuer",
    "signature",
    "expired"
  ]
  for (const fault of faults) {
    test(`refuses a token with the wrong ${fault}`, async () => {
      expect(signIn("alice", fault)).rejects.toThrow()
    })
  }

  test("knows a cancelled sign-in from a broken one", async () => {
    expect(signIn("alice", "denied")).rejects.toBeInstanceOf(SignInCancelled)
  })

  test("refuses an answer to another attempt", async () => {
    const sso = new SingleSignOn(accessTo(provider.issuer))
    const mine = await sso.start("/")
    const theirs = await sso.start("/")
    const query = await visit(theirs.url, "alice")

    expect(sso.finish(query, mine.attempt)).rejects.toThrow()
  })

  test("refuses a code when the verifier is not the one it began with", async () => {
    const sso = new SingleSignOn(accessTo(provider.issuer))
    const { url, attempt } = await sso.start("/")
    const other = await sso.start("/")
    const query = await visit(url, "alice")

    expect(
      sso.finish(query, { ...attempt, verifier: other.attempt.verifier })
    ).rejects.toThrow()
  })

  test("tries again after the provider was away", async () => {
    const away = await startProvider()
    const port = Number(new URL(away.issuer).port)
    away.stop()

    const sso = new SingleSignOn(accessTo(away.issuer))
    expect(sso.start("/")).rejects.toThrow()

    const back = await startProvider({ port })
    expect((await sso.start("/")).url.port).toBe(String(port))
    back.stop()
  })
})
