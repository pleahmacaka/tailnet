import { expect, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import type { Page } from "playwright-core"
import { toast, withPage } from "./harness/browser.ts"
import { flow, startApp, suite } from "./harness/index.ts"
import { Network } from "./harness/network.ts"

const TIMEOUT = 60_000

const policy = (rule: string) => `{
  // written by a test
  "groups": { "group:ops": ["alice@"] },
  "tagOwners": { "tag:server": ["alice@"], "tag:edge": ["alice@"] },
  "acls": [
    ${rule},
    { "action": "accept", "src": ["*"], "dst": ["*:*"] }
  ]
}
`

const ALLOWED = `{ "action": "accept", "src": ["group:ops"], "dst": ["tag:server:22"] }`
const UNKNOWN = `{ "action": "accept", "src": ["group:nobody"], "dst": ["*:*"] }`

const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Access control policy" })

async function write(page: Page, text: string) {
  await editor(page).click()
  await page.keyboard.press("ControlOrMeta+a")
  await page.keyboard.insertText(text)
}

suite("access control", () => {
  flow("a policy is checked, compared and then saved", async context => {
    const { page, network } = context
    const { policy: before } = await network.headscale.policy.fetch()
    await page.goto("/headscale/access")

    await write(page, policy(UNKNOWN))
    await page.getByRole("button", { name: "Check" }).click()
    await page
      .getByRole("alert")
      .getByText("The server refuses this policy")
      .waitFor()

    await write(page, policy(ALLOWED))
    await page.getByRole("button", { name: "Check" }).click()
    await page.getByText("The server accepts this text").waitFor()

    await page.getByRole("button", { name: "Review changes" }).click()
    await page.getByRole("heading", { name: "What changes" }).waitFor()
    await page.getByText("group:ops").first().waitFor()
    expect((await network.headscale.policy.fetch()).policy).toBe(before)

    await page.getByRole("button", { name: "Save policy" }).click()
    await toast(page, "Policy saved")
    expect((await network.headscale.policy.fetch()).policy).toBe(
      policy(ALLOWED)
    )
  })

  flow("a policy someone else changed is not overwritten", async context => {
    const { page, network } = context
    await page.goto("/headscale/access")
    await write(page, `// mine\n${policy(ALLOWED)}`)

    const theirs = `// theirs\n${policy(ALLOWED)}`
    await network.headscale.policy.set(theirs)

    await page.getByRole("button", { name: "Review changes" }).click()
    await page
      .getByText("Someone else changed the policy while you were editing")
      .waitFor()
    expect((await network.headscale.policy.fetch()).policy).toBe(theirs)
  })
})

suite("Headscale's config file", () => {
  test(
    "a nameserver is compared, saved and live after a restart",
    async () => {
      // it restarts its server, which the machines of the shared one would feel
      const network = await Network.start()
      const comment = "# a comment somebody wrote\n"
      const original = comment + (await readFile(network.configPath, "utf8"))
      await writeFile(network.configPath, original)
      await network.restart()

      let restarts = 0
      const supervisor = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        async fetch() {
          restarts++
          await network.restart()

          return new Response()
        }
      })
      const app = await startApp({
        ...network.env,
        HEADSCALE_RESTART: `command:'${process.execPath}' -e 'await fetch("${supervisor.url}")'`
      })

      await withPage("headscale dns", app.url, async page => {
        await page.goto("/headscale/dns")
        await page.getByRole("button", { name: "Add nameserver" }).click()
        await page
          .getByRole("textbox", { name: "Nameservers, nameserver 2" })
          .fill("9.9.9.9")
        await page
          .getByRole("button", { name: "Review and save" })
          .first()
          .click()

        const dialog = page.getByRole("dialog")
        await dialog.getByText("- 9.9.9.9").waitFor()
        expect(await readFile(network.configPath, "utf8")).toBe(original)

        await dialog.getByRole("button", { name: "Save and restart" }).click()
        await toast(page, "Headscale restarted and is using it")
      })

      const saved = await readFile(network.configPath, "utf8")
      expect(saved).toStartWith(comment)
      expect(saved).toContain("9.9.9.9")
      expect(await readFile(`${network.configPath}.bak`, "utf8")).toBe(original)
      expect(restarts).toBe(1)
      expect(await network.headscale.isReachable()).toBe(true)

      await app.stop()
      await supervisor.stop(true)
      await network.stop()
    },
    TIMEOUT
  )
})
