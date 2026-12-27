import { FormError } from "#lib/server/errors.ts"
import { mutate, text } from "#lib/server/forms.ts"
import {
  applySection,
  confirmRestarted,
  restartServer,
  reviewSection,
  type SectionChange
} from "./index.ts"
import { isSectionName } from "./sections.ts"

interface ActionEvent {
  request: Request
}

/** The browser sends nested values, so they travel as JSON in one field. */
export function jsonField(form: FormData, name: string): unknown {
  try {
    return JSON.parse(text(form, name))
  } catch {
    throw new FormError(`Missing ${name}`)
  }
}

export function draftField(form: FormData): Record<string, unknown> {
  const draft = jsonField(form, "draft")
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
    throw new FormError("Missing draft")
  }

  return draft as Record<string, unknown>
}

async function sectionChange({ request }: ActionEvent): Promise<SectionChange> {
  const form = await request.formData()
  const section = text(form, "section")
  if (!isSectionName(section)) throw new FormError(`No section ${section}`)

  return {
    section,
    base: jsonField(form, "base"),
    draft: draftField(form)
  }
}

/** The form actions every page that edits Headscale's config needs. */
export const configActions = {
  review: (event: ActionEvent) =>
    mutate(async () => ({
      message: "",
      review: await reviewSection(await sectionChange(event))
    })),
  apply: (event: ActionEvent) =>
    mutate(async () => ({
      message: await applySection(await sectionChange(event))
    })),
  restart: () => mutate(async () => ({ message: await restartServer() })),
  restarted: () => mutate(async () => ({ message: confirmRestarted() }))
}
