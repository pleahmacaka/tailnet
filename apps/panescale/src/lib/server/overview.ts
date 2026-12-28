import type { ControlPlaneKind } from "@tailnet/core"
import { Headscale } from "@tailnet/headscale"
import { type Overview, toOverview } from "#lib/tailnet/overview.ts"
import { orNull } from "./errors.ts"
import { loadMachines } from "./machines.ts"
import { apiKeyOf, requirePlane, serverPlanes } from "./planes.ts"

/** Only the machines have to be readable, the rest is left out when it is not. */
export async function loadOverview(kind: ControlPlaneKind): Promise<Overview> {
  const plane = requirePlane(kind)
  const [{ machines, users }, keys, policy, apiKeys] = await Promise.all([
    loadMachines(kind),
    orNull(plane.keys.fetch()),
    orNull(plane.policy.fetch()),
    plane instanceof Headscale ? orNull(plane.apiKeys.fetch()) : null
  ])

  return toOverview({
    kind,
    machines,
    users,
    keys,
    policyUpdatedAt: policy?.updatedAt ?? null,
    apiKeys,
    ownKey: {
      secret: apiKeyOf(kind),
      isServers: apiKeyOf(kind) === serverPlanes.get(kind)?.apiKey
    }
  })
}
