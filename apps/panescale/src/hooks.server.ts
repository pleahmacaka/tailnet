import type { Handle, HandleServerError } from "@sveltejs/kit/hooks"
import { explain } from "#lib/server/errors.ts"

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.user = { name: "local", role: "admin" }

  return resolve(event)
}

export const handleError: HandleServerError = ({ kind, error }) => {
  // the other kinds already carry a status and a message meant to be read
  if (kind !== "unknown") return

  const explained = explain(error)
  if (explained.kind === "internal") console.error(error)

  return explained
}
