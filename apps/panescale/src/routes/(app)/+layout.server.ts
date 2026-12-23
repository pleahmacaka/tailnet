import { planeViews } from "#lib/server/planes.ts"

export async function load({ locals }) {
  return {
    planes: await planeViews(),
    user: locals.user,
    canWrite: locals.user.role === "admin",
    canLogout: false
  }
}
