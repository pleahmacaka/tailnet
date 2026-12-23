import { expect, test } from "bun:test"
import { withPage } from "./harness/browser.ts"
import { flow, startApp, suite, useStack } from "./harness/index.ts"

const TIMEOUT = 60_000

suite("two control planes", () => {
  flow("each one shows only its own machines", async ({ page }) => {
    await page.goto("/headscale/machines")
    await page.getByText("router", { exact: true }).first().waitFor()
    expect(await page.getByText("alice-laptop").count()).toBe(0)

    await page.goto("/tailscale/machines")
    await page.getByText("alice-laptop").first().waitFor()
    expect(await page.getByText("router", { exact: true }).count()).toBe(0)
  })

  flow("switching between them keeps the section", async ({ page }) => {
    await page.goto("/headscale/dns")
    await page.getByRole("link", { name: /^Tailscale/ }).click()
    await page.waitForURL("**/tailscale/dns")

    await page.getByRole("link", { name: /^Headscale/ }).click()
    await page.waitForURL("**/headscale/dns")
  })
})

suite("other setups", () => {
  test(
    "a control plane without a key is not offered",
    async () => {
      const { network } = await useStack()
      const app = await startApp(network.env)

      await withPage("headscale only", app.url, async page => {
        await page.goto("/headscale/machines")
        expect(
          await page.getByRole("link", { name: /^Tailscale/ }).count()
        ).toBe(0)

        const response = await page.request.get("/tailscale/machines")
        expect(response.status()).toBe(404)
      })
      await app.stop()
    },
    TIMEOUT
  )

  test(
    "a refused key is named as the problem",
    async () => {
      const { network } = await useStack()
      const app = await startApp({ ...network.env, HEADSCALE_API_KEY: "wrong" })

      await withPage("refused key", app.url, async page => {
        await page.goto("/headscale/machines")
        await page.getByRole("img", { name: "Key refused" }).first().waitFor()
      })
      await app.stop()
    },
    TIMEOUT
  )

  test(
    "without any key it explains what to set",
    async () => {
      const app = await startApp({})

      await withPage("nothing configured", app.url, async page => {
        await page.goto("/")
        await page.getByText("HEADSCALE_API_KEY").waitFor()
        await page.getByText("TAILSCALE_API_KEY").waitFor()
      })
      await app.stop()
    },
    TIMEOUT
  )
})
