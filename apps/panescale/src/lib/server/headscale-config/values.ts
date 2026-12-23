import { isIP } from "node:net"
import { FormError } from "#lib/server/errors.ts"

const DOMAIN =
  /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function isDomain(value: string): boolean {
  return DOMAIN.test(value)
}

/** Lower case and without the trailing dot, the way Headscale wants it. */
export function domain(value: string, what: string): string {
  const name = value.trim().toLowerCase().replace(/\.$/, "")
  if (!name) throw new FormError(`${what} is empty`)
  if (!isDomain(name)) throw new FormError(`"${value}" is not a domain name`)

  return name
}

/**
 * Headscale takes any text and hands it to every machine, so a typo would only
 * show up as broken name resolution. Clients understand an address, with or
 * without a port, and a DNS over HTTPS URL.
 */
export function nameserver(value: string): string {
  const entry = value.trim()
  const withPort = /^(?:\[([^\]]+)\]|([^:]+)):(\d{1,5})$/.exec(entry)
  const address = withPort ? (withPort[1] ?? withPort[2] ?? "") : entry
  if (isIP(address)) return entry

  const url = URL.parse(entry)
  if (url?.hostname && /^https?:$/.test(url.protocol)) return entry

  throw new FormError(
    `"${entry}" is not a nameserver. Use an IP address or an https:// address.`
  )
}

export function httpUrl(value: string): string {
  const entry = value.trim()
  const url = URL.parse(entry)
  if (url?.hostname && /^https?:$/.test(url.protocol)) return entry

  throw new FormError(`"${entry}" is not an http or https address`)
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const LONG_UNITS = [
  ["y", 365 * DAY],
  ["w", 7 * DAY],
  ["d", DAY],
  ["h", HOUR],
  ["m", MINUTE],
  ["s", SECOND],
  ["ms", 1]
] as const

const GO_UNITS: Record<string, number> = {
  ns: 1e-6,
  us: 1e-3,
  µs: 1e-3,
  ms: 1,
  s: SECOND,
  m: MINUTE,
  h: HOUR
}

/**
 * Milliseconds in a duration such as `180d` or `1y2w`, or null when Headscale
 * would not read it. `node.expiry` uses this format: whole numbers, with the
 * largest unit first.
 */
export function longDuration(value: string): number | null {
  if (value === "0") return 0
  if (!value || !/^(?:\d+[a-z]+)+$/.test(value)) return null

  let total = 0
  let previous = -1
  for (const [, count, unit] of value.matchAll(/(\d+)([a-z]+)/g)) {
    const position = LONG_UNITS.findIndex(([name]) => name === unit)
    if (position <= previous) return null
    previous = position
    total += Number(count) * (LONG_UNITS[position]?.[1] ?? 0)
  }

  return total
}

/**
 * Milliseconds in a Go duration such as `1h30m`, or null when it is not one.
 * Most of the config uses this format, which has no days. A bare number means
 * nanoseconds there.
 */
export function goDuration(value: string): number | null {
  if (/^\d+$/.test(value)) return Number(value) / 1e6
  if (!/^(?:\d+(?:\.\d+)?(?:ns|us|µs|ms|s|m|h))+$/.test(value)) return null

  return [...value.matchAll(/(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)/g)].reduce(
    (total, [, count, unit]) =>
      total + Number(count) * (GO_UNITS[unit ?? ""] ?? 0),
    0
  )
}
