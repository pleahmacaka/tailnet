import { readFile, stat } from "node:fs/promises"
import { basename, dirname, isAbsolute, join } from "node:path"
import { FormError } from "#lib/server/errors.ts"
import { applyConfig } from "#lib/server/restart/apply.ts"
import {
  isHealthy,
  metricsStartTime,
  waitUntilHealthy
} from "#lib/server/restart/health.ts"
import {
  createRestarter,
  type Restarter
} from "#lib/server/restart/restarter.ts"
import {
  DOCKER_SOCKET,
  HEADSCALE_CONFIG_PATH,
  HEADSCALE_RESTART,
  HEADSCALE_URL
} from "$app/env/private"
import { changedLines, type LineChange } from "./changes.ts"
import { newProblems } from "./checks.ts"
import { getIn, readConfig, same } from "./edit.ts"
import { fileProblem, isWritable, keepBackup, writeTextFile } from "./file.ts"
import {
  type ConfigSection,
  type ExtraRecord,
  parseRecords,
  readRecords,
  SECTIONS,
  type SectionName
} from "./sections.ts"

/** How long a restarted server gets to answer again. */
const RESTART_LIMIT = 30_000

const START_SLACK = 1500

export interface RestartState {
  /** What a restart from here runs, or null when that is not set up. */
  command: string | null
  /** Whether the file holds changes the running server has not read. */
  pending: boolean
  /** False when `pending` only rests on what was saved from here. */
  certain: boolean
}

export interface ConfigFile {
  path: string
  data: Record<string, unknown>
  /** Why it cannot be changed from here, or null when it can. */
  locked: string | null
  restart: RestartState
}

export type ConfigState =
  | { status: "unset" }
  | { status: "unreadable"; path: string; reason: string }
  | ({ status: "ready" } & ConfigFile)

export interface ConfigReview {
  section: SectionName
  lines: LineChange[]
}

const restarter: Restarter | null =
  HEADSCALE_RESTART && HEADSCALE_CONFIG_PATH
    ? createRestarter(HEADSCALE_RESTART, {
        configPath: HEADSCALE_CONFIG_PATH,
        dockerSocket: DOCKER_SOCKET
      })
    : null

/** Set after a save that nothing restarted, for servers without metrics. */
let savedWithoutRestart = false

let metricsRetryAt = 0

async function serverStartedAt(
  data: Record<string, unknown>
): Promise<Date | null> {
  const known = await restarter?.startedAt().catch(() => null)
  if (known) return known
  if (Date.now() < metricsRetryAt) return null

  const started = await metricsStartTime(
    String(getIn(data, ["metrics_listen_addr"]) ?? ""),
    HEADSCALE_URL
  )
  // out of reach is out of reach, so do not hold up every page for it
  if (!started) metricsRetryAt = Date.now() + 60_000

  return started
}

async function restartState(
  path: string,
  data: Record<string, unknown>
): Promise<RestartState> {
  const [{ mtimeMs }, started] = await Promise.all([
    stat(path),
    serverStartedAt(data)
  ])

  return {
    command: restarter?.label ?? null,
    pending: started
      ? mtimeMs > started.getTime() + START_SLACK
      : savedWithoutRestart,
    certain: started !== null
  }
}

async function lockReason(path: string): Promise<string | null> {
  if (path.endsWith(".json")) {
    return "PaneScale only edits YAML, and this config file is JSON."
  }
  if (!(await isWritable(path))) {
    return `PaneScale is not allowed to write ${path}.`
  }

  return null
}

export async function loadConfig(): Promise<ConfigState> {
  const path = HEADSCALE_CONFIG_PATH
  if (!path) return { status: "unset" }

  try {
    const data = readConfig(await readFile(path, "utf8"))
    const [locked, restart] = await Promise.all([
      lockReason(path),
      restartState(path, data)
    ])

    return { status: "ready", path, data, locked, restart }
  } catch (error) {
    const reason =
      error instanceof FormError ? error.message : fileProblem(path, error)

    return { status: "unreadable", path, reason }
  }
}

/**
 * The address machines are told to connect to, or null when the config does
 * not say. PaneScale itself may reach the server at an internal one.
 */
export async function serverUrl(): Promise<string | null> {
  if (!HEADSCALE_CONFIG_PATH) return null

  const source = await readFile(HEADSCALE_CONFIG_PATH, "utf8").catch(() => "")
  try {
    const url = getIn(readConfig(source), ["server_url"])

    // the origin alone, so that credentials in the address stay here
    return typeof url === "string" ? (URL.parse(url)?.origin ?? null) : null
  } catch {
    return null
  }
}

async function readSource(): Promise<{ path: string; source: string }> {
  const path = HEADSCALE_CONFIG_PATH
  if (!path) throw new FormError("HEADSCALE_CONFIG_PATH is not set")

  const locked = await lockReason(path)
  if (locked) throw new FormError(locked)

  try {
    return { path, source: await readFile(path, "utf8") }
  } catch (error) {
    throw new FormError(`Could not read ${fileProblem(path, error)}`)
  }
}

