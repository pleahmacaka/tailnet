import { createAuthKey, joinTarget } from "#lib/server/authKeys.ts"
import { orNull } from "#lib/server/errors.ts"
import { days, mutate, text } from "#lib/server/forms.ts"
import { loadPolicyFacts } from "#lib/server/machines.ts"
import {
  apiKeyOf,
  requireHeadscale,
  requirePlane,
  serverPlanes
} from "#lib/server/planes.ts"
import { toApiKeyViews, toKeyViews } from "#lib/tailnet/keys.ts"

const DAY = 24 * 60 * 60

export async function load({ params }) {
  const plane = requirePlane(params.plane)
  const isHeadscale = params.plane === "headscale"

  const [keys, policy, users, apiKeys] = await Promise.all([
    plane.keys.fetch(),
    loadPolicyFacts(params.plane),
    // a Tailscale token can be allowed to read keys and not users, which only
    // costs the names of the owners
    isHeadscale ? plane.users.fetch() : orNull(plane.users.fetch()),
    isHeadscale ? requireHeadscale(params.plane).apiKeys.fetch() : null
  ])

  return {
    keys: toKeyViews(keys, users ?? []),
    tags: policy.tags,
    owners: isHeadscale
      ? (users ?? []).map(({ id, name }) => ({ id, name }))
      : [],
    join: await joinTarget(params.plane),
    apiKeys:
      apiKeys &&
      toApiKeyViews(apiKeys, {
        server: serverPlanes.get("headscale")?.apiKey,
        session: apiKeyOf("headscale")
      })
  }
}

export const actions = {
  create: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() => createAuthKey(params.plane, form))
  },

  revoke: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).keys.revoke(text(form, "id"))

      return { message: "Auth key revoked" }
    })
  },

  delete: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requireHeadscale(params.plane).keys.delete(text(form, "id"))

      return { message: "Auth key deleted" }
    })
  },

  createApiKey: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const secret = await requireHeadscale(params.plane).apiKeys.create(
        days(form, "days", 90) * DAY
      )

      return { message: "API key created", secret }
    })
  },

  expireApiKey: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requireHeadscale(params.plane).apiKeys.expire(text(form, "prefix"))

      return { message: "API key expired" }
    })
  },

  deleteApiKey: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requireHeadscale(params.plane).apiKeys.delete(text(form, "prefix"))

      return { message: "API key deleted" }
    })
  }
}
