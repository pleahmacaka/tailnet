import { createAuthKey, joinTarget } from "#lib/server/authKeys.ts"
import { FormError } from "#lib/server/errors.ts"
import { list, mutate, text } from "#lib/server/forms.ts"
import {
  changeMachines,
  loadMachines,
  loadPolicyFacts
} from "#lib/server/machines.ts"
import {
  requireHeadscale,
  requirePlane,
  requireTailscale
} from "#lib/server/planes.ts"
import { parseAuthId } from "#lib/tailnet/authId.ts"
import { withRoutes } from "#lib/tailnet/routes.ts"

export async function load({ params }) {
  const [{ machines, users }, policy] = await Promise.all([
    loadMachines(params.plane),
    loadPolicyFacts(params.plane)
  ])
  // only Headscale lets an administrator say whose machine it is
  const owners = params.plane === "headscale" ? (users ?? []) : []

  return {
    machines,
    tags: policy.tags,
    owners: owners.map(({ id, name }) => ({ id, name })),
    join: await joinTarget(params.plane)
  }
}

function pendingLogin(form: FormData): string {
  const login = parseAuthId(text(form, "login"))
  if (!login) {
    throw new FormError(
      "That has no login id in it. Paste the URL that tailscale printed."
    )
  }

  return login.id
}

export const actions = {
  createKey: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() => createAuthKey(params.plane, form))
  },

  register: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const { auth, users } = requireHeadscale(params.plane)
      const login = pendingLogin(form)
      const user = text(form, "user")
      // the list shows an email for users whose identity provider gave no
      // username, but a login can only be assigned by username
      if (!(await users.byName(user))) {
        throw new FormError(
          `Headscale has no username for ${user}, so it cannot assign them a login. Create an auth key for them instead.`
        )
      }

      const node = await auth.register(login, user)

      return {
        message: `${node.name} joined and belongs to ${node.owner?.name ?? "its tags"}`,
        joined: { id: node.id, name: node.name }
      }
    })
  },

  approve: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requireHeadscale(params.plane).auth.approve(pendingLogin(form))

      return { message: "Approved" }
    })
  },

  reject: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requireHeadscale(params.plane).auth.reject(pendingLogin(form))

      return { message: "Turned down" }
    })
  },

  approveRoutes: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() =>
      changeMachines(params.plane, form, "got routes approved", node =>
        requirePlane(params.plane).nodes.setRoutes(
          node.id,
          withRoutes(node.enabledRoutes, node.advertisedRoutes, true)
        )
      )
    )
  },

  authorize: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() =>
      changeMachines(params.plane, form, "approved", node =>
        requireTailscale(params.plane).nodes.setAuthorized(node.id, true)
      )
    )
  },

  tag: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const tags = list(form, "tags")
      if (!tags.length) throw new FormError("Pick at least one tag")

      const removing = form.get("mode") === "remove"

      return changeMachines(params.plane, form, "retagged", node => {
        const next = removing
          ? node.tags.filter(tag => !tags.includes(tag))
          : [...new Set([...node.tags, ...tags])]

        if (params.plane === "headscale" && !next.length) {
          throw new FormError("Headscale does not let it lose its last tag")
        }

        return requirePlane(params.plane).nodes.setTags(node.id, next)
      })
    })
  },

  expire: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() =>
      changeMachines(params.plane, form, "expired", node =>
        requirePlane(params.plane).nodes.expire(node.id)
      )
    )
  },

  delete: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(() =>
      changeMachines(params.plane, form, "deleted", node =>
        requirePlane(params.plane).nodes.delete(node.id)
      )
    )
  }
}
