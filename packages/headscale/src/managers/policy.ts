import {
  type Http,
  InvalidRequestError,
  type PolicyCheck,
  type PolicyDocument,
  type PolicyOps
} from "@tailnet/core"

interface RawPolicy {
  policy: string
  updatedAt: string | null
}

function toDocument(raw: RawPolicy): PolicyDocument {
  return { policy: raw.policy, updatedAt: raw.updatedAt, version: null }
}

/**
 * Writing needs `policy.mode: database` in the Headscale config. In file mode
 * the server still returns the policy but refuses to change it.
 */
export class HeadscalePolicyOps implements PolicyOps {
  constructor(private readonly http: Http) {}

  async fetch(): Promise<PolicyDocument> {
    return toDocument(await this.http.json<RawPolicy>("/policy"))
  }

  async check(policy: string): Promise<PolicyCheck> {
    try {
      await this.http.json("/policy/check", {
        method: "POST",
        body: { policy }
      })

      return { valid: true }
    } catch (error) {
      if (error instanceof InvalidRequestError) {
        return { valid: false, message: error.message }
      }

      throw error
    }
  }

  async set(policy: string): Promise<PolicyDocument> {
    return toDocument(
      await this.http.json<RawPolicy>("/policy", {
        method: "PUT",
        body: { policy }
      })
    )
  }
}
