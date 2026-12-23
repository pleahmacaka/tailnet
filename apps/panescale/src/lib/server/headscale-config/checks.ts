import { getIn, readConfig } from "./edit.ts"
import { SECTIONS } from "./sections.ts"
import { goDuration } from "./values.ts"

/**
 * The rules Headscale enforces when it starts, for the parts of the config
 * that can be changed here. An empty list means it would accept them.
 *
 * Values set through `HEADSCALE_*` environment variables on the server are not
 * visible from here, so only compare the result before and after a change.
 */
export function configProblems(source: string): string[] {
  const config = readConfig(source)
  const dns = SECTIONS.dns.read(config)
  const base = (dns.baseDomain ?? "").toLowerCase()
  const problems: string[] = []

  if (dns.magicDns && !base) {
    problems.push("MagicDNS needs a base domain")
  }

  // Headscale compares the port as well, which lets some unsafe names through
  const server = URL.parse(
    String(getIn(config, ["server_url"]) ?? "")
  )?.hostname.toLowerCase()
  if (base && server && (server === base || server.endsWith(`.${base}`))) {
    problems.push(
      `The base domain cannot be ${base}, because the server itself is ${server}. Machines would no longer find it.`
    )
  }

  if (dns.overrideLocalDns && !dns.nameservers.length) {
    problems.push(
      "Overriding local DNS needs at least one global nameserver. Without one, machines could not look up anything."
    )
  }

  const records = getIn(config, ["dns", "extra_records"])
  const recordsPath = getIn(config, ["dns", "extra_records_path"])
  if (records !== undefined && records !== null && recordsPath) {
    problems.push(
      "Records can come from dns.extra_records or dns.extra_records_path, not both"
    )
  }

  const timeout = SECTIONS.machines.read(config).ephemeralTimeout
  if ((goDuration(timeout) ?? 0) <= 65_000) {
    problems.push("Ephemeral machines need a timeout of more than 65 seconds")
  }

  const relays = SECTIONS.relays.read(config)
  const paths = getIn(config, ["derp", "paths"])
  const embedded = getIn(config, ["derp", "server", "enabled"]) === true
  if (
    !relays.urls.length &&
    !embedded &&
    !(Array.isArray(paths) && paths.length)
  ) {
    problems.push(
      "Headscale needs at least one relay source: a URL, a file or its embedded server"
    )
  }

  return problems
}

/** Problems a change would introduce. Ones the file already had do not count. */
export function newProblems(before: string, after: string): string[] {
  const known = new Set(configProblems(before))

  return configProblems(after).filter(problem => !known.has(problem))
}
