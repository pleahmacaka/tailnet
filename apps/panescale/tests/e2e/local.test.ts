import { expect, test } from "bun:test"
import { join } from "node:path"
import { toast, withPage } from "./harness/browser.ts"
import { flow, startApp, suite, until, useStack } from "./harness/index.ts"

const TIMEOUT = 60_000

/** Stands in front of a daemon and refuses what `refuses` picks. */
function guardDaemon(
  socket: string,
  target: string,
  refuses: (request: Request) => boolean | Promise<boolean>
) {
  return Bun.serve({
    unix: socket,
    async fetch(request) {
      if (await refuses(request)) {
        return new Response("access denied", { status: 403 })
      }
      const { pathname, search } = new URL(request.url)

      return fetch(`http://local-tailscaled.sock${pathname}${search}`, {
        unix: target
      })
    }
  })
}

suite("this machine", () => {
  flow("shows the daemon and finds it in Headscale", async context => {
    const { page, network } = context
    const machine = await network.machine("laptop")
    await page.goto("/local")

    await page.getByRole("heading", { name: "laptop" }).waitFor()
    await page.getByText("Connected", { exact: true }).waitFor()
    for (const address of machine.addresses) {
      await page.getByText(address, { exact: true }).first().waitFor()
    }

    const link = page.getByRole("link", { name: "Open in Headscale" })
    expect(await link.getAttribute("href")).toBe(
      `/headscale/machines/${machine.id}`
    )
  })

  flow("a switch changes one preference and no other", async context => {
    const { page, network } = context
    const { daemon } = network.node("laptop")
    await page.goto("/local")

    // the open page still believes these are off
    await daemon.prefs.edit({ shieldsUp: true })

    await page.getByRole("switch", { name: "Accept routes" }).click()
    await toast(page, "Accept routes is on")

    const prefs = await daemon.prefs.fetch()
    expect(prefs.routeAll).toBe(true)
    expect(prefs.shieldsUp).toBe(true)

    // and the page has caught up with the daemon
    const shields = page.getByRole("switch", { name: "Block incoming" })
    expect(await shields.getAttribute("aria-checked")).toBe("true")

    await daemon.prefs.edit({ shieldsUp: false, routeAll: false })
  })

  flow("routes, their approval and the exit node", async context => {
    const { page, network } = context
    const { daemon } = network.node("laptop")
    const router = await network.machine("router")
    await network.headscale.nodes.setRoutes(router.id, ["0.0.0.0/0", "::/0"])
    await until(
      async () =>
        Object.values((await daemon.status()).peer ?? {}).some(
          peer => peer.exitNodeOption
        ),
      "laptop never heard of the exit node"
    )

    await page.goto("/local")
    const picker = page.getByRole("combobox", { name: "Exit node" })
    await picker.selectOption({ label: "router" })
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await toast(page, "now leaves through the exit node")
    expect((await daemon.prefs.fetch()).exitNodeId).toBe(router.id)

    await picker.selectOption({ label: "None, connect directly" })
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await toast(page, "leaves directly again")
    expect((await daemon.prefs.fetch()).exitNodeId).toBe("")

    const subnet = page.getByRole("textbox", { name: "Subnet to advertise" })
    await subnet.fill("172.20.1.5/24")
    await subnet.press("Enter")
    await page.getByRole("alert").getByText("address inside a subnet").waitFor()

    await subnet.fill("172.20.1.0/24")
    await subnet.press("Enter")
    await toast(page, "Advertising 172.20.1.0/24")
    await page.getByText("Waiting for approval", { exact: true }).waitFor()

    const laptop = await network.machine("laptop")
    await until(
      async () =>
        (await network.machine("laptop")).advertisedRoutes.includes(
          "172.20.1.0/24"
        ),
      "Headscale never heard of the subnet"
    )
    await network.headscale.nodes.setRoutes(laptop.id, ["172.20.1.0/24"])
    await until(
      async () =>
        (await daemon.status()).self.allowedIps?.includes("172.20.1.0/24") ??
        false,
      "laptop never heard of the approval"
    )
    await page.reload()
    await page.getByText("Approved", { exact: true }).waitFor()

    // offering an exit node must not drop the subnet
    await page.getByRole("switch", { name: "Exit node", exact: true }).click()
    await toast(page, "Offered as an exit node")
    expect((await daemon.prefs.fetch()).advertiseRoutes?.toSorted()).toEqual([
      "0.0.0.0/0",
      "172.20.1.0/24",
      "::/0"
    ])

    await daemon.prefs.edit({ advertiseRoutes: [] })
  })

  flow("a ping says how the peer was reached", async ({ page }) => {
    await page.goto("/local")
    await page.getByRole("button", { name: "Ping db" }).click()
    await toast(page, /db answered in \d+ ms, (directly at|through relay)/)
  })
})

