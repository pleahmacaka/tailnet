import { list, mutate, text } from "#lib/server/forms.ts"
import { requirePlane } from "#lib/server/planes.ts"
import { toMachineViews } from "#lib/tailnet/machines.ts"

export async function load({ params }) {
  return {
    machines: toMachineViews(await requirePlane(params.plane).nodes.fetch())
  }
}

export const actions = {
  rename: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const name = text(form, "name")
      await requirePlane(params.plane).nodes.rename(text(form, "id"), name)

      return { message: `Renamed to ${name}` }
    })
  },

  setTags: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).nodes.setTags(
        text(form, "id"),
        list(form, "tags")
      )

      return { message: "Tags saved" }
    })
  },

  setRoutes: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).nodes.setRoutes(
        text(form, "id"),
        list(form, "routes")
      )

      return { message: "Routes saved" }
    })
  },

  expire: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).nodes.expire(text(form, "id"))

      return { message: "Key expired" }
    })
  },

  delete: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).nodes.delete(text(form, "id"))

      return { message: "Machine deleted" }
    })
  }
}
