import type { ControlPlaneKind } from "@tailnet/core"
import type { SearchIndex } from "#lib/palette.ts"
import { toPerson } from "#lib/tailnet/people.ts"
import { orNull } from "./errors.ts"
import { planeKinds, requirePlane } from "./planes.ts"

async function indexOf(
  kind: ControlPlaneKind
): Promise<Omit<SearchIndex, "missing"> | null> {
  const plane = requirePlane(kind)
  const [nodes, users] = await Promise.all([
    orNull(plane.nodes.fetch()),
    orNull(plane.users.fetch())
  ])
  if (!nodes) return null

  return {
    machines: nodes.map(node => ({
      plane: kind,
      id: node.id,
      name: node.name,
      owner: toPerson(node.owner, users ?? [])?.label ?? node.tags.join(" "),
      address: node.addresses[0] ?? "",
      words: [
        ...node.addresses,
        ...node.tags,
        node.hostname,
        node.owner?.name ?? ""
      ],
      online: node.online
    })),
    people: (users ?? []).flatMap(user => {
      const person = toPerson(user, users ?? [])

      return person ? [{ plane: kind, person, email: user.email }] : []
    })
  }
}

/** Every machine and person there is. One server that is down hides only its own. */
export async function loadSearchIndex(): Promise<SearchIndex> {
  const kinds = planeKinds()
  const indexes = await Promise.all(kinds.map(indexOf))

  return {
    machines: indexes.flatMap(index => index?.machines ?? []),
    people: indexes.flatMap(index => index?.people ?? []),
    missing: kinds.filter((_, position) => !indexes[position])
  }
}
