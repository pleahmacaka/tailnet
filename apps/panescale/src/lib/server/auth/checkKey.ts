import {
  type ControlPlaneKind,
  NotFoundError,
  ServerUnreachableError,
  TimeoutError,
  UnauthorizedError
} from "@tailnet/core"
import { Headscale } from "@tailnet/headscale"
import { PLANE_LABELS } from "#lib/planes.ts"
import { connect } from "#lib/server/planes.ts"

/** Why a server's API key does not open PaneScale, or null when it does. */
export async function checkKey(
  kind: ControlPlaneKind,
  key: string
): Promise<{ status: number; reason: string } | null> {
  const { client } = connect(kind, key)

  try {
    // the health of Headscale may one day be open to all, its keys never will
    await (client instanceof Headscale
      ? client.apiKeys.fetch()
      : client.nodes.fetch())

    return null
  } catch (error) {
    // a key for another tailnet is told that this one does not exist
    if (error instanceof UnauthorizedError || error instanceof NotFoundError) {
      return { status: 401, reason: "That key is not right." }
    }

    if (
      error instanceof ServerUnreachableError ||
      error instanceof TimeoutError
    ) {
      return { status: 503, reason: `${PLANE_LABELS[kind]} did not answer.` }
    }

    const cause = error instanceof Error ? error.message : String(error)
    console.error(`${PLANE_LABELS[kind]} could not check a key. ${cause}`)

    return {
      status: 502,
      reason: `${PLANE_LABELS[kind]} could not check the key. The server log says why.`
    }
  }
}
