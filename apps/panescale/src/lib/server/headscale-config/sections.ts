import { isIP } from "node:net"
import { FormError } from "#lib/server/errors.ts"
import { getIn, readConfig, same, setIn } from "./edit.ts"
import { hideCredentials } from "./secrets.ts"
import {
  domain,
  goDuration,
  httpUrl,
  longDuration,
  nameserver
} from "./values.ts"

type Config = Record<string, unknown>

/** A part of the config that is shown and saved together. */
export interface ConfigSection<T> {
  /** What Headscale uses: the value in the file, or its default. */
  read(config: Config): T
  /** Checks what the browser sent. */
  parse(input: Record<string, unknown>): T
  /** Writes the values that differ from the current ones. */
  write(source: string, draft: T, current: T): string
}

export interface SplitDomain {
  domain: string
  nameservers: string[]
}

export interface DnsSettings {
  magicDns: boolean
  /** Null on Tailscale, which assigns the tailnet name itself. */
  baseDomain: string | null
  overrideLocalDns: boolean
  nameservers: string[]
  splitDns: SplitDomain[]
  searchDomains: string[]
}

export interface ExtraRecord {
  name: string
  type: string
  value: string
}

export interface MachineSettings {
  nodeExpiry: string
  ephemeralTimeout: string
}

export interface SignInSettings {
  allowedDomains: string[]
  allowedUsers: string[]
  allowedGroups: string[]
}

export interface RelaySettings {
  urls: string[]
  autoUpdate: boolean
}

export interface LogSettings {
  level: string
}

export const LOG_LEVELS = [
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "fatal",
  "panic"
]

const flag = (config: Config, path: string[], fallback: boolean) => {
  const value = getIn(config, path)
  if (typeof value === "string") return /^(?:1|t|true)$/i.test(value)

  return typeof value === "boolean" ? value : fallback
}

const word = (config: Config, path: string[], fallback = "") => {
  const value = getIn(config, path)

  return value === undefined || value === null ? fallback : String(value)
}

/** Headscale also takes one entry, or several with spaces, as plain text. */
const words = (value: unknown): string[] => {
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean)

  return Array.isArray(value) ? value.map(String) : []
}

const strings = (input: Record<string, unknown>, name: string): string[] => {
  const value = input[name]
  if (!Array.isArray(value)) throw new FormError(`Missing ${name}`)

  const entries = value.map(entry => String(entry).trim()).filter(Boolean)

  return [...new Set(entries)]
}

const objects = (input: Record<string, unknown>, name: string) => {
  const value = input[name]
  if (!Array.isArray(value)) throw new FormError(`Missing ${name}`)

  return value.filter(
    (entry): entry is Record<string, unknown> =>
      typeof entry === "object" && entry !== null
  )
}

/** Shared with Tailscale, which has the same settings behind an API. */
export function parseDns(input: Record<string, unknown>): DnsSettings {
  const splitDns = objects(input, "splitDns").map(entry => {
    const name = domain(String(entry.domain ?? ""), "A split DNS domain")
    const nameservers = strings(entry, "nameservers").map(nameserver)
    if (!nameservers.length) {
      throw new FormError(`Add a nameserver for ${name}, or remove the domain`)
    }

    return { domain: name, nameservers }
  })

  const seen = new Set<string>()
  for (const entry of splitDns) {
    if (seen.has(entry.domain)) {
      throw new FormError(`${entry.domain} is listed twice`)
    }
    seen.add(entry.domain)
  }

  const base = input.baseDomain

  return {
    magicDns: input.magicDns === true,
    baseDomain:
      base === null
        ? null
        : String(base ?? "").trim() && domain(String(base), "The base domain"),
    overrideLocalDns: input.overrideLocalDns === true,
    nameservers: strings(input, "nameservers").map(nameserver),
    splitDns,
    searchDomains: strings(input, "searchDomains").map(entry =>
      domain(entry, "A search domain")
    )
  }
}

