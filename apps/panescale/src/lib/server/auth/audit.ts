interface AuditEntry {
  user: string
  role?: SessionUser["role"]
  /** Such as `machines?/expire`. Never the values that were sent with it. */
  action: string
  plane?: string
  outcome: "ok" | "failed" | "refused"
  status?: number
  address?: string
}

/** Writes one JSON line per change and per sign-in to stdout. */
export function audit(entry: AuditEntry) {
  console.log(
    JSON.stringify({ time: new Date().toISOString(), audit: true, ...entry })
  )
}
