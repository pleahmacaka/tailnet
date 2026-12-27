import { error, redirect } from "@sveltejs/kit"
import { sso } from "#lib/server/auth/access.ts"
import { setAttempt } from "#lib/server/auth/cookies.ts"
import { describeFailure } from "#lib/server/auth/oidc.ts"
import { safeNext } from "#lib/server/auth/requests.ts"

/** Sends the browser to the identity provider. */
export async function load(event) {
  if (!sso) error(404, "Single sign-on is not set up")

  const { searchParams } = event.url
  const next = safeNext(searchParams.get("next"))
  const started = await sso
    .start(next, { askAgain: searchParams.has("again") })
    .catch(cause => {
      console.error(`Single sign-on could not start. ${describeFailure(cause)}`)
      error(502, "The sign-in service did not answer")
    })

  await setAttempt(event, started.attempt)
  redirect(303, started.url, { external: [started.url.origin] })
}
