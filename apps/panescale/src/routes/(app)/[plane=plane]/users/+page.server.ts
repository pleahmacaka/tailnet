import { mutate, optionalText, text } from "#lib/server/forms.ts"
import { requireHeadscale, requirePlane } from "#lib/server/planes.ts"
import { toUserViews } from "#lib/tailnet/users.ts"

export async function load({ params }) {
  const plane = requirePlane(params.plane)
  const [users, nodes] = await Promise.all([
    plane.users.fetch(),
    plane.nodes.fetch()
  ])

  return {
    users: toUserViews(users, nodes),
    editable: plane.name === "headscale"
  }
}

export const actions = {
  create: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const user = await requireHeadscale(params.plane).users.create({
        name: text(form, "name"),
        displayName: optionalText(form, "displayName"),
        email: optionalText(form, "email")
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
      await requireHeadscale(params.plane).users.delete(text(form, "id"))

      return { message: "User deleted" }
    })
  }
}
