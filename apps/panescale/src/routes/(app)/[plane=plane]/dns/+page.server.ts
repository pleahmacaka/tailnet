import type { DnsConfiguration, DnsResolver } from "@tailnet/tailscale"
import { FormError } from "#lib/server/errors.ts"
import { mutate } from "#lib/server/forms.ts"
import {
  configActions,
  draftField,
  jsonField
} from "#lib/server/headscale-config/actions.ts"
import { same } from "#lib/server/headscale-config/edit.ts"
import {
  loadConfig,
  loadRecords,
  saveRecordsFile
} from "#lib/server/headscale-config/index.ts"
import {
  type DnsSettings,
  parseDns,
  SECTIONS
} from "#lib/server/headscale-config/sections.ts"
import { requireTailscale } from "#lib/server/planes.ts"

const addresses = (resolvers: DnsResolver[]) =>
  resolvers.map(resolver => resolver.address)

function fromApi(configuration: DnsConfiguration): DnsSettings {
  const { nameservers, splitDNS, searchPaths, preferences } = configuration

  return {
    magicDns: preferences.magicDNS,
    baseDomain: null,
    overrideLocalDns: preferences.overrideLocalDNS,
    nameservers: addresses(nameservers),
    splitDns: Object.entries(splitDNS).map(([domain, resolvers]) => ({
      domain,
      nameservers: addresses(resolvers)
    })),
    searchDomains: searchPaths
  }
}

/** Keeps the exit node choice of resolvers that stay, which has no field here. */
function toApi(
  settings: DnsSettings,
  current: DnsConfiguration
): DnsConfiguration {
  const keep = (known: DnsResolver[], wanted: string[]): DnsResolver[] =>
    wanted.map(
      address =>
        known.find(resolver => resolver.address === address) ?? { address }
    )

  return {
    nameservers: keep(current.nameservers, settings.nameservers),
    splitDNS: Object.fromEntries(
      settings.splitDns.map(({ domain, nameservers }) => [
        domain,
        keep(current.splitDNS[domain] ?? [], nameservers)
      ])
    ),
    searchPaths: settings.searchDomains,
    preferences: {
      magicDNS: settings.magicDns,
      overrideLocalDNS: settings.overrideLocalDns
    }
  }
}

export async function load({ params }) {
  if (params.plane === "tailscale") {
    const { dns } = requireTailscale(params.plane)

    return {
      source: "api" as const,
      dns: fromApi(await dns.configuration())
    }
  }

  const config = await loadConfig()
  if (config.status !== "ready") {
    return { source: "missing" as const, config }
  }

  const { path, locked, restart, data } = config

  return {
    source: "config" as const,
    path,
    locked,
    restart,
    dns: SECTIONS.dns.read(data),
    records: await loadRecords(config)
  }
}

export const actions = {
  ...configActions,

  /** Tailscale takes all of its DNS settings in one call. */
  save: ({ request, params }) =>
    mutate(async () => {
      const { dns } = requireTailscale(params.plane)
      const form = await request.formData()
      const wanted = parseDns({ ...draftField(form), baseDomain: null })
      if (wanted.magicDns && !wanted.nameservers.length) {
        throw new FormError("MagicDNS needs at least one global nameserver")
      }

      const current = await dns.configuration()
      if (!same(jsonField(form, "base"), fromApi(current))) {
        throw new FormError(
          "The DNS settings were changed since you opened this page. Discard your edits to see the current ones."
        )
      }
      await dns.setConfiguration(toApi(wanted, current))

      return {
        message: "DNS settings saved. Machines pick them up right away."
      }
    }),

  records: ({ request }) =>
    mutate(async () => {
      const form = await request.formData()

      return {
        message: await saveRecordsFile(
          jsonField(form, "base"),
          draftField(form)
        )
      }
    })
}
