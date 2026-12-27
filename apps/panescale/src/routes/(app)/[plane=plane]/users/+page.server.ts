import type { TailscaleUserOps, TailscaleUserRole } from "@tailnet/tailscale"
import { FormError } from "#lib/server/errors.ts"
import { mutate, optionalText, text } from "#lib/server/forms.ts"
import {
  requireHeadscale,
  requirePlane,
  requireTailscale
} from "#lib/server/planes.ts"
import { ASSIGNABLE_ROLES, toUserViews } from "#lib/tailnet/users.ts"
import type { RequestEvent } from "./$types"

export async function load({ params }) {
  const plane = requirePlane(params.plane)
  const [users, nodes] = await Promise.all([
    plane.users.fetch(),
    plane.nodes.fetch()
  ])

  return { users: toUserViews(users, nodes, params.plane) }
}

/** An action on a Tailscale user that needs nothing but their id. */
function onTailscaleUser(
  method: "approve" | "suspend" | "restore",
  message: string
) {
  return async ({ request, params }: RequestEvent) => {
    const form = await request.formData()

    return mutate(async () => {
      const users: TailscaleUserOps = requireTailscale(params.plane).users
      await users[method](text(form, "id"))

      return { message }
    })
  }
}

export const actions = {
  create: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const user = await requireHeadscale(params.plane).users.create({
        name: text(form, "name"),
        displayName: optionalText(form, "displayName"),
        email: optionalText(form, "email"),
        pictureUrl: optionalText(form, "pictureUrl")
      })

      return { message: `Created ${user.name}` }
    })
  },

  rename: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const user = await requireHeadscale(params.plane).users.rename(
        text(form, "id"),
        text(form, "name")
      )

      return { message: `Renamed to ${user.name}` }
    })
  },

  delete: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const id = text(form, "id")
      if (params.plane === "headscale") {
        await requireHeadscale(params.plane).users.delete(id)
      } else {
        await requireTailscale(params.plane).users.delete(id)
      }

      return { message: "User deleted" }
    })
  },

  setRole: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const role = text(form, "role")
      if (!ASSIGNABLE_ROLES.includes(role)) throw new FormError("Unknown role")

      await requireTailscale(params.plane).users.setRole(
        text(form, "id"),
        role as TailscaleUserRole
      )

      return { message: "Role changed" }
    })
  },

  approve: onTailscaleUser("approve", "User approved"),
  suspend: onTailscaleUser("suspend", "User suspended"),
  restore: onTailscaleUser("restore", "User restored")
}
