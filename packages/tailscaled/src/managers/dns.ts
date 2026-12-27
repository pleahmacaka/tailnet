import type { Transport } from "../transport"
import type { DNSOSConfig, DNSQueryResponse } from "../types"

/** Reads how this machine resolves names inside the tailnet. */
export class DnsManager {
  constructor(private readonly transport: Transport) {}

  /**
   * Resolves a name through the daemon's resolver.
   *
   * The answer comes undecoded. Turn it into a DNS message with
   * `Buffer.from(answer.bytes, "base64")`.
   */
  async query(name: string, type = "A"): Promise<DNSQueryResponse> {
    const answer = await this.transport.json<DNSQueryResponse>(
      `dns-query?${new URLSearchParams({ name, type })}`
    )

    return { ...answer, resolvers: answer.resolvers ?? [] }
  }

  /**
   * Returns the DNS configuration this machine would have without Tailscale.
   *
   * Not every platform can tell, and a daemon in userspace networking never
   * can. Those answer with a `LocalApiError`.
   */
  osConfig(): Promise<DNSOSConfig> {
    return this.transport.json<DNSOSConfig>("dns-osconfig")
  }
}
