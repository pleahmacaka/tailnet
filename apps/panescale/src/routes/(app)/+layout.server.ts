import { redirect } from "@sveltejs/kit"
import { planeViews } from "#lib/server/planes.ts"

export async function load({ locals }) {
  const { user } = locals
  // handle has already sent these away, this only convinces the types
  if (!user) redirect(303, "/login")

  return {
    planes: await planeViews(),
    user,
    canWrite: user.role === "admin",
    canLogout: user.via !== "local"
  }
}
