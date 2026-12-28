import type { ControlPlaneKind } from "@tailnet/core"
import { PLANE_KINDS } from "#lib/planes.ts"
import * as env from "$app/env/private"
import { readAccess } from "./config.ts"
import { SingleSignOn } from "./oidc.ts"
import { Sealer } from "./seal.ts"
import { Sessions } from "./sessions.ts"
import { Throttle } from "./throttle.ts"

export const access = readAccess(env)

/** The servers whose API keys open PaneScale. */
export const keyKinds = PLANE_KINDS.filter(kind => kind in access.keys)

/** Servers that someone who signed in with a key can add with another one. */
export function addableKinds({
  user,
  planes
}: Pick<App.Locals, "user" | "planes">): ControlPlaneKind[] {
  return user?.via === "key" ? keyKinds.filter(kind => !planes.has(kind)) : []
}

/** Without one, only this computer is served. */
export const hasSignIn = Boolean(
  keyKinds.length || access.password || access.oidc
)

export const isSecretTemporary = !env.PANESCALE_SESSION_SECRET

export const sealer = new Sealer(
  env.PANESCALE_SESSION_SECRET ??
    crypto.getRandomValues(new Uint8Array(32)).toHex()
)

export const sessions = new Sessions(access, sealer)

export const sso = access.oidc && new SingleSignOn(access.oidc)

export const throttle = new Throttle()
