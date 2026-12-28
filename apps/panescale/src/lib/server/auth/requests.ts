import { isIPv4 } from "node:net"
import type { ControlPlaneKind } from "@tailnet/core"

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

/** Headers that only appear once something has relayed the request. */
const RELAYED = [
  "forwarded",
  "via",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip"
]

export function isLoopback(address: string | undefined): boolean {
  const plain = address?.replace(/^::ffff:/i, "") ?? ""

  return plain === "::1" || (isIPv4(plain) && plain.startsWith("127."))
}

/**
 * Why a request may not be served while no sign-in is set up, or null when it
 * comes from someone at this computer.
 *
 * The address alone is not enough. A page on the internet can point its own
 * name at 127.0.0.1, and a reverse proxy here makes everyone look local.
 */
export function refuseRemote(request: {
  /** The other end of the connection, not what a header claims. */
  peer: string | undefined
  headers: Headers
  origin?: URL
}): App.Locals["refusal"] {
  const { peer, headers, origin } = request

  if (!isLoopback(peer)) return "address"
  if (origin && !LOCAL_HOST.test(origin.host)) return "proxy"
  if (isRelayed(headers)) return "proxy"
  if (!LOCAL_HOST.test(headers.get("host") ?? "")) return "host"

  return null
}

function isRelayed(headers: Headers): boolean {
  if (RELAYED.some(name => headers.has(name))) return true
  // nginx does this unless told otherwise, and browsers never do
  if (headers.get("connection")?.toLowerCase() === "close") return true

  // our own pages say where they were loaded from, whatever Host says by now
  const page = headers.get("referer")
  if (!page || headers.get("sec-fetch-site") !== "same-origin") return false

  return !URL.canParse(page) || !LOCAL_HOST.test(new URL(page).host)
}

/**
 * Whether a request that changes something was sent by our own page.
 *
 * SvelteKit's own check compares whole origins, but adapter-node has to guess
 * the scheme and guesses https, which refuses every form on a plain http
 * address. This asks the browser instead, and it covers every content type.
 */
export function isSameOrigin(
  headers: Headers,
  url: URL,
  origin?: URL
): boolean {
  const site = headers.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") return false

  const sender = headers.get("origin")
  if (!sender || !URL.canParse(sender)) return false

  return origin
    ? sender === origin.origin
    : new URL(sender).host.toLowerCase() === url.host.toLowerCase()
}

/** Keeps `?next=` on this site. Anything doubtful goes to the front page. */
export function safeNext(value: string | null | undefined): string {
  const here = "http://panescale.invalid"
  if (!value?.startsWith("/") || !URL.canParse(value, here)) return "/"

  const url = new URL(value, here)
  // "/.//evil.example" stays on this origin here but resolves to "//evil.example"
  if (url.origin !== here || url.pathname.startsWith("//")) return "/"
  if (/^\/(login|logout)(\/|$)/.test(url.pathname)) return "/"

  return url.pathname + url.search + url.hash
}

/**
 * The sign-in page, remembering where someone was going.
 *
 * @param add - The server to ask a key for, when others are open already.
 */
export function loginPath(url: URL, add?: ControlPlaneKind): string {
  const params = new URLSearchParams(url.search)
  // a form action is not a place to come back to
  for (const key of [...params.keys()]) {
    if (key.startsWith("/")) params.delete(key)
  }

  const next = safeNext(url.pathname + (params.size ? `?${params}` : ""))

  const query = new URLSearchParams({
    ...(add && { add }),
    ...(next !== "/" && { next })
  })

  return query.size ? `/login?${query}` : "/login"
}

/** The address attempts are counted under. */
export function clientAddress(event: { getClientAddress(): string }): string {
  try {
    return event.getClientAddress() || "unknown"
  } catch {
    // ADDRESS_HEADER names a header that this request does not have
    return "unknown"
  }
}
