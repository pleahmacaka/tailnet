import { describe, test } from "bun:test"
import type { Page } from "playwright-core"
import { type App, startApp, startTailscale } from "./app.ts"
import {
  findChromium,
  PASSWORDS,
  type PageOptions,
  withPage
} from "./browser.ts"
import { Network } from "./network.ts"

export { startApp } from "./app.ts"
export { until } from "./process.ts"

const TIMEOUT = 60_000

const missing = [
  ...["headscale", "tailscaled", "tailscale"].filter(name => !Bun.which(name)),
  ...(findChromium() ? [] : ["chromium (run `bun run e2e:browser`)"])
]

/** Why the flows cannot run here, or an empty string when they can. */
export const skipReason = missing.length
  ? `End-to-end tests skipped, not found: ${missing.join(", ")}`
  : ""

/** `describe`, unless the machine lacks something the flows need. */
export const suite = skipReason ? describe.skip : describe

export interface Stack {
  network: Network
  /** PaneScale with both control planes, on the machine called laptop. */
  app: App
}

let stack: Promise<Stack> | undefined

async function start(): Promise<Stack> {
  const network = await Network.start()
  await network.join("laptop", { user: "alice" })
  await Promise.all([
    network.join("phone", { user: "bob" }),
    network.join("db", { tags: ["tag:server"] }),
    network.join("router", {
      user: "alice",
      routes: ["10.0.0.0/24", "192.168.50.0/24", "0.0.0.0/0", "::/0"]
    })
  ])

  return {
    network,
    app: await startApp({
      ...network.env,
      ...startTailscale(),
      PANESCALE_PASSWORD: PASSWORDS.admin,
      PANESCALE_VIEWER_PASSWORD: PASSWORDS.viewer,
      TAILSCALE_LOCALAPI_SOCKET: network.node("laptop").socket
    })
  }
}

/** The servers most flows share. The first flow that needs them starts them. */
export function useStack(): Promise<Stack> {
  stack ??= start()

  return stack
}

export async function removeStack() {
  // a stack that failed to start has nothing to remove
  await (await stack?.catch(() => undefined))?.network.remove()
}

/**
 * One flow through the interface, in a browser of its own. It is signed in
 * with full access unless `options` say otherwise.
 */
export function flow(
  name: string,
  work: (context: Stack & { page: Page }) => Promise<void>,
  options: PageOptions = {}
) {
  test(
    name,
    async () => {
      const shared = await useStack()
      await withPage(name, shared.app.url, page => work({ ...shared, page }), {
        as: "admin",
        ...options
      })
    },
    TIMEOUT
  )
}
