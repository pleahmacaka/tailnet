const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How often PaneScale asks which machines are connected. */
export const CHECK_EVERY = MINUTE

/** Longer than this without an answer, and nobody knows what happened. */
export const MAX_GAP = 3 * CHECK_EVERY

export const KEPT_DAYS = 90

/** A stretch of time a machine was online or offline, as timestamps. */
export interface Span {
  online: boolean
  since: number
  /** When it was last seen that way, or when it changed. */
  until: number
}

export const RANGES = {
  day: { label: "24 hours", size: 30 * MINUTE, bars: 48 },
  week: { label: "7 days", size: 3 * HOUR, bars: 56 },
  month: { label: "30 days", size: 12 * HOUR, bars: 60 }
}

export type RangeKey = keyof typeof RANGES

export function readRange(value: string | null): RangeKey {
  return value && value in RANGES ? (value as RangeKey) : "day"
}

/** What a chart covers: whole bars, the last of them still going on. */
export interface Window {
  from: number
  now: number
  size: number
  bars: number
}

export function windowOf(range: RangeKey, now: number): Window {
  const { size, bars } = RANGES[range]

  return { from: Math.ceil(now / size) * size - size * bars, now, size, bars }
}

/** Milliseconds a machine was seen online and offline. The rest is unknown. */
export interface Share {
  online: number
  offline: number
}

export interface Bar extends Share {
  from: number
  to: number
}

function shareOf(spans: Span[], from: number, to: number): Share {
  const share = { online: 0, offline: 0 }
  for (const { online, since, until } of spans) {
    const time = Math.min(until, to) - Math.max(since, from)
    if (time > 0) share[online ? "online" : "offline"] += time
  }

  return share
}

export function toBars(spans: Span[], window: Window): Bar[] {
  return Array.from({ length: window.bars }, (_, index) => {
    const from = window.from + index * window.size
    const to = Math.min(from + window.size, window.now)

    return { from, to, ...shareOf(spans, from, to) }
  })
}

/** From 0 to 1, or null while nothing is known. */
export function uptimeOf({ online, offline }: Share): number | null {
  return online + offline > 0 ? online / (online + offline) : null
}

/** Never rounds up, so 100% means there was not a single interruption. */
export function percent(uptime: number): string {
  if (uptime > 0 && uptime < 0.001) return "<0.1%"

  return `${Math.floor(uptime * 1000) / 10}%`
}

export interface Summary {
  uptime: number | null
  /** How many times it went offline, or was already. */
  interruptions: number
}

export function summarize(spans: Span[], { from, now }: Window): Summary {
  return {
    uptime: uptimeOf(shareOf(spans, from, now)),
    interruptions: spans.filter(span => !span.online && span.until > from)
      .length
  }
}

/** Whether a span is still going on, going by the last check. */
export const isOngoing = (span: Pick<Span, "until">, now: number) =>
  now - span.until <= MAX_GAP

/** A line in the list of what happened. `online` is null while unrecorded. */
export interface Stretch extends Omit<Span, "online"> {
  online: boolean | null
}

/** Puts what nobody recorded in between, so that it is not mistaken for uptime. */
export function withGaps(spans: Span[]): Stretch[] {
  return spans.flatMap((span, index) => {
    const before = spans[index - 1]
    if (!before || span.since - before.until <= MAX_GAP) return [span]

    return [{ online: null, since: before.until, until: span.since }, span]
  })
}

const UNITS: [string, number][] = [
  ["d", DAY],
  ["h", HOUR],
  ["m", MINUTE]
]

/** Such as `2d 4h`. The two largest units are all anybody reads. */
export function duration(time: number): string {
  const first = UNITS.findIndex(([, size]) => time >= size)
  if (first < 0) return "under 1m"

  const parts: string[] = []
  let rest = time
  for (const [unit, size] of UNITS.slice(first, first + 2)) {
    const count = Math.floor(rest / size)
    if (count) parts.push(`${count}${unit}`)
    rest -= count * size
  }

  return parts.join(" ")
}
