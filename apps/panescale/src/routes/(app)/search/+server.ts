import { json } from "@sveltejs/kit"
import { loadSearchIndex } from "#lib/server/search.ts"

export async function GET() {
  return json(await loadSearchIndex())
}
