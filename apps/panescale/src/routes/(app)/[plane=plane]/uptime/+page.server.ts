import { error } from "@sveltejs/kit"
import { requirePlane } from "#lib/server/planes.ts"
import { historyOf } from "#lib/server/uptime/history.ts"
import { readRange, windowOf } from "#lib/uptime.ts"

export async function load({ params, url }) {
  const history = historyOf(params.plane)
  if (!history) {
    error(
      404,
      "The uptime history is off. An administrator can turn it on in the settings.",
      {
        kind: "missing"
      }
    )
  }

  const nodes = await requirePlane(params.plane).nodes.fetch()
  const now = Date.now()
  // the page may as well show what it just heard
  history.observe(params.plane, nodes, now)

  const range = readRange(url.searchParams.get("range"))
  const window = windowOf(range, now)
  const spans = history.spans(params.plane, window.from)

  return {
    range,
    window,
    machines: nodes
      .map(({ id, name, online }) => ({
        id,
        name,
        online,
        spans: spans.get(id) ?? []
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }
}
