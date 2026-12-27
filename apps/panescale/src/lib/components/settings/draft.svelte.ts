import { untrack } from "svelte"

const text = (value: unknown) => JSON.stringify(value)

/**
 * What someone typed into a form, next to what the server had when they
 * started. Pages load fresh data every few seconds: that replaces the values
 * here as long as nobody touched them, and never after that.
 */
export class Draft<T> {
  value = $state() as T

  base = $state() as T

  readonly dirty = $derived(text(this.value) !== text(this.base))

  readonly #latest: () => T

  /** @param latest - Reads the current values from the page's data. */
  constructor(latest: () => T) {
    this.#latest = latest
    untrack(() => this.reset())

    $effect.pre(() => {
      const fresh = text(latest())
      untrack(() => {
        if (!this.dirty && fresh !== text(this.base)) this.reset()
      })
    })
  }

  /** The server's values changed under someone's edits. */
  get stale(): boolean {
    return this.dirty && text(this.#latest()) !== text(this.base)
  }

  /** Drops the edits and takes what the server has now. */
  reset() {
    const latest = text(this.#latest())
    this.base = JSON.parse(latest) as T
    this.value = JSON.parse(latest) as T
  }
}
