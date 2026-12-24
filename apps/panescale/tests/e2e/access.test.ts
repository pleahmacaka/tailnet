import { expect } from "bun:test"
import { PASSWORDS } from "./harness/browser.ts"
import { flow, suite } from "./harness/index.ts"

const SIGNED_OUT = { as: undefined }

/** What the page sends when somebody flips a switch. */
const change = (origin: string) => ({
  form: { field: "shieldsUp", value: "on" },
  headers: { origin, accept: "application/json", "x-sveltekit-action": "true" }
})

suite("access", () => {
  flow(
    "signing in leads to the page asked for",
    async ({ page }) => {
      await page.goto("/headscale/dns")
      await page.waitForURL("**/login?next=*")

      const password = page.getByLabel("Password", { exact: true })
      await password.fill("not-the-password")
      await password.press("Enter")
      await page.getByRole("alert").getByText("not right").waitFor()

      await password.fill(PASSWORDS.admin)
      await password.press("Enter")
      await page.waitForURL("**/headscale/dns")
      await page.getByRole("button", { name: "Sign out" }).waitFor()
    },
    SIGNED_OUT
  )

  flow(
    "without a session nothing can be read or changed",
    async ({ app, page, network }) => {
      const paths = [
        "/headscale/machines",
        "/headscale/people/alice",
        "/search"
      ]
      for (const path of paths) {
        const read = await page.request.get(path, {
          headers: { accept: "application/json" }
        })
        expect({ path, status: read.status() }).toEqual({ path, status: 401 })
      }

      await page.request.post("/local?/setSwitch", change(app.url))
      const { daemon } = network.node("laptop")
      expect((await daemon.prefs.fetch()).shieldsUp).toBe(false)
    },
    SIGNED_OUT
  )

  flow(
    "a viewer sees everything and changes nothing",
    async ({ app, page, network }) => {
      await page.goto("/headscale/machines")
      await page.getByText("router", { exact: true }).first().waitFor()
      await page.getByText("View only").waitFor()

      await page.goto("/local")
      const shields = page.getByRole("switch", { name: "Block incoming" })
      expect(await shields.isDisabled()).toBe(true)
      expect(await page.getByText("Danger zone").count()).toBe(0)

      // hiding the controls is a courtesy, the server has to refuse
      const answer = await page.request.post(
        "/local?/setSwitch",
        change(app.url)
      )
      expect(answer.status()).toBe(403)
      const { daemon } = network.node("laptop")
      expect((await daemon.prefs.fetch()).shieldsUp).toBe(false)
    },
    { as: "viewer" }
  )

  flow("another site cannot send a form", async ({ page, network }) => {
    const answer = await page.request.post(
      "/local?/setSwitch",
      change("https://elsewhere.example")
    )
    expect(answer.status()).toBe(403)

    const { daemon } = network.node("laptop")
    expect((await daemon.prefs.fetch()).shieldsUp).toBe(false)
  })

  flow("signing out ends the session", async ({ page }) => {
    await page.goto("/headscale/machines")
    await page.getByRole("button", { name: "Sign out" }).click()
    await page.waitForURL("**/login")

    await page.goto("/headscale/machines")
    await page.waitForURL("**/login?next=*")
  })
})
