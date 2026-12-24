import { json } from "@sveltejs/kit"
import { loadMachines } from "#lib/server/machines.ts"
import type { PersonCardData } from "#lib/tailnet/users.ts"
import { toUserViews } from "#lib/tailnet/users.ts"

export async function GET({ params }) {
  const { nodes, users, machines } = await loadMachines(params.plane)
  const user = toUserViews(users ?? [], nodes, params.plane).find(
    ({ name }) => name === params.name
  )

  return json({
    user: user ?? null,
    isReadable: users !== null,
    machines: machines
      .filter(({ owner }) => owner?.name === params.name)
      .map(({ id, name, online, lastSeen }) => ({ id, name, online, lastSeen }))
      .sort((a, b) => a.name.localeCompare(b.name))
  } satisfies PersonCardData)
}
