import { redirect } from "@sveltejs/kit"
import { addableKinds } from "#lib/server/auth/access.ts"
import { planeViews } from "#lib/server/planes.ts"
import { readView, VIEW_COOKIE } from "#lib/view.svelte.ts"

export async function load({ locals, cookies }) {
  const { user } = locals
  // handle has already sent these away, this only convinces the types
  if (!user) redirect(303, "/login")

  return {
    planes: await planeViews(),
    addable: addableKinds(locals),
    user,
    view: readView(cookies.get(VIEW_COOKIE)),
    canWrite: user.role === "admin",
    canLogout: user.via !== "local"
  }
}
