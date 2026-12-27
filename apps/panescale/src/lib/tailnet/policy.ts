export interface PolicyFacts {
  /** Tags the policy gives an owner to. No other tag can be assigned. */
  tags: string[]
  /** Whether some routes are approved by the policy and not by a person. */
  autoApprovesRoutes: boolean
}

const EMPTY: PolicyFacts = { tags: [], autoApprovesRoutes: false }

/** Both control planes accept the field names in any letter case. */
function field(document: unknown, name: string): Record<string, unknown> {
  if (typeof document !== "object" || document === null) return {}

  const entry = Object.entries(document).find(
    ([key]) => key.toLowerCase() === name.toLowerCase()
  )
  const value = entry?.[1]

  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

/** Picks out what the machine screens need. An unreadable policy has nothing. */
export function readPolicyFacts(policy: string): PolicyFacts {
  try {
    // HuJSON is JSON with comments and trailing commas, which is what JSONC is
    const document = Bun.JSONC.parse(policy)
    const approvers = field(document, "autoApprovers")

    return {
      tags: Object.keys(field(document, "tagOwners")).sort(),
      autoApprovesRoutes:
        Object.keys(field(approvers, "routes")).length > 0 ||
        Object.keys(field(approvers, "exitNode")).length > 0
    }
  } catch {
    return EMPTY
  }
}
