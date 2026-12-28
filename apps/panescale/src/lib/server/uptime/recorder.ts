import { type ControlPlaneKind, TailnetError } from "@tailnet/core"
import { serverPlanes } from "#lib/server/planes.ts"
import { CHECK_EVERY } from "#lib/uptime.ts"
import { historyOf } from "./history.ts"

/**
 * Asks a control plane who is connected, if its history is switched on. That
 * goes on while nobody is signed in, so it takes a key from the environment.
 */
export async function check(plane: ControlPlaneKind) {
  const client = serverPlanes.get(plane)?.client
  if (!client || !historyOf(plane)) return

  try {
    const machines = await client.nodes.fetch()
    // it may have been switched off in the meantime
    historyOf(plane)?.observe(plane, machines, Date.now())
  } catch (error) {
    // a server that does not answer leaves a gap, which is what happened
    if (!(error instanceof TailnetError)) console.error(error)
  }
}

export function startRecorder() {
  const checkAll = () => {
    for (const plane of serverPlanes.keys()) check(plane)
  }

  checkAll()
  // on its own this must not keep a server alive that was told to stop
  setInterval(checkAll, CHECK_EVERY).unref()
}
