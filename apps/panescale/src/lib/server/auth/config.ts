import type { ControlPlaneKind } from "@tailnet/core"

export type Role = SessionUser["role"]

export interface PasswordAccess {
  /** Plain text or an argon2id hash, never both. */
  admin?: { plain: string } | { hash: string }
  viewer?: string
}

/** Who has a role. Emails are lowercase. */
export interface PeopleList {
  emails: string[]
  groups: string[]
}

export interface OidcAccess {
  issuer: URL
  clientId: string
  clientSecret?: string
  scopes: string
  groupsClaim: string
  admins: PeopleList
  viewers: PeopleList
  redirectUri: URL
}

export interface AccessConfig {
  origin?: URL
  /** The servers whose API keys open PaneScale, by their address. */
  keys: Partial<Record<ControlPlaneKind, string>>
  password?: PasswordAccess
  oidc?: OidcAccess
  /** Whether people at this computer get in without signing in. */
  isOpenHere: boolean
}

/** The variables that decide who gets in, as they come from the environment. */
export interface AccessEnv {
  ORIGIN?: string
  HEADSCALE_URL?: string
  HEADSCALE_API_KEY?: string
  TAILSCALE_API_KEY?: string
  TAILSCALE_OAUTH_CLIENT_ID?: string
  TAILSCALE_TAILNET: string
  PANESCALE_KEY_SIGN_IN: boolean
  PANESCALE_PASSWORD?: string
  PANESCALE_PASSWORD_HASH?: string
  PANESCALE_VIEWER_PASSWORD?: string
  PANESCALE_SESSION_SECRET?: string
  OIDC_ISSUER?: string
  OIDC_CLIENT_ID?: string
  OIDC_CLIENT_SECRET?: string
  OIDC_SCOPES: string
  OIDC_GROUPS_CLAIM: string
  OIDC_ADMINS?: string
  OIDC_VIEWERS?: string
}

/** Where Headscale listens unless someone says otherwise. */
export const DEFAULT_HEADSCALE_URL = "http://127.0.0.1:8080"

const MIN_PASSWORD = 8
const MIN_SECRET = 32
const ARGON2ID = /^\$argon2id\$v=\d+\$m=\d+,t=\d+,p=\d+\$[\w+/]+\$[\w+/]+$/

export const CALLBACK_PATH = "/login/callback"

/**
 * Reads the sign-in settings. Half a configuration is an error rather than a
 * guess, so a typo cannot leave PaneScale more open than intended.
 */
export function readAccess(env: AccessEnv): AccessConfig {
  const secret = env.PANESCALE_SESSION_SECRET
  if (secret && secret.length < MIN_SECRET) {
    throw new Error(
      `PANESCALE_SESSION_SECRET needs at least ${MIN_SECRET} characters. Create one with: openssl rand -hex 32`
    )
  }

  const origin = env.ORIGIN ? readUrl("ORIGIN", env.ORIGIN) : undefined

  const keys = env.PANESCALE_KEY_SIGN_IN ? readKeys(env) : {}
  const password = readPassword(env)
  const oidc = readOidc(env, origin)

  // with a key of its own PaneScale has something to show without asking for one
  const hasServerKey = Boolean(
    env.HEADSCALE_API_KEY ||
      env.TAILSCALE_API_KEY ||
      env.TAILSCALE_OAUTH_CLIENT_ID
  )
  const isOpenHere =
    !password && !oidc && (hasServerKey || !Object.keys(keys).length)

  return { origin, keys, password, oidc, isOpenHere }
}

/**
 * A key only proves something about a server that was chosen here. Anybody can
 * make a tailnet and a key for it, so Tailscale counts once a tailnet is named.
 */
function readKeys(env: AccessEnv): AccessConfig["keys"] {
  const keys: AccessConfig["keys"] = {}

  if (env.HEADSCALE_URL || env.HEADSCALE_API_KEY) {
    keys.headscale = env.HEADSCALE_URL ?? DEFAULT_HEADSCALE_URL
  }
  if (env.TAILSCALE_TAILNET !== "-") keys.tailscale = env.TAILSCALE_TAILNET

  return keys
}

