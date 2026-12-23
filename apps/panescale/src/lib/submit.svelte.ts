import { enhance, type SubmitFunction } from "$app/forms"
import { page } from "$app/state"
import { notify } from "./toasts.svelte.ts"

interface SubmitOptions {
  /** Runs once the action succeeded and the page has its new data. */
  onsuccess?: (data: Record<string, unknown>) => void
  /** Runs when the action refused, for one that says more than a reason. */
  onfailure?: (data: Record<string, unknown>) => void
  /** Keeps what was typed, for settings forms that stay on screen. */
  keepValues?: boolean
}

/**
 * Form state shared by every mutation: `busy` while it runs, a toast for the
 * outcome, and `reason` when it failed.
 *
 * @example
 * ```svelte
 * const saving = new Submission({ onsuccess: () => (open = false) })
 *
 * <form method="POST" action="?/save" {@attach saving.attach}>
 *   <button disabled={saving.busy}>Save</button>
 * </form>
 * ```
 */
export class Submission {
  busy = $state(false)

  reason = $state("")

  /** Put this on the form with `{@attach}`. */
  readonly attach = enhance((...input) => this.submit(...input))

  constructor(private readonly options: SubmitOptions = {}) {}

  private submit: SubmitFunction = ({ cancel }) => {
    if (this.busy) {
      cancel()

      return
    }

    this.busy = true
    this.reason = ""

    return async ({ result, update }) => {
      try {
        if (result.type === "failure") {
          this.reason = String(result.data?.reason ?? "That did not work")
          notify("error", this.reason)
          this.options.onfailure?.(result.data ?? {})

          return
        }

        // the query string is not part of an action, so a page that keeps its
        // filters there would otherwise lose them to a navigation
        const isElsewhere =
          "location" in result &&
          result.location !== undefined &&
          new URL(result.location, page.url.href).pathname !== page.url.pathname

        await update({
          reset: !this.options.keepValues,
          navigate: isElsewhere
        })

        if (result.type === "success") {
          if (result.data?.message) {
            notify("success", String(result.data.message))
          }
          this.options.onsuccess?.(result.data ?? {})
        }
      } finally {
        this.busy = false
      }
    }
  }
}
