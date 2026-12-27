import { error, redirect } from "@sveltejs/kit"
import { access, sessions, sso } from "#lib/server/auth/access.ts"
import { audit } from "#lib/server/auth/audit.ts"
import { setSession, takeAttempt } from "#lib/server/auth/cookies.ts"
import { describeFailure, SignInCancelled } from "#lib/server/auth/oidc.ts"
import { roleOf } from "#lib/server/auth/people.ts"
import { clientAddress } from "#lib/server/auth/requests.ts"

/** Where the identity provider sends the browser back to. */
export async function load(event) {
  if (!sso || !access.oidc) error(404, "Single sign-on is not set up")

  const attempt = await takeAttempt(event)
  if (!attempt) {
    error(400, "This sign-in took too long or began in another browser")
  }

  const entry = { action: "sign-in", address: clientAddress(event) }
  const person = await sso.finish(event.url.search, attempt).catch(cause => {
    audit({ ...entry, user: "unknown", outcome: "failed" })
    if (cause instanceof SignInCancelled) error(400, "Sign-in was cancelled")

    console.error(`Single sign-on failed. ${describeFailure(cause)}`)
    error(502, "The answer from the sign-in service could not be verified")
  })

  const role = roleOf(person, access.oidc)
  const user = person.email ?? person.subject
  if (!role) {
    audit({ ...entry, user, outcome: "refused" })
    error(403, `${person.email ?? person.name} has no access to PaneScale`)
  }

  audit({ ...entry, user, role, outcome: "ok" })
  setSession(event, await sessions.forPerson(person))
  redirect(303, attempt.next)
}
