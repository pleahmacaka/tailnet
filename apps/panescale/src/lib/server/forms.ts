import { fail, isHttpError, isRedirect } from "@sveltejs/kit"
import { explain, FormError } from "./errors.ts"

/**
 * Runs a form action. The work returns what to tell the user, plus anything
 * the page needs back; a failure becomes `{ reason }`.
 */
export async function mutate<T extends { message: string }>(
  work: () => Promise<T>
) {
  try {
    return await work()
  } catch (error) {
    if (isHttpError(error) || isRedirect(error)) throw error

    const { status, message, kind } = explain(error)
    if (kind === "internal") console.error(error)

    return fail(status, { reason: message })
  }
}

/** A required, trimmed text field. */
export function text(form: FormData, name: string): string {
  const value = optionalText(form, name)
  if (!value) throw new FormError(`Missing ${name}`)

  return value
}

export function optionalText(form: FormData, name: string): string | undefined {
  return String(form.get(name) ?? "").trim() || undefined
}

/** Accepts repeated fields as well as comma or newline separated text. */
export function list(form: FormData, name: string): string[] {
  const entries = form
    .getAll(name)
    .flatMap(value => String(value).split(/[\n,]/))
    .map(entry => entry.trim())
    .filter(Boolean)

  return [...new Set(entries)]
}

export function days(form: FormData, name: string, fallback: number): number {
  const value = Number(form.get(name) || fallback)
  if (!Number.isFinite(value) || value <= 0) {
    throw new FormError("Days must be a number above zero")
  }

  return value
}
