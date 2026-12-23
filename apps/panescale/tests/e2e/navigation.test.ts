import { expect } from "bun:test"
import { flow, suite } from "./harness/index.ts"

const SECTIONS = [
  "Machines",
  "Users",
  "Keys",
  "Access control",
  "DNS",
  "Settings"
]

const PLANES = ["Headscale", "Tailscale"]

suite("navigation", () => {
  flow("the front page opens the machines", async ({ page }) => {
    await page.goto("/")

    expect(new URL(page.url()).pathname).toBe("/headscale/machines")
    await page.getByRole("heading", { name: "Machines", level: 1 }).waitFor()
  })

  for (const plane of PLANES) {
    flow(`every section of ${plane} opens`, async ({ page }) => {
      await page.goto(`/${plane.toLowerCase()}/machines`)

      for (const section of SECTIONS) {
        const link = page.getByRole("link", { name: section, exact: true })
        await link.click()
        await page
          .locator("a[aria-current=page]", { hasText: section })
          .waitFor()
        await page.getByRole("heading", { level: 1 }).waitFor()
        expect(new URL(page.url()).pathname).toStartWith(
          `/${plane.toLowerCase()}/`
        )
      }
    })
  }

  flow("the menu works with the keyboard", async ({ page }) => {
    await page.goto("/headscale/machines")
    await page.getByRole("link", { name: "Users", exact: true }).focus()
    await page.keyboard.press("Enter")

    await page.waitForURL("**/headscale/users")
  })

  flow(
    "no page is wider than a phone",
    async ({ page }) => {
      for (const path of [
        ...PLANES.flatMap(plane =>
          ["machines", "users", "keys", "access", "dns", "settings"].map(
            section => `/${plane.toLowerCase()}/${section}`
          )
        ),
        "/local"
      ]) {
        await page.goto(path)
        const excess = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        )
        expect({ path, excess }).toEqual({ path, excess: 0 })
      }
    },
    { viewport: { width: 375, height: 800 } }
  )
})
