import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { UptimeStore } from "../../src/lib/server/uptime/store.ts"
import {
  duration,
  percent,
  type Span,
  summarize,
  toBars,
  windowOf,
  withGaps
} from "../../src/lib/uptime.ts"
import { NOW } from "./fixtures.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Minutes after {@link NOW}. */
const at = (minutes: number) => NOW + minutes * MINUTE

const online = (since: number, until: number): Span => ({
  online: true,
  since,
  until
})
const offline = (since: number, until: number): Span => ({
  online: false,
  since,
  until
})

describe("recording", () => {
  let store: UptimeStore

  beforeEach(() => {
    store = new UptimeStore(":memory:")
  })
  afterEach(() => store.close())

  /** One check that found a single machine, last seen at `seen` if offline. */
  function check(minute: number, isOnline: boolean, seen?: number) {
    const lastSeen =
      seen === undefined ? null : new Date(at(seen)).toISOString()
    store.observe(
      "headscale",
      [{ id: "1", online: isOnline, lastSeen }],
      at(minute)
    )
  }
  const recorded = () => store.spans("headscale", 0).get("1")

  test("one stretch grows while nothing changes", () => {
    for (const minute of [0, 1, 2]) check(minute, true)

    expect(recorded()).toEqual([online(at(0), at(2))])
  })

  test("going offline ends a stretch when the server last saw the machine", () => {
    check(0, true)
    check(1, true)
    check(2, false, 1.5)
    check(3, false, 1.5)

    expect(recorded()).toEqual([
      online(at(0), at(1.5)),
      offline(at(1.5), at(3))
    ])
  })

  test("coming back starts the next one", () => {
    check(0, false)
    check(1, true)

    expect(recorded()).toEqual([offline(at(0), at(1)), online(at(1), at(1))])
  })

  test("a machine that was offline before the first check has been since then", () => {
    check(0, false, -120)

    expect(recorded()).toEqual([offline(at(-120), at(0))])
  })

  test("an online machine leaves a gap while nobody was looking", () => {
    check(0, true)
    check(60, true)

    expect(recorded()).toEqual([online(at(0), at(0)), online(at(60), at(60))])
  })

  test("an offline machine that was not seen since stayed offline", () => {
    check(0, false, -5)
    check(60, false, -5)

    expect(recorded()).toEqual([offline(at(-5), at(60))])
  })

  test("a visit while nobody was looking shows in when it was last seen", () => {
    check(0, false, -5)
    check(60, false, 30)

    expect(recorded()).toEqual([
      offline(at(-5), at(0)),
      offline(at(30), at(60))
    ])
  })

  test("a server without last seen times is only believed while it is asked", () => {
    check(0, false)
    check(1, false)
    check(60, false)

    expect(recorded()).toEqual([offline(at(0), at(1)), offline(at(60), at(60))])
  })

  test("a clock that is set back changes nothing", () => {
    check(10, true)
    check(5, false)

    expect(recorded()).toEqual([online(at(10), at(10))])
  })

  test("what ended 90 days ago is dropped", () => {
    check(0, true)
    check((91 * DAY) / MINUTE, true)

    expect(recorded()).toHaveLength(1)
  })

  test("control planes are switched on and forgotten one by one", () => {
    store.setRecorded("headscale", true)
    store.setRecorded("headscale", true)
    store.setRecorded("tailscale", true)
    store.setRecorded("tailscale", false)
    expect(store.recorded()).toEqual(["headscale"])

    check(0, true)
    store.forget("tailscale")
    expect(store.hasSpans("headscale")).toBe(true)
    store.forget("headscale")
    expect(store.hasSpans("headscale")).toBe(false)
  })
})

describe("reading it", () => {
  const window = windowOf("day", NOW + 10 * MINUTE)

  test("the last bar is the one still going on", () => {
    const bars = toBars([], window)

    expect(bars).toHaveLength(48)
    expect(bars.at(-1)).toEqual({
      from: NOW,
      to: NOW + 10 * MINUTE,
      online: 0,
      offline: 0
    })
  })

  test("a bar knows how much of it was spent offline", () => {
    const spans = [
      online(NOW - DAY * 3, NOW - 20 * MINUTE),
      offline(NOW - 20 * MINUTE, NOW - 5 * MINUTE),
      online(NOW - 5 * MINUTE, NOW)
    ]

    expect(toBars(spans, window).at(-2)).toMatchObject({
      online: 15 * MINUTE,
      offline: 15 * MINUTE
    })
  })

  test("time nobody was looking counts neither way", () => {
    const spans = [
      offline(NOW - 10 * HOUR, NOW - 9 * HOUR),
      online(NOW - 3 * HOUR, NOW)
    ]

    expect(summarize(spans, window)).toEqual({
      uptime: 0.75,
      interruptions: 1
    })
    expect(summarize([], window)).toEqual({ uptime: null, interruptions: 0 })
  })

  test("what nobody recorded gets a line of its own", () => {
    const before = online(at(0), at(10))
    const after = online(at(60), at(70))

    expect(withGaps([before, after])).toEqual([
      before,
      { online: null, since: at(10), until: at(60) },
      after
    ])
    expect(withGaps([before, offline(at(11), at(12))])).toHaveLength(2)
  })

  test.each([
    [1, "100%"],
    [0.99999, "99.9%"],
    [0.5, "50%"],
    [0.0001, "<0.1%"],
    [0, "0%"]
  ])("%p reads as %p", (uptime, text) => {
    expect(percent(uptime)).toBe(text)
  })

  test.each([
    [20_000, "under 1m"],
    [5 * MINUTE + 20_000, "5m"],
    [2 * HOUR + 14 * MINUTE, "2h 14m"],
    [3 * DAY + 5 * MINUTE, "3d"],
    [3 * DAY + 4 * HOUR + 59 * MINUTE, "3d 4h"]
  ])("%p ms reads as %p", (time, text) => {
    expect(duration(time)).toBe(text)
  })
})
