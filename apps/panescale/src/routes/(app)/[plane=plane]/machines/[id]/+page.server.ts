import { error } from "@sveltejs/kit"
import type { ControlPlaneKind, TailnetNode } from "@tailnet/core"
import { FormError } from "#lib/server/errors.ts"
import { list, mutate, text } from "#lib/server/forms.ts"
import { hostDetails } from "#lib/server/hostinfo.ts"
import { loadMachines, loadPolicyFacts } from "#lib/server/machines.ts"
import {
  requireHeadscale,
  requirePlane,
  requireTailscale
} from "#lib/server/planes.ts"
import { historyOf } from "#lib/server/uptime/history.ts"
import { toMachineDetails } from "#lib/tailnet/machines.ts"
import { withRoutes } from "#lib/tailnet/routes.ts"
import { readRange, windowOf } from "#lib/uptime.ts"

/** Without device approval on the tailnet, withdrawing it does nothing. */
async function usesDeviceApproval(kind: ControlPlaneKind): Promise<boolean> {
  if (kind !== "tailscale") return false

  const settings = await requireTailscale(kind)
    .settings.fetch()
    // the token may not be allowed to read settings, so leave the choice open
    .catch(() => null)

  return settings?.devicesApprovalOn ?? true
}

/** When it was online, if its history is switched on. */
function loadUptime(kind: ControlPlaneKind, node: TailnetNode, url: URL) {
  const history = historyOf(kind)
  if (!history) return null

  const now = Date.now()
  history.observe(kind, [node], now)
  const range = readRange(url.searchParams.get("range"))
  const window = windowOf(range, now)

  return {
    range,
    window,
    spans: history.spans(kind, window.from).get(node.id) ?? []
  }
}

export async function load({ params, url }) {
  const [{ nodes, hosts, machines }, policy, deviceApproval] =
    await Promise.all([
      loadMachines(params.plane),
      loadPolicyFacts(params.plane),
      usesDeviceApproval(params.plane)
    ])

  // the list is the only place Headscale says which routes a machine serves
  const node = nodes.find(({ id }) => id === params.id)
  const machine = machines.find(({ id }) => id === params.id)
  if (!node || !machine) {
    error(404, "There is no such machine", { kind: "missing" })
  }

  const host = hosts.get(node.nodeKey) ?? null

  return {
    machine,
    details: toMachineDetails(node, params.plane),
    host,
    system: host && (await hostDetails(host.address)),
    policy,
    deviceApproval,
    uptime: loadUptime(params.plane, node, url)
  }
}

export const actions = {
  rename: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const name = text(form, "name")
      await requirePlane(params.plane).nodes.rename(params.id, name)

      return { message: `Renamed to ${name}` }
    })
  },

  setTags: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      await requirePlane(params.plane).nodes.setTags(
        params.id,
        list(form, "tags")
      )

      return { message: "Tags saved" }
    })
  },

  setRoutes: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const { nodes } = requirePlane(params.plane)
      const approve = form.get("approve") === "true"
      const routes = list(form, "route")
      if (!routes.length) throw new FormError("No route was given")

      const { enabledRoutes } = await nodes.fetch(params.id)
      await nodes.setRoutes(
        params.id,
        withRoutes(enabledRoutes, routes, approve)
      )

      return { message: approve ? "Approved" : "No longer approved" }
    })
  },

  setKeyExpiry: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const enabled = form.get("enabled") === "true"
      await requirePlane(params.plane).nodes.setKeyExpiry(params.id, enabled)

      return {
        message: enabled ? "The key expires again" : "The key never expires"
      }
    })
  },

  expireAt: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const when = new Date(text(form, "when"))
      if (Number.isNaN(when.getTime())) throw new FormError("Pick a date")
      if (when.getTime() <= Date.now()) {
        throw new FormError("Pick a date in the future, or expire the key now")
      }

      await requireHeadscale(params.plane).nodes.expireAt(params.id, when)

      return { message: "The key has a new expiry date" }
    })
  },

  setAuthorized: async ({ request, params }) => {
    const form = await request.formData()

    return mutate(async () => {
      const authorized = form.get("authorized") === "true"
      await requireTailscale(params.plane).nodes.setAuthorized(
        params.id,
        authorized
      )

      return { message: authorized ? "Device approved" : "Approval withdrawn" }
    })
  },

  expire: async ({ params }) =>
    mutate(async () => {
      await requirePlane(params.plane).nodes.expire(params.id)

      return { message: "Key expired" }
    })
}
