import {
  ApiError,
  InvalidRequestError,
  type PolicyCheck,
  type PolicyOps,
  UnsupportedError
} from "@tailnet/core"
import type { HeadscaleHttp } from "../http"
import type { HeadscalePolicyDocument } from "../types"

interface RawPolicy {
  policy: string
  updatedAt: string | null
}

/**
 * How the server says that nobody has written a policy yet, in database mode and
 * in file mode without a path. It is a plain 500, with nothing else to go by.
 */
const NO_POLICY = [
  { mode: "database", text: "acl policy not found" },
  { mode: "file", text: 'reading policy from path ""' }
] as const

const FILE_MODE = "update is disabled for modes other than 'database'"

/** Only a stored policy has a date, which is what tells the modes apart. */
function toDocument(raw: RawPolicy): HeadscalePolicyDocument {
  return {
    policy: raw.policy,
    updatedAt: raw.updatedAt,
    version: null,
    mode: raw.updatedAt ? "database" : "file"
  }
}

/**
 * Writing needs `policy.mode: database` in the Headscale config. In file mode
 * the server still returns the policy but refuses to change it.
 */
export class HeadscalePolicyOps implements PolicyOps {
  constructor(private readonly http: HeadscaleHttp) {}

  /**
   * Returns the current access control policy. It is empty on a server that has
   * none, which lets every node reach every other.
   */
  async fetch(): Promise<HeadscalePolicyDocument> {
    try {
      return toDocument(await this.http.json<RawPolicy>("/policy"))
    } catch (error) {
      const none =
        error instanceof ApiError &&
        NO_POLICY.find(({ text }) => error.message.includes(text))
      if (none) {
        return { policy: "", updatedAt: null, version: null, mode: none.mode }
      }

      throw error
    }
  }

  /**
   * Asks the server whether it would accept a policy, without storing it. Works
   * in file mode too, and needs Headscale 0.29.
   *
   * Runs the policy's own `tests` and `sshTests` against the current users and
   * nodes.
   */
  async check(policy: string): Promise<PolicyCheck> {
    await this.http.require(29, "Checking a policy")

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

  /**
   * Replaces the entire access control policy.
   *
   * There is no concurrency token, so the last write wins. In file mode it fails
   * with `UnsupportedError`.
   *
   * @remarks
   * Risk: **breaking**. This is the whole tailnet's firewall in one call. The
   * server rejects a malformed document or one whose tests fail, not a valid but
   * wrong one, and there is no automatic rollback.
   */
  async set(policy: string): Promise<HeadscalePolicyDocument> {
    try {
      return toDocument(
        await this.http.json<RawPolicy>("/policy", {
          method: "PUT",
          body: { policy }
        })
      )
    } catch (error) {
      if (error instanceof ApiError && error.message.includes(FILE_MODE)) {
        throw new UnsupportedError(
          "Headscale reads its policy from a file. Change that file, or set policy.mode to database in its config"
        )
      }

      throw error
    }
  }
}
