import { requirePlane } from "#lib/server/planes.ts"

export async function load({ params }) {
  return { keys: await requirePlane(params.plane).keys.fetch() }
}
