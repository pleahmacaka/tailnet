import { requirePlane } from "#lib/server/planes.ts"

export async function load({ params }) {
  requirePlane(params.plane)
}
