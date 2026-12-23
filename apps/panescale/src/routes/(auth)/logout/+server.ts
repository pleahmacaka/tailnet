import { redirect } from "@sveltejs/kit"
import { audit } from "#lib/server/auth/audit.ts"
import { clearSession } from "#lib/server/auth/cookies.ts"

export function POST(event) {
  const { user } = event.locals
  if (user) audit({ user: user.id, action: "sign-out", outcome: "ok" })

  clearSession(event)
  redirect(303, "/login")
}
