import type { ControlPlaneKind } from "@tailnet/core"
import type { Headscale } from "@tailnet/headscale"
import type { Tailscale } from "@tailnet/tailscale"
import { FormError } from "#lib/server/errors.ts"
import { mutate } from "#lib/server/forms.ts"
import {
  configActions,
  draftField,
  jsonField
} from "#lib/server/headscale-config/actions.ts"
import { configFacts, ignoredKeys } from "#lib/server/headscale-config/facts.ts"
import { loadConfig } from "#lib/server/headscale-config/index.ts"
import { SECTIONS } from "#lib/server/headscale-config/sections.ts"
import {
  requireHeadscale,
  requireTailscale,
  serverPlanes
} from "#lib/server/planes.ts"
import {
  forget,
  hasHistory,
  isRecorded,
  setRecorded
} from "#lib/server/uptime/history.ts"
import { check } from "#lib/server/uptime/recorder.ts"
import {
  settingsPatch,
  type TailnetForm,
  toTailnetForm
} from "#lib/settings/tailnet.ts"

async function headscaleSettings(headscale: Headscale) {
  // one of these failing says something about it, not about the page
  const [config, version, database, policy] = await Promise.all([
    loadConfig(),
    headscale.version().catch(() => null),
    headscale.databaseHealthy().catch(() => null),
    headscale.policy.fetch().catch(() => null)
  ])
  const server = { version, database, policyMode: policy?.mode ?? null }
  if (config.status !== "ready") return { server, config }

  const { data, ...file } = config

  return {
    server,
    config: {
      ...file,
      facts: configFacts(data),
      ignored: ignoredKeys(data),
      machines: SECTIONS.machines.read(data),
      signin: SECTIONS.signin.read(data),
      relays: SECTIONS.relays.read(data),
      logs: SECTIONS.logs.read(data)
    }
  }
}

async function tailscaleSettings(tailscale: Tailscale) {
  const settings = await tailscale.settings.fetch()

  return {
    settings: toTailnetForm(settings),
    policyElsewhere: settings.aclsExternallyManagedOn ?? null
  }
}

/** What the uptime history lacks, as it also asks when nobody is signed in. */
function missingKey(kind: ControlPlaneKind): string | null {
  return serverPlanes.has(kind) ? null : `${kind.toUpperCase()}_API_KEY`
}

export async function load({ params }) {
  const uptime = {
    on: isRecorded(params.plane),
    hasHistory: hasHistory(params.plane),
    missingKey: missingKey(params.plane)
  }

  return params.plane === "tailscale"
    ? {
        uptime,
        kind: "tailscale" as const,
        ...(await tailscaleSettings(requireTailscale(params.plane)))
      }
    : {
        uptime,
        kind: "headscale" as const,
        ...(await headscaleSettings(requireHeadscale(params.plane)))
      }
}

export const actions = {
  ...configActions,

  setUptime: ({ request, params }) =>
    mutate(async () => {
      const on = (await request.formData()).get("on") === "true"
      const missing = on && missingKey(params.plane)
      if (missing) throw new FormError(`This needs ${missing} on the server`)

      setRecorded(params.plane, on)
      await check(params.plane)

      return { message: on ? "Uptime history is on" : "Uptime history is off" }
    }),

  forgetUptime: ({ params }) =>
    mutate(async () => {
      forget(params.plane)

      return { message: "Uptime history deleted" }
    }),

  backfill: ({ params }) =>
    mutate(async () => {
      const changes = await requireHeadscale(
        params.plane
      ).nodes.backfillAddresses()

      return {
        message: changes.length
          ? "Addresses updated"
          : "Every machine already has the addresses it should have",
        changes
      }
    }),

  save: ({ request, params }) =>
    mutate(async () => {
      const { settings } = requireTailscale(params.plane)
      const form = await request.formData()
      const change = settingsPatch(
        jsonField(form, "base") as Partial<TailnetForm>,
        draftField(form)
      )
      if ("problem" in change) throw new FormError(change.problem)
      await settings.update(change.patch)

      return { message: "Tailnet settings saved" }
    })
}
