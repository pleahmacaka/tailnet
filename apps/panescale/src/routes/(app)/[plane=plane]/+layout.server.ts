import { error } from "@sveltejs/kit"
import { PLANE_LABELS } from "#lib/planes.ts"

export async function load({ params, parent }) {
  const { planes } = await parent()
  const plane = planes.find(candidate => candidate.kind === params.plane)
  if (!plane) error(404, `${PLANE_LABELS[params.plane]} is not configured`)

  return { plane }
}
