import { expect } from "bun:test"
import type { Page } from "playwright-core"
import { toast } from "./harness/browser.ts"
import { flow, suite } from "./harness/index.ts"

/** Every height there is among the rows or cards on the page. */
const heights = (page: Page) =>
  page
    .locator("ul.entries > li")
    .evaluateAll(items => [
      ...new Set(items.map(item => Math.round(item.clientHeight)))
    ])

suite("lists", () => {
  flow("rows and cards keep one height, whatever is in them", async context => {
    const { page } = context

    for (const path of ["/tailscale/machines", "/tailscale/users"]) {
      await page.goto(path)
      await page.getByText("Dave Example").first().waitFor()
      expect({ path, heights: await heights(page) }).toEqual({
        path,
        heights: [64]
      })
    }

    await page.getByRole("button", { name: "Grid" }).click()
    await page.goto("/tailscale/machines")
    const grid = page.getByRole("button", { name: "Grid" })
    expect(await grid.getAttribute("aria-pressed")).toBe("true")
    expect(await heights(page)).toHaveLength(1)
  })

  flow("a long name is cut short and widens nothing", async context => {
    const { page, network } = context
    const { nodes } = network.headscale
    const { id } = await network.machine("db")
    const wider = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )

    await nodes.rename(id, "db-of-the-third-floor-that-nobody-dares-to-restart")
    try {
      for (const width of [360, 820, 1024, 1280]) {
        await page.setViewportSize({ width, height: 800 })
        for (const path of ["/headscale", "/headscale/machines"]) {
          await page.goto(path)
          await page
            .getByText(/^db-of-the-third/)
            .first()
            .waitFor()
          expect({ path, width, wider: await wider() }).toEqual({
            path,
            width,
            wider: 0
          })
        }
      }
    } finally {
      await nodes.rename(id, "db")
    }
  })

  flow("a name opens the card of its owner", async ({ page }) => {
    await page.goto("/tailscale/machines")
    expect(await page.getByText("carol@example.com").count()).toBe(0)

    await page.getByRole("button", { name: "Carol Example" }).click()
    const card = page.getByRole("dialog", { name: "Carol Example" })
    await card.getByText("carol@example.com").waitFor()
    await card.getByText("Admin").waitFor()

    await card.getByRole("link", { name: /^old-nas/ }).click()
    await page.getByRole("heading", { name: "old-nas", level: 1 }).waitFor()
    expect(await page.getByRole("dialog").count()).toBe(0)
  })

  flow("someone is only deleted on the second press", async context => {
    const { page, network } = context
    const { users } = network.headscale
    await users.create({ name: "temp", displayName: "Temp Worker" })
    const isThere = async () => Boolean(await users.byName("temp"))
    await page.goto("/headscale/users")

    await page.getByRole("button", { name: "Temp Worker", exact: true }).click()
    const card = page.getByRole("dialog", { name: "Temp Worker", exact: true })
    await card.getByRole("button", { name: "Delete" }).click()
    const sure = page.getByRole("dialog", { name: "Delete Temp Worker" })
    await sure.getByRole("button", { name: "Cancel" }).click()
    await card.waitFor()
    expect(await isThere()).toBe(true)

    await card.getByRole("button", { name: "Delete" }).click()
    await sure.getByRole("button", { name: "Delete" }).click()
    await toast(page, "User deleted")
    expect(await isThere()).toBe(false)
    expect(await page.getByRole("dialog").count()).toBe(0)
  })

  flow(
    "a route that carries traffic is not dropped by one press",
    async context => {
      const { page, network } = context
      const route = "192.168.50.0/24"
      const router = await network.machine("router")
      const approved = async () =>
        (await network.machine("router")).enabledRoutes.includes(route)
      await page.goto(`/headscale/machines/${router.id}`)

      const toggle = page.getByRole("switch", { name: `Approve ${route}` })
      await toggle.click()
      await toast(page, "Approved")
      expect(await approved()).toBe(true)

      await toggle.click()
      const sure = page.getByRole("dialog", { name: `Withdraw ${route}` })
      await sure.waitFor()
      expect(await approved()).toBe(true)

      await sure.getByRole("button", { name: "Withdraw route" }).click()
      await toast(page, "No longer approved")
      expect(await approved()).toBe(false)
    }
  )
})