export interface SectionChange {
  section: SectionName
  /** What the form was opened with. */
  base: unknown
  draft: Record<string, unknown>
}

function planSection(source: string, change: SectionChange): string {
  const section = SECTIONS[change.section] as ConfigSection<unknown>
  const current = section.read(readConfig(source))
  if (!same(change.base, current)) {
    throw new FormError(
      "These settings were changed in the config file since you opened this page. Discard your edits to see the current values."
    )
  }

  const next = section.write(source, section.parse(change.draft), current)
  if (next === source) throw new FormError("There is nothing to change")

  const [problem] = newProblems(source, next)
  if (problem) throw new FormError(problem)

  return next
}

/** What saving would do to the file, without touching it. */
export async function reviewSection(
  change: SectionChange
): Promise<ConfigReview> {
  const { source } = await readSource()

  return {
    section: change.section,
    lines: changedLines(source, planSection(source, change))
  }
}

let queue: Promise<unknown> = Promise.resolve()

/** Two saves at once would each restart the server under the other. */
function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work)
  queue = result.catch(() => undefined)

  return result
}

/** Writes the section and restarts the server, and says what came of it. */
export function applySection(change: SectionChange): Promise<string> {
  return oneAtATime(async () => {
    const { path, source } = await readSource()
    const next = planSection(source, change)

    const live = await applyConfig({
      restarter,
      async write() {
        await keepBackup(path, source)
        await writeTextFile(path, next, source)
      },
      restore: () => writeTextFile(path, source, next),
      comesUp: () => waitUntilHealthy(HEADSCALE_URL, RESTART_LIMIT),
      isUp: () => isHealthy(HEADSCALE_URL)
    })
    savedWithoutRestart = !live
    if (live) return "Saved. Headscale restarted and is using it."

    return `Saved to ${basename(path)}. Headscale still runs with the old settings until it is restarted.`
  })
}

/** Restarts the server as it is, for a file that was changed by hand. */
export function restartServer(): Promise<string> {
  return oneAtATime(async () => {
    if (!restarter) throw new FormError("HEADSCALE_RESTART is not set")

    const problem = await restarter.configTest().catch(() => null)
    if (problem) {
      throw new FormError(
        `Headscale would not start with this config file, so it was not restarted.\n${problem}`
      )
    }

    try {
      await restarter.restart()
    } catch (error) {
      throw new FormError(
        `Headscale could not be restarted. ${(error as Error).message}`
      )
    }
    if (!(await waitUntilHealthy(HEADSCALE_URL, RESTART_LIMIT))) {
      throw new FormError(
        "Headscale was restarted but does not answer. Check its log."
      )
    }
    savedWithoutRestart = false

    return "Headscale restarted and is using the config file as it is now."
  })
}

/** For a server that does not tell when it started. */
export function confirmRestarted(): string {
  savedWithoutRestart = false

  return "Good. The notice comes back with the next change."
}

export interface RecordsView {
  records: ExtraRecord[]
  /** The JSON file they live in, or null when they are in the config. */
  file: string | null
  /** Why they cannot be changed from here, or null when they can. */
  locked: string | null
}

function recordsPath(config: ConfigFile): string | null {
  const path = getIn(config.data, ["dns", "extra_records_path"])
  if (!path) return null

  return isAbsolute(String(path))
    ? String(path)
    : join(dirname(config.path), String(path))
}

export async function loadRecords(config: ConfigFile): Promise<RecordsView> {
  const file = recordsPath(config)
  if (!file) {
    return {
      records: SECTIONS.records.read(config.data),
      file: null,
      locked: config.locked
    }
  }

  try {
    const records = readRecords(JSON.parse(await readFile(file, "utf8")))
    const locked = (await isWritable(file))
      ? null
      : `PaneScale is not allowed to write ${file}.`

    return { records, file, locked }
  } catch (error) {
    const reason =
      error instanceof SyntaxError
        ? `${file} is not valid JSON.`
        : `Records come from a file PaneScale cannot read. ${fileProblem(file, error)}. Make it available at the same path to edit records here.`

    return { records: [], file, locked: reason }
  }
}

/** Headscale watches this file and picks up a change by itself. */
export function saveRecordsFile(
  base: unknown,
  draft: Record<string, unknown>
): Promise<string> {
  return oneAtATime(async () => {
    const config = await loadConfig()
    const file = config.status === "ready" ? recordsPath(config) : null
    if (!file) throw new FormError("Records do not come from a file")

    const source = await readFile(file, "utf8").catch(error => {
      throw new FormError(`Could not read ${fileProblem(file, error)}`)
    })
    if (!same(base, readRecords(JSON.parse(source)))) {
      throw new FormError(
        "The records were changed since you opened this page. Discard your edits to see the current ones."
      )
    }

    const next = `${JSON.stringify(parseRecords(draft), null, 2)}\n`
    await keepBackup(file, source)
    await writeTextFile(file, next, source)

    return "Records saved. Headscale picks them up within a few seconds, without a restart."
  })
}