suite("this machine, elsewhere", () => {
  test(
    "disconnecting, connecting and logging out",
    async () => {
      const { network } = await useStack()
      const { socket, daemon } = await network.join("spare", { user: "bob" })
      const app = await startApp({
        ...network.env,
        TAILSCALE_LOCALAPI_SOCKET: socket
      })
      const state = async () => (await daemon.status(false)).backendState

      await withPage("log out", app.url, async page => {
        await page.goto("/local")
        await page.getByRole("button", { name: "Disconnect" }).click()
        const dialog = page.getByRole("dialog", { name: "Disconnect" })
        await dialog.getByRole("button", { name: "Disconnect" }).click()
        await until(
          async () => (await state()) === "Stopped",
          "still connected"
        )

        await page.getByRole("button", { name: "Connect", exact: true }).click()
        await until(
          async () => (await state()) === "Running",
          "did not reconnect"
        )

        await page.reload()
        await page.getByRole("button", { name: "Log out" }).click()
        const sure = page.getByRole("dialog", { name: "Log out" })
        await sure.getByRole("button", { name: "Log out" }).click()
        await until(
          async () => (await state()) === "NeedsLogin",
          "still logged in"
        )

        await page.reload()
        await page.getByText("Logged out", { exact: true }).waitFor()
        await page.getByRole("button", { name: "Get a login link" }).click()
        const link = page.getByRole("link", { name: "Open the login link" })
        // logging out points the daemon back at Tailscale, the form must not
        expect(await link.getAttribute("href")).toStartWith(
          `${network.url}/register/`
        )
      })
      await app.stop()
    },
    TIMEOUT
  )

  test(
    "a daemon that refuses changes comes with the fix",
    async () => {
      const { network } = await useStack()
      const socket = join(network.directory, "refusing.sock")
      // what tailscaled answers an account that is neither root nor operator
      const guard = guardDaemon(
        socket,
        network.node("laptop").socket,
        ({ method, url }) => method !== "GET" || url.includes("/profiles/")
      )
      const app = await startApp({
        ...network.env,
        TAILSCALE_LOCALAPI_SOCKET: socket
      })

      await withPage("read only", app.url, async page => {
        await page.goto("/local")
        await page.getByText("tailscale set --operator").first().waitFor()
        const toggle = page.getByRole("switch", { name: "Accept routes" })
        expect(await toggle.isDisabled()).toBe(true)
        expect(await page.getByText("Danger zone").count()).toBe(0)
      })
      await app.stop()
      await guard.stop(true)
    },
    TIMEOUT
  )

  test(
    "a switch shows that it is saving, and goes back when that fails",
    async () => {
      const { network } = await useStack()
      const socket = join(network.directory, "slow.sock")
      const guard = guardDaemon(
        socket,
        network.node("laptop").socket,
        async ({ method }) => {
          if (method === "GET") return false
          await Bun.sleep(1000)

          return true
        }
      )
      const app = await startApp({
        ...network.env,
        TAILSCALE_LOCALAPI_SOCKET: socket
      })

      await withPage("failing switch", app.url, async page => {
        await page.goto("/local")
        const toggle = page.getByRole("switch", { name: "Accept routes" })
        await toggle.click()
        await page.getByText("Saving", { exact: true }).waitFor()
        expect(await toggle.getAttribute("aria-checked")).toBe("true")

        await page
          .getByRole("alert")
          .getByText("does not take changes")
          .first()
          .waitFor()
        expect(await toggle.getAttribute("aria-checked")).toBe("false")
      })
      await app.stop()
      await guard.stop(true)
    },
    TIMEOUT
  )

  test(
    "without a daemon it explains itself",
    async () => {
      const app = await startApp({})

      await withPage("no daemon", app.url, async page => {
        await page.goto("/local")
        await page
          .getByRole("heading", { name: "No Tailscale daemon here" })
          .waitFor()
      })
      await app.stop()
    },
    TIMEOUT
  )
})
