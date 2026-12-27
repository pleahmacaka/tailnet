import * as env from "$app/env/private"
import { readAccess } from "./config.ts"
import { SingleSignOn } from "./oidc.ts"
import { Sealer } from "./seal.ts"
import { Sessions } from "./sessions.ts"
import { Throttle } from "./throttle.ts"

export const access = readAccess(env)

/** With no way to sign in, only this computer is served. */
export const isLocalOnly = !access.password && !access.oidc

export const isSecretTemporary = !env.PANESCALE_SESSION_SECRET

export const sealer = new Sealer(
  env.PANESCALE_SESSION_SECRET ??
    crypto.getRandomValues(new Uint8Array(32)).toHex()
)

export const sessions = new Sessions(access, sealer)

export const sso = access.oidc && new SingleSignOn(access.oidc)

export const throttle = new Throttle()
