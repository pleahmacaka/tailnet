export interface PendingLogin {
  id: string
  /**
   * What is waiting: a machine that wants to join or an SSH session under a
   * `check` rule. `null` when only the id was pasted, which does not say.
   */
  kind: "machine" | "ssh" | null
}

const AUTH_ID =
  /(?:\/(register|auth)\/(?:confirm\/)?)?(hskey-authreq-[\w-]{24})(?![\w-])/

/**
 * Finds the login id in whatever was pasted: the URL `tailscale up` prints, the
 * lines around it, or the id alone.
 */
export function parseAuthId(pasted: string): PendingLogin | null {
  const [, path, id] = AUTH_ID.exec(pasted) ?? []
  if (!id) return null

  if (path === "register") return { id, kind: "machine" }
  if (path === "auth") return { id, kind: "ssh" }

  return { id, kind: null }
}
