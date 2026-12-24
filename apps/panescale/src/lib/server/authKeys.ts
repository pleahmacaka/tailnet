import type { ControlPlaneKind } from "@tailnet/core"
import { type JoinTarget, joinCommand } from "#lib/tailnet/commands.ts"
import { HEADSCALE_URL, TAILSCALE_OAUTH_CLIENT_ID } from "$app/env/private"
import { FormError } from "./errors.ts"
import { days, list, optionalText } from "./forms.ts"
import { serverUrl } from "./headscale-config/index.ts"
import { requirePlane } from "./planes.ts"

const DAY = 24 * 60 * 60

export async function joinTarget(kind: ControlPlaneKind): Promise<JoinTarget> {
  return {
    kind,
    loginServer: (kind === "headscale" && (await serverUrl())) || HEADSCALE_URL,
    needsTags: kind === "tailscale" && Boolean(TAILSCALE_OAUTH_CLIENT_ID)
  }
}

/** Creates an auth key from the form that the keys and machines pages share. */
export async function createAuthKey(kind: ControlPlaneKind, form: FormData) {
  const tagged = form.get("owner") === "tags"
  const tags = tagged ? list(form, "tags") : []
  const userId = tagged ? undefined : optionalText(form, "userId")

  if (tagged && !tags.length) throw new FormError("Pick at least one tag")
  if (kind === "headscale" && !tagged && !userId) {
    throw new FormError("Pick a user or some tags for the key")
  }

  const key = await requirePlane(kind).keys.create({
    userId,
    tags,
    reusable: form.has("reusable"),
    ephemeral: form.has("ephemeral"),
    expirySeconds: days(form, "days", 1) * DAY,
    description: optionalText(form, "description")
  })
  if (!key.secret) throw new Error("The server did not return the new key")

  return {
    message: "Auth key created",
    issued: {
      secret: key.secret,
      command: joinCommand(await joinTarget(kind), key.secret)
    }
  }
}