export function toSplitMap(domains: SplitDomain[]): Record<string, string[]> {
  return Object.fromEntries(
    domains.map(entry => [entry.domain, entry.nameservers])
  )
}

export function parseRecords(input: Record<string, unknown>): ExtraRecord[] {
  return objects(input, "records").map(entry => {
    const name = domain(String(entry.name ?? ""), "A record name")
    const value = String(entry.value ?? "").trim()
    const type = String(entry.type ?? "")
    const version = isIP(value)
    if (version) return { name, type: version === 6 ? "AAAA" : "A", value }

    // records of other kinds are kept, but clients ignore them today
    if (value && type && type !== "A" && type !== "AAAA") {
      return { name, type, value }
    }

    throw new FormError(`${name} needs an IPv4 or IPv6 address`)
  })
}

export function readRecords(value: unknown): ExtraRecord[] {
  if (!Array.isArray(value)) return []

  return value.map(entry => {
    const record = (entry ?? {}) as Partial<ExtraRecord>
    const address = String(record.value ?? "")

    return {
      name: String(record.name ?? ""),
      type: String(record.type || (isIP(address) === 6 ? "AAAA" : "A")),
      value: address
    }
  })
}

const dns: ConfigSection<DnsSettings> = {
  read: config => ({
    magicDns: flag(config, ["dns", "magic_dns"], true),
    baseDomain: word(config, ["dns", "base_domain"]),
    overrideLocalDns: flag(config, ["dns", "override_local_dns"], true),
    nameservers: words(getIn(config, ["dns", "nameservers", "global"])),
    splitDns: Object.entries(
      getIn(config, ["dns", "nameservers", "split"]) ?? {}
    ).map(([name, servers]) => ({ domain: name, nameservers: words(servers) })),
    searchDomains: words(getIn(config, ["dns", "search_domains"]))
  }),
  parse: parseDns,
  write(source, draft, current) {
    let next = source
    if (draft.magicDns !== current.magicDns) {
      next = setIn(next, ["dns", "magic_dns"], draft.magicDns)
    }
    if (draft.baseDomain !== current.baseDomain) {
      next = setIn(next, ["dns", "base_domain"], draft.baseDomain ?? "")
    }
    if (draft.overrideLocalDns !== current.overrideLocalDns) {
      next = setIn(next, ["dns", "override_local_dns"], draft.overrideLocalDns)
    }
    if (!same(draft.nameservers, current.nameservers)) {
      next = setIn(next, ["dns", "nameservers", "global"], draft.nameservers)
    }
    if (!same(toSplitMap(draft.splitDns), toSplitMap(current.splitDns))) {
      next = setIn(
        next,
        ["dns", "nameservers", "split"],
        toSplitMap(draft.splitDns)
      )
    }
    if (!same(draft.searchDomains, current.searchDomains)) {
      next = setIn(next, ["dns", "search_domains"], draft.searchDomains)
    }

    return next
  }
}

const records: ConfigSection<ExtraRecord[]> = {
  read: config => readRecords(getIn(config, ["dns", "extra_records"])),
  parse: parseRecords,
  write: (source, draft) =>
    setIn(
      source,
      ["dns", "extra_records"],
      draft.map(record => ({ ...record }))
    )
}

/** Below this Headscale would drop nodes that are only between keepalives. */
const MIN_EPHEMERAL = 65_000

