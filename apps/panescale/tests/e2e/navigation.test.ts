import { expect } from "bun:test"
import { flow, suite } from "./harness/index.ts"

const SECTIONS = [
  "Overview",
  "Machines",
  "Users",
  "Keys",
  "Access control",
  "DNS",
  "Settings"
]

const PLANES = ["Headscale", "Tailscale"]

suite("navigation", () => {
  flow("the front page opens the overview", async ({ page }) => {
    await page.goto("/")

    expect(new URL(page.url()).pathname).toBe("/headscale")
    await page.getByRole("heading", { name: "Overview", level: 1 }).waitFor()
    await page.getByRole("img", { name: /of \d+ machines connected/ }).waitFor()
    await page.getByText("laptop joined").waitFor()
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
          `/${plane.toLowerCase()}`
        )
      }
    })
  }

  flow(
    "clicks faster than the animation end on the last one",
    async context => {
      const { page } = context
      await page.goto("/headscale")
      const menu = page.getByRole("navigation", { name: "Main" })
      for (const section of ["Users", "DNS", "Machines", "Settings", "Keys"]) {
        await menu.getByRole("link", { name: section, exact: true }).click()
      }

      await page.waitForURL("**/headscale/keys")
      await page
        .getByRole("heading", { name: /^Auth keys/, level: 1 })
        .waitFor()
      const chosen = menu.locator("a[aria-current=page]")
      expect(await chosen.innerText()).toBe("Keys")

      // the fill has slid to the chosen entry and stopped there
      const top = (await chosen.boundingBox())?.y ?? Number.NaN
      await page.waitForFunction(expected => {
        const marker = document.querySelector(".page-marker")

        return Math.abs((marker?.getBoundingClientRect().y ?? 0) - expected) < 1
      }, top)
    }
  )

  flow("the menu works with the keyboard", async ({ page }) => {
    await page.goto("/headscale/machines")
    await page.getByRole("link", { name: "Users", exact: true }).focus()
    await page.keyboard.press("Enter")

    await page.waitForURL("**/headscale/users")
  })

  flow("Ctrl+K finds a machine on the other server", async ({ page }) => {
    await page.goto("/tailscale/dns")
    await page.getByRole("heading", { level: 1 }).waitFor()
    await page.keyboard.press("ControlOrMeta+k")

    const search = page.getByRole("combobox", { name: /^Search pages/ })
    await search.fill("router headscale")
    await page.getByRole("option", { name: /^Connected router/ }).waitFor()
    await search.press("Enter")

    await page.waitForURL("**/headscale/machines/*")
    await page.getByRole("heading", { name: "router", level: 1 }).waitFor()
    expect(await page.getByRole("dialog").count()).toBe(0)
  })

  flow("Ctrl+, opens the settings, but not under a dialog", async context => {
    const { page } = context
    await page.goto("/headscale/users")
    await page.getByRole("button", { name: "Add user" }).click()
    await page.getByRole("dialog", { name: "Add user" }).waitFor()
    await page.keyboard.press("ControlOrMeta+,")
    await page.keyboard.press("Escape")
    expect(new URL(page.url()).pathname).toBe("/headscale/users")

    await page.keyboard.press("ControlOrMeta+,")
    await page.waitForURL("**/headscale/settings")
  })

  flow(
    "a phone switches servers and keeps the open page in sight",
    async ({ page }) => {
      const menu = page.getByRole("navigation", { name: "Main" })
      const switcher = page.getByRole("button", { name: /^Switch server/ })
      const isInSight = () =>
        page.waitForFunction(() => {
          const here = document
            .querySelector("nav a[aria-current=page]")
            ?.getBoundingClientRect()

          return here && here.left >= 0 && here.right <= window.innerWidth
        })

      await page.goto("/headscale")
      await menu.getByRole("link", { name: "Settings", exact: true }).click()
      await page.waitForURL("**/headscale/settings")
      await isInSight()

      await switcher.click()
      await page.getByRole("link", { name: /^Tailscale/ }).click()
      await page.waitForURL("**/tailscale/settings")
      await isInSight()

      // this machine belongs to neither, so its page has no menu
      await switcher.click()
      await page.getByRole("link", { name: "This machine" }).click()
      await page.waitForURL("**/local")
      expect(await menu.count()).toBe(0)

      await switcher.click()
      await page.getByRole("link", { name: /^Headscale/ }).click()
      await page.waitForURL("**/headscale")
    },
    { viewport: { width: 375, height: 800 } }
  )

  flow(
    "no page is wider than a phone",
    async ({ page }) => {
      for (const path of [
        ...PLANES.flatMap(plane =>
          [
            "",
            "/machines",
            "/users",
            "/keys",
            "/access",
            "/dns",
            "/settings"
          ].map(path => `/${plane.toLowerCase()}${path}`)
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
