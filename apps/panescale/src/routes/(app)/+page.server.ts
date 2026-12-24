import { redirect } from "@sveltejs/kit"
import { pageHref } from "#lib/pages.ts"

export async function load({ parent }) {
  const { planes } = await parent()

  if (planes[0]) redirect(307, pageHref(planes[0].kind, ""))
}
