import type { Tailnet } from "@tailnet/core"
import { Headscale } from "@tailnet/headscale"

export type PolicyState =
  | {
      kind: "stored"
      policy: string
      updatedAt: string | null
      version: string | null
    }
  /** Database mode with nothing in it yet, so everything is allowed. */
  | { kind: "none" }
  /** Headscale reads it from a file and refuses to change that. */
  | { kind: "file"; policy: string }
  /** File mode without a file or with an empty one, so everything is allowed. */
  | { kind: "no-file" }

/** Editors and forms use plain newlines, so every comparison does as well. */
export const plainNewlines = (text: string) => text.replaceAll("\r\n", "\n")

/**
 * Reads the policy and what can be done with it. A failure is passed on, so it
 * never looks like an empty policy that is waiting to be written.
 */
export async function readPolicyState(plane: Tailnet): Promise<PolicyState> {
  if (plane instanceof Headscale) {
    const { mode, updatedAt, ...document } = await plane.policy.fetch()
    const policy = plainNewlines(document.policy)

    if (mode === "file") {
      return policy.trim() ? { kind: "file", policy } : { kind: "no-file" }
    }

    return updatedAt
      ? { kind: "stored", policy, updatedAt, version: null }
      : { kind: "none" }
  }

  const { policy, updatedAt, version } = await plane.policy.fetch()

  return { kind: "stored", policy: plainNewlines(policy), updatedAt, version }
}
