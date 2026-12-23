import { createHash, timingSafeEqual } from "node:crypto"
import type { PasswordAccess, Role } from "./config.ts"

/**
 * Which role a password opens. Both passwords are always compared, so the time
 * it takes does not tell which one was close.
 */
export async function checkPassword(
  given: string,
  { admin, viewer }: PasswordAccess
): Promise<Role | null> {
  const isViewer = isSame(given, viewer)
  const isAdmin =
    admin && "hash" in admin
      ? await Bun.password.verify(given, admin.hash)
      : isSame(given, admin?.plain)

  if (isAdmin) return "admin"

  return isViewer ? "viewer" : null
}

/** Hashing first gives both sides one length, which the comparison needs. */
function isSame(given: string, expected: string | undefined): boolean {
  const match = timingSafeEqual(digest(given), digest(expected ?? ""))

  return match && expected !== undefined
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}
