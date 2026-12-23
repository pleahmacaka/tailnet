import { fail } from "@sveltejs/kit"
import { type ControlPlaneKind, TailnetError } from "@tailnet/core"
import { Tailscale } from "@tailnet/tailscale"
import { list } from "#lib/server/forms.ts"
import {
  readDnsSettings,
  writeDnsSettings
} from "#lib/server/headscaleConfig.ts"
import { requirePlane } from "#lib/server/planes.ts"

function tailscaleDns(kind: ControlPlaneKind) {
  const control = requirePlane(kind)

  return control instanceof Tailscale ? control.dns : null
}

export async function load({ params }) {
  const dns = tailscaleDns(params.plane)

  if (dns) {
    const [nameservers, preferences, searchDomains] = await Promise.all([
      dns.nameservers(),
      dns.preferences(),
      dns.searchPaths()
    ])

    return {
      source: "api" as const,
      dns: {
        baseDomain: "",
        magicDns: preferences.magicDNS,
        override: false,
        globalNameservers: nameservers,
        searchDomains,
        path: null,
        writable: true
      },
      reason: ""
    }
  }

  try {
    return {
      source: "config" as const,
      dns: await readDnsSettings(),
      reason: ""
    }
  } catch (error) {
    return {
      source: "config" as const,
      dns: null,
      reason: error instanceof Error ? error.message : String(error)
    }
  }
}

export const actions = {
  save: async ({ request, params }) => {
    const form = await request.formData()
    const nameservers = list(form, "nameservers")
    const searchDomains = list(form, "searchDomains")
    const magicDns = form.has("magicDns")

    try {
      const dns = tailscaleDns(params.plane)

      if (dns) {
        await dns.setNameservers(nameservers)
        await dns.setPreferences({ magicDNS: magicDns })
        await dns.setSearchPaths(searchDomains)

        return { success: true, restartNeeded: false }
      }

      await writeDnsSettings({
        baseDomain: String(form.get("baseDomain") ?? "").trim(),
        magicDns,
        override: form.has("override"),
        globalNameservers: nameservers,
        searchDomains
      })

      return { success: true, restartNeeded: true }
    } catch (error) {
      const reason =
        error instanceof TailnetError || error instanceof Error
          ? error.message
          : "Could not save DNS settings"

      return fail(500, { reason })
    }
  }
}
