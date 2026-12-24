import { Database } from "bun:sqlite"
import type { ControlPlaneKind, TailnetNode } from "@tailnet/core"
import { KEPT_DAYS, MAX_GAP, type Span } from "#lib/uptime.ts"

const KEPT = KEPT_DAYS * 24 * 60 * 60 * 1000

const SCHEMA = `
  PRAGMA journal_mode = WAL;

  -- the control planes somebody switched the history on for
  CREATE TABLE IF NOT EXISTS recording (
    plane TEXT PRIMARY KEY
  ) STRICT;

  CREATE TABLE IF NOT EXISTS span (
    id INTEGER PRIMARY KEY,
    plane TEXT NOT NULL,
    machine TEXT NOT NULL,
    online INTEGER NOT NULL,
    since INTEGER NOT NULL,
    until INTEGER NOT NULL
  ) STRICT;

  CREATE INDEX IF NOT EXISTS span_machine ON span (plane, machine, until);
`

type Machine = Pick<TailnetNode, "id" | "online" | "lastSeen">

interface SpanRow {
  id: number
  machine: string
  online: number
  since: number
  until: number
}

/** When machines were online and offline, in a SQLite file. */
export class UptimeStore {
  readonly #db: Database

  /** @param path - Created when it does not exist, unlike its directory. */
  constructor(path: string) {
    this.#db = new Database(path, { create: true, strict: true })
    this.#db.run(SCHEMA)
  }

  recorded(): ControlPlaneKind[] {
    return this.#db
      .query<{ plane: ControlPlaneKind }, []>("SELECT plane FROM recording")
      .all()
      .map(({ plane }) => plane)
  }

  setRecorded(plane: ControlPlaneKind, on: boolean) {
    this.#db
      .query(
        on
          ? "INSERT OR IGNORE INTO recording (plane) VALUES ($plane)"
          : "DELETE FROM recording WHERE plane = $plane"
      )
      .run({ plane })
  }

  /** Notes what a control plane says about its machines at one moment. */
  observe(plane: ControlPlaneKind, machines: Machine[], now: number) {
    this.#db.transaction(() => {
      const latest = this.#latest(plane)
      for (const machine of machines) {
        this.#note(plane, machine, latest.get(machine.id), now)
      }

      this.#db
        .query("DELETE FROM span WHERE until < $before")
        .run({ before: now - KEPT })
    })()
  }

  #note(
    plane: ControlPlaneKind,
    { id, online, lastSeen }: Machine,
    last: SpanRow | undefined,
    now: number
  ) {
    // the clock was set back, so wait until it is past what is known
    if (last && last.until > now) return

    const seen = lastSeen ? Math.min(Date.parse(lastSeen), now) : null
    const isCurrent = last !== undefined && now - last.until <= MAX_GAP

    if (last && Boolean(last.online) === online) {
      // the server also knows when an offline machine was last there, which
      // tells whether it came back while nobody was looking
      const stayed = online || seen === null ? isCurrent : seen <= last.until
      if (stayed) return this.#extend(last.id, now)
    }

    const since = online
      ? now
      : Math.max(seen ?? now, last?.until ?? Number.NEGATIVE_INFINITY)
    if (last && isCurrent && Boolean(last.online) !== online) {
      this.#extend(last.id, since)
    }

    this.#db
      .query(
        `INSERT INTO span (plane, machine, online, since, until)
         VALUES ($plane, $machine, $online, $since, $until)`
      )
      .run({ plane, machine: id, online: Number(online), since, until: now })
  }

  #extend(id: number, until: number) {
    this.#db
      .query("UPDATE span SET until = $until WHERE id = $id")
      .run({ id, until })
  }

  #latest(plane: ControlPlaneKind): Map<string, SpanRow> {
    // the ids grow with time, and SQLite takes the other columns from that row
    const rows = this.#db
      .query<SpanRow, { plane: string }>(
        `SELECT max(id) AS id, machine, online, since, until
         FROM span WHERE plane = $plane GROUP BY machine`
      )
      .all({ plane })

    return new Map(rows.map(row => [row.machine, row]))
  }

  /** What is known since a moment, oldest first, by machine. */
  spans(plane: ControlPlaneKind, from: number): Map<string, Span[]> {
    const rows = this.#db
      .query<SpanRow, { plane: string; from: number }>(
        `SELECT id, machine, online, since, until FROM span
         WHERE plane = $plane AND until > $from ORDER BY id`
      )
      .all({ plane, from })

    const spans = new Map<string, Span[]>()
    for (const { machine, online, since, until } of rows) {
      const own = spans.get(machine) ?? []
      own.push({ online: Boolean(online), since, until })
      spans.set(machine, own)
    }

    return spans
  }

  hasSpans(plane: ControlPlaneKind): boolean {
    return (
      this.#db
        .query("SELECT 1 FROM span WHERE plane = $plane LIMIT 1")
        .get({ plane }) !== null
    )
  }

  forget(plane: ControlPlaneKind) {
    this.#db.query("DELETE FROM span WHERE plane = $plane").run({ plane })
  }

  close() {
    this.#db.close()
  }
}
