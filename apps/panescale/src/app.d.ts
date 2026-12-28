import type { ControlPlaneKind } from "@tailnet/core"
import type { Planes } from "#lib/server/planes.ts"

declare global {
  namespace App {
    interface Error {
      /** What went wrong, so the error page can suggest the right fix. */
      kind?:
        | "unauthorized"
        | "unreachable"
        | "missing"
        | "invalid"
        | "server"
        | "internal"
    }

    interface Locals {
      /** Null only on the sign-in pages. Every other route needs a user. */
      user: SessionUser | null
      /** The servers this person may use, each through a key that opens it. */
      planes: Planes
      /** Servers that no longer accept the key this person signed in with. */
      refused: ControlPlaneKind[]
      /** Why this request is refused while no sign-in is set up. */
      refusal: "address" | "host" | "proxy" | null
    }
  }

  interface SessionUser {
    /** What audit lines call this person: an email, or the name of a key. */
    id: string
    /** `viewer` can look at everything and change nothing. */
    role: "admin" | "viewer"
    /** `local` is someone at this computer who did not sign in. */
    via: "local" | "key" | "password" | "oidc"
  }
}
