import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { withPage } from "./harness/browser.ts"
import { startApp, suite, until, useStack } from "./harness/index.ts"
import { run } from "./harness/process.ts"

const TIMEOUT = 60_000

suite("uptime history", () => {
  test(
    "it is off until switched on, and outlives a restart",
    async () => {
      const { network } = await useStack()
      const directory = await mkdtemp(join(tmpdir(), "panescale-uptime-"))
      const env = { ...network.env, PANESCALE_DATA_DIR: directory }
      const pages = (name: string) => ({ name, exact: true })

      const app = await startApp(env)
      await withPage("switching the history on", app.url, async page => {
        const { id } = await network.machine("router")
        // without a history the tab does not exist, so its address opens the first
        await page.goto(`/headscale/machines/${id}?tab=uptime`)
        await page.getByRole("heading", pages("Details")).waitFor()
        const tab = page.getByRole("link", pages("Uptime"))
        expect(await tab.count()).toBe(0)

        await page.goto("/headscale/settings")
        await page.getByRole("switch", { name: "Uptime history" }).click()
        await page.getByText("Uptime history is on").waitFor()

        await page.goto(`/headscale/machines/${id}`)
        await tab.click()
        await page.getByRole("img", { name: /^Online 100%/ }).waitFor()
      })
      await app.stop()

      const restarted = await startApp(env)
      await withPage("after a restart", restarted.url, async page => {
        await page.goto("/headscale/machines")
        await page.getByRole("link", pages("router")).click()
        await page.getByRole("link", pages("Uptime")).click()
        const stretch = page.getByRole("row", { name: /^Online/ })
        await stretch.getByText("Now", { exact: true }).waitFor()
        // the restart was too short to be a gap
        expect(await stretch.count()).toBe(1)

        // another period stays on the tab
        await page.getByRole("link", pages("7 days")).click()
        await page.waitForURL("**?tab=uptime&range=week")
        await stretch.waitFor()

        await page.goto("/headscale/settings")
        await page.getByRole("switch", { name: "Uptime history" }).click()
        await page.getByText("Nothing new is recorded").waitFor()
        await page.getByRole("button", { name: "Delete history" }).click()
        const dialog = page.getByRole("dialog")
        await dialog.getByRole("button", { name: "Delete history" }).click()
        await page.getByText("Uptime history deleted").waitFor()
      })
      await restarted.stop()
      await rm(directory, { recursive: true })
    },
    TIMEOUT
  )

  test(
    "going offline and coming back are both on the machine's page",
    async () => {
      const { network } = await useStack()
      const directory = await mkdtemp(join(tmpdir(), "panescale-uptime-"))
      const app = await startApp({
        ...network.env,
        PANESCALE_DATA_DIR: directory
      })
      const { socket } = await network.join("commuter", { user: "bob" })
      const tailscale = (command: string) =>
        run(["tailscale", `--socket=${socket}`, command])
      const becomes = (online: boolean) =>
        until(
          async () => (await network.machine("commuter")).online === online,
          `commuter never went ${online ? "online" : "offline"}`
        )

      await withPage("a machine that comes and goes", app.url, async page => {
        await page.goto("/headscale/settings")
        await page.getByRole("switch", { name: "Uptime history" }).click()
        await page.getByText("Uptime history is on").waitFor()

        const { id } = await network.machine("commuter")
        const states = async () => {
          await page.goto(`/headscale/machines/${id}?tab=uptime`)
          const rows = page.getByRole("row")

          return (await rows.allInnerTexts()).slice(1).map(row => row.trim())
        }
        expect(await states()).toEqual([expect.stringMatching(/^Online/)])

        await tailscale("down")
        await becomes(false)
        expect(await states()).toEqual([
          expect.stringMatching(/^Offline.*Now/s),
          expect.stringMatching(/^Online/)
        ])

        await tailscale("up")
        await becomes(true)
        expect(await states()).toEqual([
          expect.stringMatching(/^Online.*Now/s),
          expect.stringMatching(/^Offline/),
          expect.stringMatching(/^Online/)
        ])
      })
      await app.stop()
      await network.headscale.nodes.delete(
        (await network.machine("commuter")).id
      )
      await rm(directory, { recursive: true })
    },
    TIMEOUT
  )

  test(
    "a directory that cannot be written to is named",
    async () => {
      const { network } = await useStack()
      const app = await startApp({
        ...network.env,
        PANESCALE_DATA_DIR: "/proc/panescale"
      })

      await withPage("no place for the history", app.url, async page => {
        await page.goto("/headscale/settings")
        await page.getByRole("switch", { name: "Uptime history" }).click()
        await page.getByText("cannot write to /proc/panescale").waitFor()
      })
      await app.stop()
    },
    TIMEOUT
  )
})
