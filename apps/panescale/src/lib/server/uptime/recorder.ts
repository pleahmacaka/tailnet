import { type ControlPlaneKind, TailnetError } from "@tailnet/core"
import { planeKinds, requirePlane } from "#lib/server/planes.ts"
import { CHECK_EVERY } from "#lib/uptime.ts"
import { historyOf } from "./history.ts"

/** Asks a control plane who is connected, if its history is switched on. */
export async function check(plane: ControlPlaneKind) {
  if (!historyOf(plane)) return

  try {
    const machines = await requirePlane(plane).nodes.fetch()
    // it may have been switched off in the meantime
    historyOf(plane)?.observe(plane, machines, Date.now())
  } catch (error) {
    // a server that does not answer leaves a gap, which is what happened
    if (!(error instanceof TailnetError)) console.error(error)
  }
}

export function startRecorder() {
  const checkAll = () => {
    for (const plane of planeKinds()) check(plane)
  }

  checkAll()
  // on its own this must not keep a server alive that was told to stop
  setInterval(checkAll, CHECK_EVERY).unref()
}
