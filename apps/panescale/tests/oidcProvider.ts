/**
 * A small OpenID Connect provider for trying single sign-on without a real one.
 *
 * bun tests/oidcProvider.ts <port>
 *
 * Its sign-in page lists the people below and the ways an answer can be wrong.
 */
import { Buffer } from "node:buffer"

/** Something wrong with the answer, which PaneScale has to notice. */
export type Fault =
  "nonce" | "audience" | "issuer" | "signature" | "expired" | "denied"

type Claims = { sub: string } & Record<string, unknown>

export const PEOPLE = {
  alice: {
    sub: "u-alice",
    name: "Alice Kim",
    email: "Alice@Example.com",
    email_verified: true,
    groups: ["staff"]
  },
  bob: {
    sub: "u-bob",
    name: "Bob Park",
    email: "bob@example.com",
    email_verified: true,
    groups: ["staff", "netops"]
  },
  carol: {
    sub: "u-carol",
    name: "Carol Lee",
    email: "carol@example.com",
    email_verified: true,
    groups: []
  },
  /** Claims an admin's address without having proved it. */
  mallory: {
    sub: "u-mallory",
    name: "Mallory",
    email: "alice@example.com",
    email_verified: false,
    groups: []
  }
} satisfies Record<string, Claims>

export type PersonName = keyof typeof PEOPLE

interface Grant {
  person: Claims
  fault: Fault | null
  clientId: string
  redirectUri: string
  nonce: string | null
  challenge: string | null
}

interface ProviderOptions {
  port?: number
  clientId?: string
  /** Leave out for a public client. */
  clientSecret?: string
  /** Keeps the ID token to `sub` and answers the rest from userinfo. */
  smallTokens?: boolean
}

export async function startProvider({
  port = 0,
  clientId = "panescale",
  clientSecret,
  smallTokens = false
}: ProviderOptions = {}) {
  const keys = await createKeys()
  const strangerKeys = await createKeys()
  const grants = new Map<string, Grant>()
  const accessTokens = new Map<string, Claims>()

  const server: Bun.Server<undefined> = Bun.serve({
    port,
    hostname: "127.0.0.1",
    routes: {
      "/.well-known/openid-configuration": () =>
        Response.json({
          issuer: issuer(),
          authorization_endpoint: `${issuer()}/authorize`,
          token_endpoint: `${issuer()}/token`,
          userinfo_endpoint: `${issuer()}/userinfo`,
          jwks_uri: `${issuer()}/jwks`,
          response_types_supported: ["code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
          code_challenge_methods_supported: ["S256"]
        }),

      "/jwks": async () => {
        const jwk = await crypto.subtle.exportKey("jwk", keys.publicKey)

        return Response.json({
          keys: [{ ...jwk, kid: "mock", use: "sig", alg: "RS256" }]
        })
      },

      "/authorize": request => authorize(new URL(request.url)),

      "/token": { POST: exchange },

      "/userinfo": request => {
        const token = request.headers.get("authorization")?.slice(7) ?? ""
        const person = accessTokens.get(token)

        return person
          ? Response.json(person)
          : new Response("Unknown token", { status: 401 })
      }
    }
  })

  function issuer(): string {
    return `http://127.0.0.1:${server.port}`
  }

  function authorize(url: URL): Response {
    const query = url.searchParams
    const person = PEOPLE[query.get("as") as PersonName]
    if (!person) return choosePerson(url)

    const fault = query.get("fault") as Fault | null
    const back = new URL(query.get("redirect_uri") ?? "")
    back.searchParams.set("state", query.get("state") ?? "")

    if (fault === "denied") {
      back.searchParams.set("error", "access_denied")

      return Response.redirect(back.href, 303)
    }

    const code = crypto.randomUUID()
    grants.set(code, {
      person,
      fault,
      clientId: query.get("client_id") ?? "",
      redirectUri: query.get("redirect_uri") ?? "",
      nonce: query.get("nonce"),
      challenge: query.get("code_challenge")
    })
    back.searchParams.set("code", code)

    return Response.redirect(back.href, 303)
  }

  async function exchange(request: Request): Promise<Response> {
    const form = new URLSearchParams(await request.text())
    const code = form.get("code") ?? ""
    const grant = grants.get(code)
    grants.delete(code)

    if (!isClient(request, form)) return refuse("invalid_client", 401)
    if (!grant || grant.clientId !== clientId) return refuse("invalid_grant")
    if (grant.redirectUri !== form.get("redirect_uri")) {
      return refuse("invalid_grant")
    }
    if (grant.challenge !== (await hash(form.get("code_verifier") ?? ""))) {
      return refuse("invalid_grant")
    }

    const accessToken = crypto.randomUUID()
    accessTokens.set(accessToken, grant.person)

    return Response.json({
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: 300,
      id_token: await signToken(grant)
    })
  }

  function isClient(request: Request, form: URLSearchParams): boolean {
    if (!clientSecret) return form.get("client_id") === clientId

    const basic = request.headers.get("authorization")?.slice(6) ?? ""
    const [id, secret] = Buffer.from(basic, "base64").toString().split(":")

    // both halves are form encoded before they are joined
    return (
      decodeURIComponent(id ?? "") === clientId &&
      decodeURIComponent(secret ?? "") === clientSecret
    )
  }

  async function signToken({ person, nonce, fault }: Grant): Promise<string> {
    const now = Math.floor(Date.now() / 1000)
    const claims = {
      ...(smallTokens ? { sub: person.sub } : person),
      iss: fault === "issuer" ? "http://127.0.0.1:1" : issuer(),
      aud: fault === "audience" ? "another-app" : clientId,
      iat: fault === "expired" ? now - 7200 : now,
      exp: fault === "expired" ? now - 3600 : now + 300,
      nonce: fault === "nonce" ? "replayed" : nonce
    }
    const body = [{ alg: "RS256", kid: "mock", typ: "JWT" }, claims]
      .map(part => Buffer.from(JSON.stringify(part)).toString("base64url"))
      .join(".")
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      (fault === "signature" ? strangerKeys : keys).privateKey,
      Buffer.from(body)
    )

    return `${body}.${Buffer.from(signature).toString("base64url")}`
  }

  return { issuer: issuer(), stop: () => server.stop(true) }
}

function createKeys(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256"
    },
    true,
    ["sign", "verify"]
  )
}

async function hash(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", Buffer.from(verifier))

  return Buffer.from(digest).toString("base64url")
}

function refuse(error: string, status = 400): Response {
  return Response.json({ error }, { status })
}

function choosePerson(url: URL): Response {
  const faults: (Fault | "")[] = [
    "",
    "nonce",
    "audience",
    "issuer",
    "signature",
    "expired",
    "denied"
  ]
  const links = Object.keys(PEOPLE).flatMap(name =>
    faults.map(fault => {
      const href = new URL(url)
      href.searchParams.set("as", name)
      if (fault) href.searchParams.set("fault", fault)

      return `<li><a href="${href.href.replaceAll("&", "&amp;")}">${name} ${fault}</a></li>`
    })
  )

  return new Response(
    `<!doctype html><title>Mock provider</title><ul>${links.join("")}</ul>`,
    { headers: { "content-type": "text/html" } }
  )
}

if (import.meta.main) {
  const [port, clientSecret] = Bun.argv.slice(2)
  const provider = await startProvider({ port: Number(port), clientSecret })
  console.log(`OIDC_ISSUER=${provider.issuer} OIDC_CLIENT_ID=panescale`)
}
