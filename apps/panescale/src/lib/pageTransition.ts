import { onNavigate } from "$app/navigation"
import { goesDown } from "./pages.ts"

/** How far a page moves while it fades. */
const STEP = 10

/**
 * Lets one page fade into the next, moving the way the menu was walked. The
 * animation itself is in app.css.
 *
 * @param page finds the element that changes with every page
 */
export function animatePages(page: () => HTMLElement | undefined) {
  onNavigate(({ from, to, complete }) => {
    const left = page()
    if (!(left && from && to?.route.id?.startsWith("/(app)/"))) return
    // a filter or a period changes the same page, which is no reason to move it
    if (from.url.pathname === to.url.pathname) return
    if (!document.startViewTransition) return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const { style } = document.documentElement
    const { top } = left.getBoundingClientRect()
    const step = goesDown(from.url.pathname, to.url.pathname) ? STEP : -STEP
    style.setProperty("--page-step", `${step}px`)

    return new Promise<void>(resolve => {
      document.startViewTransition(async () => {
        resolve()
        // it fails when another click came first, and that one is animated then
        await complete.catch(() => {})
        // the next page starts at its top, so the last one is kept where it was
        const shift = top - (page()?.getBoundingClientRect().top ?? top)
        style.setProperty("--page-shift", `${shift}px`)
      })
    })
  })
}
