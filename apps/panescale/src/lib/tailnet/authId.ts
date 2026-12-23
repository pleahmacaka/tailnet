export interface PendingLogin {
  id: string
  /**
   * What is waiting: a machine that wants to join or an SSH session under a
   * `check` rule. `null` when only the id was pasted, which does not say.
   */
  kind: "machine" | "ssh" | null
}

// Headscale 0.28 prints the id without its prefix
const IN_URL =
  /\/(register|auth)\/(?:confirm\/)?((?:hskey-authreq-)?[\w-]{24})(?![\w-])/
const ALONE = /(hskey-authreq-[\w-]{24})(?![\w-])|^([\w-]{24})$/

/**
 * Finds the login id in whatever was pasted: the URL `tailscale up` prints, the
 * lines around it, or the id alone.
 */
export function parseAuthId(pasted: string): PendingLogin | null {
  const [, path, idInUrl] = IN_URL.exec(pasted) ?? []
  if (idInUrl) {
    return { id: idInUrl, kind: path === "auth" ? "ssh" : "machine" }
  }

  const [, id, bareId] = ALONE.exec(pasted.trim()) ?? []
  const found = id ?? bareId

  return found ? { id: found, kind: null } : null
}
