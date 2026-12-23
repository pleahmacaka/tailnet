import { notify } from "./toasts.svelte.ts"

/** Copies text and remembers it for a moment, so a button can say so. */
export class Copier {
  copied = $state(false)

  readonly copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // browsers offer no clipboard to pages served over plain HTTP
      notify("error", "The browser only allows copying over HTTPS")

      return
    }

    this.copied = true
    setTimeout(() => {
      this.copied = false
    }, 1600)
  }
}