const machines: ConfigSection<MachineSettings> = {
  read: config => ({
    nodeExpiry: word(config, ["node", "expiry"], "0") || "0",
    ephemeralTimeout:
      word(config, ["node", "ephemeral", "inactivity_timeout"]) || "120s"
  }),
  parse(input) {
    const nodeExpiry = String(input.nodeExpiry ?? "").trim()
    if (longDuration(nodeExpiry) === null) {
      throw new FormError(
        `"${nodeExpiry}" is not a key lifetime. Use whole numbers with a unit, such as 180d or 26w, or 0 for no expiry.`
      )
    }

    const ephemeralTimeout = String(input.ephemeralTimeout ?? "").trim()
    const timeout = goDuration(ephemeralTimeout)
    if (timeout === null) {
      throw new FormError(
        `"${ephemeralTimeout}" is not a time. Use hours, minutes and seconds, such as 30m or 1h30m.`
      )
    }
    if (timeout <= MIN_EPHEMERAL) {
      throw new FormError(
        "Ephemeral machines need more than 65 seconds, or Headscale refuses to start"
      )
    }

    return { nodeExpiry, ephemeralTimeout }
  },
  write(source, draft, current) {
    let next = source
    if (draft.nodeExpiry !== current.nodeExpiry) {
      next = setIn(next, ["node", "expiry"], draft.nodeExpiry)
    }
    if (draft.ephemeralTimeout !== current.ephemeralTimeout) {
      next = setIn(
        next,
        ["node", "ephemeral", "inactivity_timeout"],
        draft.ephemeralTimeout
      )
    }

    return next
  }
}

const signin: ConfigSection<SignInSettings> = {
  read: config => ({
    allowedDomains: words(getIn(config, ["oidc", "allowed_domains"])),
    allowedUsers: words(getIn(config, ["oidc", "allowed_users"])),
    allowedGroups: words(getIn(config, ["oidc", "allowed_groups"]))
  }),
  parse(input) {
    const allowedUsers = strings(input, "allowedUsers")
    const wrong = allowedUsers.find(entry => !/^[^\s@]+@[^\s@]+$/.test(entry))
    if (wrong) throw new FormError(`"${wrong}" is not an email address`)

    return {
      allowedDomains: strings(input, "allowedDomains").map(entry =>
        domain(entry.replace(/^@/, ""), "An email domain")
      ),
      allowedUsers,
      allowedGroups: strings(input, "allowedGroups")
    }
  },
  write(source, draft, current) {
    const keys = [
      ["allowed_domains", draft.allowedDomains, current.allowedDomains],
      ["allowed_users", draft.allowedUsers, current.allowedUsers],
      ["allowed_groups", draft.allowedGroups, current.allowedGroups]
    ] as const

    return keys.reduce(
      (next, [key, wanted, existing]) =>
        same(wanted, existing) ? next : setIn(next, ["oidc", key], wanted),
      source
    )
  }
}

const relayUrls = (config: Config) => words(getIn(config, ["derp", "urls"]))

/** Puts the password back into addresses that only show that they have one. */
function withCredentials(urls: string[], source: string): string[] {
  const known = new Map(
    relayUrls(readConfig(source)).map(url => [hideCredentials(url), url])
  )

  return urls.map(url => known.get(url) ?? url)
}

const relays: ConfigSection<RelaySettings> = {
  read: config => ({
    urls: relayUrls(config).map(hideCredentials),
    autoUpdate: flag(config, ["derp", "auto_update_enabled"], false)
  }),
  parse: input => ({
    urls: strings(input, "urls").map(httpUrl),
    autoUpdate: input.autoUpdate === true
  }),
  write(source, draft, current) {
    const next = same(draft.urls, current.urls)
      ? source
      : setIn(source, ["derp", "urls"], withCredentials(draft.urls, source))

    return draft.autoUpdate === current.autoUpdate
      ? next
      : setIn(next, ["derp", "auto_update_enabled"], draft.autoUpdate)
  }
}

const logs: ConfigSection<LogSettings> = {
  read: config => ({
    level: word(config, ["log", "level"], "info").toLowerCase()
  }),
  parse(input) {
    const level = String(input.level ?? "")
    if (!LOG_LEVELS.includes(level)) {
      throw new FormError(`"${level}" is not a log level`)
    }

    return { level }
  },
  write: (source, draft, current) =>
    draft.level === current.level
      ? source
      : setIn(source, ["log", "level"], draft.level)
}

export const SECTIONS = { dns, records, machines, signin, relays, logs }

export type SectionName = keyof typeof SECTIONS

export function isSectionName(name: string): name is SectionName {
  return Object.hasOwn(SECTIONS, name)
}
