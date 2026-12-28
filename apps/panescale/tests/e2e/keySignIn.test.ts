import { expect, test } from "bun:test"
import type { Page } from "playwright-core"
import { MOCK_API_KEY } from "../../../../packages/tailscale/tests/mock.ts"
import { startTailscale } from "./harness/app.ts"
import { withPage } from "./harness/browser.ts"
import { startApp, suite, useStack } from "./harness/index.ts"

const TIMEOUT = 60_000

/** Signs in the way a person does, by pasting a key. */
async function enter(page: Page, key: string) {
  const field = page.getByLabel("API key", { exact: true })
  await field.fill(key)
  await field.press("Enter")
}

const problem = (page: Page, text: string) =>
  page.getByRole("alert").getByText(text).waitFor()

/**
 * PaneScale with the addresses of both servers and a key for neither, for one
 * flow in a browser.
 */
function keyFlow(
  name: string,
  work: (context: {
    page: Page
    network: Awaited<ReturnType<typeof useStack>>["network"]
  }) => Promise<void>,
  extra: Record<string, string> = {}
) {
  test(
    name,
    async () => {
      const { network } = await useStack()
      const { HEADSCALE_URL = "", HEADSCALE_CONFIG_PATH = "" } = network.env
      const { TAILSCALE_API_URL = "" } = startTailscale()
      const app = await startApp({
        HEADSCALE_URL,
        HEADSCALE_CONFIG_PATH,
        TAILSCALE_API_URL,
        TAILSCALE_TAILNET: "example.com",
        ...extra
      })

      try {
        await withPage(name, app.url, page => work({ page, network }))
      } finally {
        await app.stop()
      }
    },
    TIMEOUT
  )
}

suite("signing in with an API key", () => {
  keyFlow("Headscale's opens Headscale", async ({ page, network }) => {
    await page.goto("/headscale/machines")
    await page.waitForURL("**/login?next=*")

    await enter(page, `hskey-api-${"a".repeat(12)}-${"b".repeat(64)}`)
    await problem(page, "not right")
    await enter(page, "hskey-auth-abc-def")
    await problem(page, "That is an auth key")

    // pasted with what was around it
    await enter(page, ` ${network.apiKey} `)
    await page.waitForURL("**/headscale/machines")
    await page.getByText("router", { exact: true }).first().waitFor()

    await page.goto("/headscale/keys")
    await page.getByText("Your key").waitFor()

    // nobody is watching once this person has left
    await page.goto("/headscale/settings")
    await page.getByText("Needs HEADSCALE_API_KEY on the server").waitFor()
    const uptime = page.getByRole("switch", { name: "Uptime history" })
    expect(await uptime.isDisabled()).toBe(true)
  })

  keyFlow("the key of the other server is added", async ({ page, network }) => {
    await page.goto("/")
    await enter(page, network.apiKey)
    await page.waitForURL("**/headscale")

    await page.goto("/headscale/users")
    await page.getByRole("link", { name: "Add Tailscale" }).click()
    await page.getByRole("heading", { name: "Add Tailscale" }).waitFor()
    await enter(page, MOCK_API_KEY)
    await page.waitForURL("**/tailscale/users")

    await page.getByRole("link", { name: "Headscale" }).first().click()
    await page.waitForURL("**/headscale/users")
    expect(await page.getByRole("link", { name: /^Add / }).count()).toBe(0)
  })

  keyFlow("Tailscale's opens nothing of Headscale", async ({ page }) => {
    await page.goto("/")
    await enter(page, MOCK_API_KEY)
    await page.waitForURL("**/tailscale")

    const origin = new URL(page.url()).origin
    const paths = [
      "/headscale/dns/__data.json?x-sveltekit-invalidated=0001",
      "/headscale/people/alice"
    ]
    for (const path of paths) {
      const answer = await page.request.get(path, {
        headers: { accept: "application/json" },
        maxRedirects: 0
      })
      const text = await answer.text()
      expect({ path, leaks: text.includes("nameservers") }).toEqual({
        path,
        leaks: false
      })
      expect(text).toMatch(/not configured|login\?add=headscale/)
    }

    const change = await page.request.post("/headscale/dns?/records", {
      form: { base: "[]", draft: "[]" },
      headers: { origin, accept: "application/json" }
    })
    expect(change.status()).toBe(404)

    await page.goto("/headscale/dns")
    await page.getByRole("heading", { name: "Add Headscale" }).waitFor()
  })

  keyFlow(
    "a key for somebody else's tailnet is refused",
    async ({ page }) => {
      await page.goto("/")
      await enter(page, MOCK_API_KEY)
      await problem(page, "not right")
    },
    { TAILSCALE_TAILNET: "another.example" }
  )

  keyFlow(
    "a Tailscale key needs a tailnet to belong to",
    async ({ page }) => {
      await page.goto("/")
      await enter(page, MOCK_API_KEY)
      await problem(page, "Set TAILSCALE_TAILNET")
    },
    { TAILSCALE_TAILNET: "" }
  )

  keyFlow("a revoked key ends the session", async ({ page, network }) => {
    const { apiKeys } = network.headscale
    const key = await apiKeys.create(3600)
    await page.goto("/")
    await enter(page, key)
    await page.waitForURL("**/headscale")

    const listed = (await apiKeys.fetch()).find(({ prefix }) =>
      key.startsWith(prefix.replace(/-?\*+$/, ""))
    )
    await apiKeys.expire(listed?.prefix ?? "")

    // what the server last said about a key counts for a few seconds
    await page.waitForTimeout(5_500)
    await page.goto("/local")
    await page.waitForURL("**/login?next=*")
    await problem(page, "no longer works")
  })
})
