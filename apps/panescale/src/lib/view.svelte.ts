import { createContext } from "svelte"

export type ListView = "list" | "grid"

/** A cookie, so the server already renders the page the way it will stay. */
export const VIEW_COOKIE = "panescale-view"

const YEAR = 365 * 24 * 60 * 60

export function readView(value: string | undefined): ListView {
  return value === "grid" ? "grid" : "list"
}

/** Whether machines and people are shown as rows or as cards. */
export class ViewChoice {
  #current = $state<ListView>("list")

  constructor(initial: ListView) {
    this.#current = initial
  }

  get current() {
    return this.#current
  }

  set current(view: ListView) {
    this.#current = view
    // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store is https only
    document.cookie = `${VIEW_COOKIE}=${view}; path=/; max-age=${YEAR}; samesite=lax`
  }
}

export const [getViewChoice, setViewChoice] = createContext<ViewChoice>()
