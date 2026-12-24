import type { Http } from "@tailnet/core"
import type {
  DnsConfiguration,
  DnsPreferences,
  DnsResolver,
  SplitDns
} from "../types"

/** The API reports a domain without nameservers as `null`. */
type NullableSplitDns = Record<string, string[] | null>

function withoutEmpty(domains: NullableSplitDns): SplitDns {
  const entries = Object.entries(domains).flatMap(([domain, nameservers]) =>
    nameservers?.length ? [[domain, nameservers] as const] : []
  )

  return Object.fromEntries(entries)
}

/** The spec marks every field as optional. */
interface RawConfiguration {
  nameservers?: DnsResolver[] | null
  splitDNS?: Record<string, DnsResolver[] | null> | null
  searchPaths?: string[] | null
  preferences?: { magicDNS?: boolean; overrideLocalDNS?: boolean }
}

function toConfiguration(raw: RawConfiguration): DnsConfiguration {
  return {
    nameservers: raw.nameservers ?? [],
    splitDNS: Object.fromEntries(
      Object.entries(raw.splitDNS ?? {}).map(([domain, resolvers]) => [
        domain,
        resolvers ?? []
      ])
    ),
    searchPaths: raw.searchPaths ?? [],
    preferences: {
      magicDNS: raw.preferences?.magicDNS ?? false,
      overrideLocalDNS: raw.preferences?.overrideLocalDNS ?? false
    }
  }
}

/**
 * Tailnet-wide DNS settings.
 *
 * Tailscale only. Headscale keeps the same settings in its config file, with
 * no API in front of them.
 */
export class TailscaleDnsOps {
  constructor(
    private readonly http: Http,
    private readonly tailnet: string
  ) {}

  private path(suffix: string): string {
    return `/tailnet/${encodeURIComponent(this.tailnet)}/dns/${suffix}`
  }

  /** The resolvers handed to every device on the tailnet. */
  async nameservers(): Promise<string[]> {
    const { dns } = await this.http.json<{ dns: string[] }>(
      this.path("nameservers")
    )

    return dns
  }

  /**
   * Replaces the tailnet's resolvers.
   *
   * @remarks
   * Risk: **write**. Every device on the tailnet starts resolving through
   * these, so a wrong entry breaks name resolution everywhere at once. An empty
   * list also turns MagicDNS off, and adding resolvers back does not turn it on.
   */
  async setNameservers(nameservers: string[]): Promise<string[]> {
    const { dns } = await this.http.json<{ dns: string[] }>(
      this.path("nameservers"),
      { method: "POST", body: { dns: nameservers } }
    )

    return dns
  }

  /** Whether MagicDNS is on. */
  preferences(): Promise<DnsPreferences> {
    return this.http.json<DnsPreferences>(this.path("preferences"))
  }

  /**
   * Turns MagicDNS on or off.
   *
   * The server refuses to turn it on while the tailnet has no nameservers.
   *
   * @remarks
   * Risk: **write**. Turning it off stops every machine name on the tailnet
   * from resolving.
   */
  setPreferences(preferences: DnsPreferences): Promise<DnsPreferences> {
    return this.http.json<DnsPreferences>(this.path("preferences"), {
      method: "POST",
      body: preferences
    })
  }

  /** Suffixes tried when a bare hostname is looked up. */
  async searchPaths(): Promise<string[]> {
    const { searchPaths } = await this.http.json<{ searchPaths: string[] }>(
      this.path("searchpaths")
    )

    return searchPaths
  }

  /**
   * Replaces the tailnet's search domains.
   *
   * @remarks
   * Risk: **write**. Applies to every device on the tailnet.
   */
  async setSearchPaths(searchPaths: string[]): Promise<string[]> {
    const response = await this.http.json<{ searchPaths: string[] }>(
      this.path("searchpaths"),
      { method: "POST", body: { searchPaths } }
    )

    return response.searchPaths
  }

  /** Which domains have resolvers of their own. */
  async splitDns(): Promise<SplitDns> {
    return withoutEmpty(
      await this.http.json<NullableSplitDns>(this.path("split-dns"))
    )
  }

  /**
   * Replaces the whole split DNS map. A domain that is not in it goes back to
   * the tailnet's own nameservers, so an empty map clears everything.
   *
   * @remarks
   * Risk: **write**. Every device on the tailnet resolves these domains through
   * the nameservers given here, and stops resolving them if those are wrong.
   */
  async setSplitDns(domains: SplitDns): Promise<SplitDns> {
    return withoutEmpty(
      await this.http.json<NullableSplitDns>(this.path("split-dns"), {
        method: "PUT",
        body: domains
      })
    )
  }

  /**
   * Changes only the domains given. `null` clears one.
   *
   * @remarks
   * Risk: **write**. See {@link TailscaleDnsOps.setSplitDns}.
   */
  async updateSplitDns(
    domains: Record<string, string[] | null>
  ): Promise<SplitDns> {
    return withoutEmpty(
      await this.http.json<NullableSplitDns>(this.path("split-dns"), {
        method: "PATCH",
        body: domains
      })
    )
  }

  /** Every DNS setting at once, including the ones with no call of their own. */
  async configuration(): Promise<DnsConfiguration> {
    return toConfiguration(
      await this.http.json<RawConfiguration>(this.path("configuration"))
    )
  }

  /**
   * Replaces every DNS setting at once.
   *
   * @remarks
   * Risk: **write**. Whatever is left out goes back to its default, so pass a
   * changed copy of {@link TailscaleDnsOps.configuration}. A wrong nameserver
   * breaks name resolution on every device at once.
   */
  async setConfiguration(
    configuration: DnsConfiguration
  ): Promise<DnsConfiguration> {
    return toConfiguration(
      await this.http.json<RawConfiguration>(this.path("configuration"), {
        method: "POST",
        body: configuration
      })
    )
  }
}
