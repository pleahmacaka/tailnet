import type { RequestEvent } from "@sveltejs/kit"
import { access, sealer } from "./access.ts"
import type { Attempt } from "./oidc.ts"
import { SESSION_SECONDS } from "./sessions.ts"

const SESSION = "panescale"
const ATTEMPT = "panescale-sign-in"
const ATTEMPT_SECONDS = 10 * 60

type Event = Pick<RequestEvent, "cookies" | "request">

export function setSession(event: Event, token: string) {
  write(event, SESSION, token, SESSION_SECONDS)
}

export function getSession(event: Event): string | undefined {
  return read(event, SESSION)
}

export function clearSession(event: Event) {
  clear(event, SESSION)
}

export async function setAttempt(event: Event, attempt: Attempt) {
  const token = await sealer.seal(ATTEMPT, attempt, ATTEMPT_SECONDS)
  write(event, ATTEMPT, token, ATTEMPT_SECONDS)
}

/** Reads the sign-in that was started and forgets it, so it works only once. */
export async function takeAttempt(event: Event): Promise<Attempt | null> {
  const token = read(event, ATTEMPT)
  clear(event, ATTEMPT)

  return token ? sealer.open<Attempt>(ATTEMPT, token) : null
}

function write(event: Event, name: string, value: string, maxAge: number) {
  const isSecure = isHttps(event.request)

  event.cookies.set(isSecure ? guarded(name) : name, value, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    maxAge
  })
}

function read({ cookies }: Event, name: string): string | undefined {
  const value = cookies.get(guarded(name))
  // on an https site a cookie without the prefix may come from a neighbour
  if (value || access.origin?.protocol === "https:") return value

  return cookies.get(name)
}

function clear({ cookies }: Event, name: string) {
  cookies.delete(guarded(name), { path: "/", secure: true })
  cookies.delete(name, { path: "/", secure: false })
}

/** Browsers accept this prefix only from the exact host, over https. */
function guarded(name: string): string {
  return `__Host-${name}`
}

/**
 * Whether the browser is on https. adapter-node cannot tell unless it is
 * configured, but a form says so itself in its Origin header, which `handle`
 * has checked by then.
 */
function isHttps(request: Request): boolean {
  const origin = access.origin?.origin ?? request.headers.get("origin")

  return origin?.startsWith("https:") ?? false
}
