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
import { requireHeadscale, requireTailscale } from "#lib/server/planes.ts"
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

export async function load({ params }) {
  return params.plane === "tailscale"
    ? {
        kind: "tailscale" as const,
        ...(await tailscaleSettings(requireTailscale(params.plane)))
      }
    : {
        kind: "headscale" as const,
        ...(await headscaleSettings(requireHeadscale(params.plane)))
      }
}

export const actions = {
  ...configActions,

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
