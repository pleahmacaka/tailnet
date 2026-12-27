import { loadOverview } from "#lib/server/overview.ts"

export async function load({ params }) {
  return { overview: await loadOverview(params.plane) }
}
