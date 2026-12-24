const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000_000],
  ["month", 2_592_000_000],
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
  ["second", 1000]
]

export function timeAgo(timestamp: string | undefined, now = Date.now()) {
  if (!timestamp) return "never"

  const parsed = Date.parse(timestamp)
  // tailscaled sends Go's zero time for "this never happened"
  if (Number.isNaN(parsed) || parsed <= 0) return "never"

  const elapsed = parsed - now

  for (const [unit, size] of UNITS) {
    if (Math.abs(elapsed) >= size) {
      return relative.format(Math.round(elapsed / size), unit)
    }
  }

  return "just now"
}

/** Go's zero time stands for "never" in every API here, so read it as such. */
export function realDate(timestamp: string | null | undefined): string | null {
  if (!timestamp || !(Date.parse(timestamp) > 0)) return null

  return timestamp
}

const exact = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short"
})

export function dateTime(timestamp: string) {
  return exact.format(new Date(timestamp))
}

const day = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })
const clock = new Intl.DateTimeFormat("en", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
})

/** Such as `Dec 24`, for next to a {@link clockTime}. */
export function shortDate(timestamp: string) {
  return day.format(new Date(timestamp))
}

/** Such as `18:05`. */
export function clockTime(timestamp: string) {
  return clock.format(new Date(timestamp))
}

/** `1.106.6-t30c547a20-g232ccd588` without the build, as people say it. */
export function shortVersion(version: string) {
  return version.split("-")[0] ?? version
}

const OS_NAMES: Record<string, string> = {
  linux: "Linux",
  macos: "macOS",
  windows: "Windows",
  ios: "iOS",
  android: "Android",
  freebsd: "FreeBSD",
  openbsd: "OpenBSD",
  tvos: "tvOS"
}

export function osName(os: string) {
  return OS_NAMES[os.toLowerCase()] ?? os
}

/** The word alone, for where the number looks different. */
export const nounFor = (count: number, noun: string) =>
  count === 1 ? noun : `${noun}s`

export function plural(count: number, noun: string) {
  return `${count} ${nounFor(count, noun)}`
}

export function bytes(count: number) {
  if (count < 1024) return `${count} B`

  const units = ["KB", "MB", "GB", "TB"]
  let value = count / 1024
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`
}

export function shortName(dnsName: string, hostName: string) {
  const [label] = dnsName.split(".")

  return label || hostName
}
