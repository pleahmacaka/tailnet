import { existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import type { ControlPlaneKind } from "@tailnet/core"
import { FormError } from "#lib/server/errors.ts"
import { PANESCALE_DATA_DIR } from "$app/env/private"
import { UptimeStore } from "./store.ts"

const FILE = join(PANESCALE_DATA_DIR, "uptime.sqlite")

let store = openExisting()

/** Nothing is written until somebody switches the history on. */
function openExisting(): UptimeStore | null {
  if (!existsSync(FILE)) return null

  try {
    return new UptimeStore(FILE)
  } catch (error) {
    console.error(`The uptime history in ${FILE} cannot be opened`, error)

    return null
  }
}

function openOrCreate(): UptimeStore {
  try {
    mkdirSync(PANESCALE_DATA_DIR, { recursive: true, mode: 0o700 })

    return new UptimeStore(FILE)
  } catch (error) {
    console.error(error)
    throw new FormError(
      `PaneScale cannot write to ${PANESCALE_DATA_DIR}. Set PANESCALE_DATA_DIR to a directory it may write to.`
    )
  }
}

/** The store, for a control plane whose history is switched on. */
export function historyOf(plane: ControlPlaneKind): UptimeStore | null {
  return isRecorded(plane) ? store : null
}

export const isRecorded = (plane: ControlPlaneKind): boolean =>
  store?.recorded().includes(plane) ?? false

export const hasHistory = (plane: ControlPlaneKind): boolean =>
  store?.hasSpans(plane) ?? false

export function setRecorded(plane: ControlPlaneKind, on: boolean) {
  if (on) store ??= openOrCreate()
  store?.setRecorded(plane, on)
}

export function forget(plane: ControlPlaneKind) {
  store?.forget(plane)
}
