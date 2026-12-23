import { redirect } from "@sveltejs/kit"

export async function load({ parent }) {
  const { planes } = await parent()

  if (planes[0]) redirect(307, `/${planes[0].kind}/machines`)
}
