import { fail, redirect } from "@sveltejs/kit"
import { access, sessions, throttle } from "#lib/server/auth/access.ts"
import { audit } from "#lib/server/auth/audit.ts"
import { setSession } from "#lib/server/auth/cookies.ts"
import { checkPassword } from "#lib/server/auth/password.ts"
import { clientAddress, safeNext } from "#lib/server/auth/requests.ts"

export function load({ locals, url }) {
  const next = safeNext(url.searchParams.get("next"))
  if (locals.user) redirect(303, next)

  return {
    next,
    refusal: locals.refusal,
    hasPassword: Boolean(access.password),
    provider: access.oidc?.issuer.host
  }
}

export const actions = {
  async password(event) {
    if (!access.password) return fail(404, { reason: "There is no password" })

    const form = await event.request.formData()
    const address = clientAddress(event)
    const entry = { user: "password", action: "sign-in", address }

    const wait = throttle.attempt(address)
    if (wait) {
      audit({ ...entry, outcome: "refused" })
      event.setHeaders({ "retry-after": String(wait) })

      return fail(429, {
        reason: `Too many attempts. Try again in ${describe(wait)}.`
      })
    }

    const role = await checkPassword(
      String(form.get("password") ?? ""),
      access.password
    )
    if (!role) {
      audit({ ...entry, outcome: "failed" })

      return fail(401, { reason: "That password is not right." })
    }

    if (role === "admin") throttle.clear(address)
    else throttle.forgive(address)

    audit({ ...entry, user: role, role, outcome: "ok" })
    setSession(event, await sessions.forPassword(role))
    redirect(303, safeNext(event.url.searchParams.get("next")))
  }
}

function describe(seconds: number): string {
  const minutes = Math.ceil(seconds / 60)
  if (seconds > 90) return `${minutes} minutes`

  return seconds === 1 ? "1 second" : `${seconds} seconds`
}
