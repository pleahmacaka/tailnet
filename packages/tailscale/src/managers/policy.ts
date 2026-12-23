import {
  type Http,
  InvalidRequestError,
  type PolicyCheck,
  type PolicyDocument,
  type PolicyOps
} from "@tailnet/core"

interface Validation {
  message?: string
  data?: { user?: string; errors?: string[]; warnings?: string[] }[]
}

/** An empty body means the policy passed; warnings alone do not fail it. */
function toCheck(result: Validation): PolicyCheck {
  const errors = (result.data ?? []).flatMap(entry =>
    (entry.errors ?? []).map(error =>
      entry.user ? `${entry.user}: ${error}` : error
    )
  )
  const warned = (result.data ?? []).some(entry => entry.warnings?.length)

  if (!result.message || (warned && !errors.length)) return { valid: true }

  return { valid: false, message: [result.message, ...errors].join("\n") }
}

/**
 * The tailnet policy file.
 *
 * Tailscale returns an `ETag` with the document and accepts it back as
 * `If-Match`, so a concurrent edit is rejected instead of silently
 * overwritten. That token travels as {@link PolicyDocument.version}.
 */
export class TailscalePolicyOps implements PolicyOps {
  constructor(
    private readonly http: Http,
    private readonly tailnet: string
  ) {}

  private get path(): string {
    return `/tailnet/${encodeURIComponent(this.tailnet)}/acl`
  }

  async fetch(): Promise<PolicyDocument> {
    const response = await this.http.request<string>(this.path, {
      accept: "application/hujson",
      asText: true
    })

    return {
      policy: response.data,
      updatedAt: null,
      version: response.headers.get("etag")
    }
  }

  async check(policy: string): Promise<PolicyCheck> {
    try {
      return toCheck(
        await this.http.json<Validation>(`${this.path}/validate`, {
          method: "POST",
          body: policy,
          headers: { "Content-Type": "application/hujson" }
        })
      )
    } catch (error) {
      if (error instanceof InvalidRequestError) {
        return { valid: false, message: error.message }
      }

      throw error
    }
  }

  async set(policy: string, version?: string): Promise<PolicyDocument> {
    const response = await this.http.request<string>(this.path, {
      method: "POST",
      body: policy,
      accept: "application/hujson",
      headers: {
        "Content-Type": "application/hujson",
        ...(version ? { "If-Match": version } : {})
      },
      asText: true
    })

    return {
      policy: response.data,
      updatedAt: null,
      version: response.headers.get("etag")
    }
  }
}