function readPassword(env: AccessEnv): PasswordAccess | undefined {
  const plain = env.PANESCALE_PASSWORD
  const hash = env.PANESCALE_PASSWORD_HASH
  const viewer = env.PANESCALE_VIEWER_PASSWORD
  if (!plain && !hash && !viewer) return

  if (plain && hash) {
    throw new Error(
      "Set either PANESCALE_PASSWORD or PANESCALE_PASSWORD_HASH, not both"
    )
  }

  // a shell or compose file that expands $argon2id leaves only the tail
  if (hash && !ARGON2ID.test(hash)) {
    throw new Error(
      "PANESCALE_PASSWORD_HASH is not an argon2id hash. If it starts with $argon2id$ where you wrote it, the $ signs were expanded and need escaping"
    )
  }

  for (const [name, value] of [
    ["PANESCALE_PASSWORD", plain],
    ["PANESCALE_VIEWER_PASSWORD", viewer]
  ]) {
    if (value && value.length < MIN_PASSWORD) {
      throw new Error(`${name} needs at least ${MIN_PASSWORD} characters`)
    }
  }

  if (viewer && viewer === plain) {
    throw new Error(
      "PANESCALE_VIEWER_PASSWORD must differ from PANESCALE_PASSWORD"
    )
  }

  return { admin: hash ? { hash } : plain ? { plain } : undefined, viewer }
}

function readOidc(env: AccessEnv, origin?: URL): OidcAccess | undefined {
  const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = env
  const { OIDC_ADMINS, OIDC_VIEWERS } = env
  const isUsed = [
    OIDC_ISSUER,
    OIDC_CLIENT_ID,
    OIDC_CLIENT_SECRET,
    OIDC_ADMINS,
    OIDC_VIEWERS
  ].some(Boolean)
  if (!isUsed) return

  if (!OIDC_ISSUER || !OIDC_CLIENT_ID) {
    throw new Error("Single sign-on needs both OIDC_ISSUER and OIDC_CLIENT_ID")
  }

  // the callback address must not come from a header the client controls
  if (!origin) {
    throw new Error(
      "Single sign-on needs ORIGIN, the address people open, such as https://panescale.example.com"
    )
  }

  const admins = readPeople("OIDC_ADMINS", OIDC_ADMINS)
  const viewers = readPeople("OIDC_VIEWERS", OIDC_VIEWERS)
  if (
    ![admins, viewers].some(list => list.emails.length || list.groups.length)
  ) {
    throw new Error(
      "Single sign-on needs OIDC_ADMINS or OIDC_VIEWERS, otherwise nobody has access"
    )
  }

  const scopes = env.OIDC_SCOPES.split(/[\s,]+/).filter(Boolean)
  if (!scopes.includes("openid")) scopes.unshift("openid")

  return {
    issuer: readUrl("OIDC_ISSUER", OIDC_ISSUER),
    clientId: OIDC_CLIENT_ID,
    clientSecret: OIDC_CLIENT_SECRET,
    scopes: scopes.join(" "),
    groupsClaim: env.OIDC_GROUPS_CLAIM,
    admins,
    viewers,
    redirectUri: new URL(CALLBACK_PATH, origin)
  }
}

function readPeople(name: string, value = ""): PeopleList {
  const list: PeopleList = { emails: [], groups: [] }
  const entries = value
    .split(",")
    .map(entry => entry.trim())
    .filter(Boolean)

  for (const entry of entries) {
    const group = entry.match(/^group:\s*(.+)$/)?.[1]
    if (group) list.groups.push(group)
    else if (/^[^\s@]+@[^\s@]+$/.test(entry)) {
      list.emails.push(entry.toLowerCase())
    } else {
      throw new Error(
        `${name} has "${entry}", which is neither an email nor group:name`
      )
    }
  }

  return list
}

function readUrl(name: string, value: string): URL {
  const url = URL.canParse(value) ? new URL(value) : null
  if (url?.protocol !== "https:" && url?.protocol !== "http:") {
    throw new Error(`${name} must be a full http or https address`)
  }

  return url
}
