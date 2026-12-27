import { defineParams } from "@sveltejs/kit/params"
import { isPlaneKind } from "#lib/planes.ts"

export const params = defineParams({
  plane: value => (isPlaneKind(value) ? value : undefined)
})
