import { fail, redirect } from "@sveltejs/kit"
import type { ControlPlaneKind } from "@tailnet/core"
import { PLANE_LABELS } from "#lib/planes.ts"
import {
  access,
  addableKinds,
  keyKinds,
  sessions,
  throttle
} from "#lib/server/auth/access.ts"
import { audit } from "#lib/server/auth/audit.ts"
import { checkKey } from "#lib/server/auth/checkKey.ts"
import { setSession } from "#lib/server/auth/cookies.ts"
import { type HeldKeys, keyName, kindOfKey } from "#lib/server/auth/keys.ts"
import { checkPassword } from "#lib/server/auth/password.ts"
import { clientAddress, safeNext } from "#lib/server/auth/requests.ts"

export function load({ locals, url }) {
  const next = safeNext(url.searchParams.get("next"))
  const wanted = url.searchParams.get("add")
  const add = addableKinds(locals).find(kind => kind === wanted) ?? null
  if (locals.user && !add) redirect(303, next)

  return {
    next,
    add,
    refusal: locals.refusal,
    hasExpired: add ? locals.refused.includes(add) : locals.refused.length > 0,
    keys: add ? [add] : keyKinds,
    hasPassword: !add && Boolean(access.password),
    provider: add ? undefined : access.oidc?.issuer.host
  }
}

export const actions = {
  /** One field takes a password as well as a key, as they look nothing alike. */
  async default(event) {
    const form = await event.request.formData()
    const given = String(form.get("secret") ?? "")
    const next = safeNext(event.url.searchParams.get("next"))
    const address = clientAddress(event)
    const entry = { action: "sign-in", address }

    const wait = throttle.attempt(address)
    if (wait) {
      audit({ ...entry, user: "unknown", outcome: "refused" })
      event.setHeaders({ "retry-after": String(wait) })

      return fail(429, {
        reason: `Too many attempts. Try again in ${describe(wait)}.`
      })
    }

    const role =
      access.password && (await checkPassword(given, access.password))
    if (role) {
      if (role === "admin") throttle.clear(address)
      else throttle.forgive(address)

      audit({ ...entry, user: role, role, outcome: "ok" })
      setSession(event, await sessions.forPassword(role))
      redirect(303, next)
    }

    const key = given.trim()
    const kind = kindOfKey(key)
    const problem = kind
      ? await tryKey(kind, key)
      : { status: 401, reason: describeOther(key) }
    if (!kind || problem) {
      audit({ ...entry, user: "unknown", outcome: "failed" })

      return fail(problem?.status ?? 401, { reason: problem?.reason })
    }

    throttle.clear(address)
    audit({
      ...entry,
      user: keyName(key),
      role: "admin",
      plane: kind,
      outcome: "ok"
    })
    setSession(
      event,
      await sessions.forKeys({ ...heldKeys(event.locals), [kind]: key })
    )
    redirect(303, next)
  }
}

async function tryKey(kind: ControlPlaneKind, key: string) {
  if (keyKinds.includes(kind)) return checkKey(kind, key)

  const refusal = `${PLANE_LABELS[kind]} keys are not accepted here.`
  // easy to miss for someone whose other key works
  const hint = kind === "tailscale" ? " Set TAILSCALE_TAILNET first." : ""

  return { status: 401, reason: keyKinds.length ? refusal + hint : refusal }
}

/** The keys of the session that another one is added to. */
function heldKeys({ user, planes }: App.Locals): HeldKeys {
  if (user?.via !== "key") return {}

  return Object.fromEntries(
    [...planes].map(([kind, { apiKey }]) => [kind, apiKey])
  )
}

function describeOther(key: string): string {
  if (/^(hs|ts)key-auth-/.test(key)) {
    return "That is an auth key, which adds machines. An API key is needed here."
  }
  if (!access.password) return "That key is not right."

  return keyKinds.length
    ? "That key or password is not right."
    : "That password is not right."
}

function describe(seconds: number): string {
  const minutes = Math.ceil(seconds / 60)
  if (seconds > 90) return `${minutes} minutes`

  return seconds === 1 ? "1 second" : `${seconds} seconds`
}
