import { existsSync } from "node:fs"
import { join } from "node:path"
import { type Browser, chromium, type Page } from "playwright-core"
import { OUTPUT } from "./process.ts"

/** The first Chromium there is: the one asked for, Playwright's, the image's. */
export function findChromium(): string | undefined {
  const { E2E_CHROMIUM, PLAYWRIGHT_BROWSERS_PATH } = process.env

  return [
    E2E_CHROMIUM,
    chromium.executablePath(),
    PLAYWRIGHT_BROWSERS_PATH && join(PLAYWRIGHT_BROWSERS_PATH, "chromium")
  ].find((path): path is string => Boolean(path && existsSync(path)))
}

let browser: Promise<Browser> | undefined

function launch() {
  browser ??= chromium.launch({ executablePath: findChromium() })

  return browser
}

export async function closeBrowser() {
  await (await browser)?.close()
}

/** What the shared PaneScale is started with. */
export const PASSWORDS = {
  admin: "an-admin-password",
  viewer: "a-viewer-password"
}

export interface PageOptions {
  /** Signs in before the flow starts. Leave out to arrive signed out. */
  as?: keyof typeof PASSWORDS
  viewport?: { width: number; height: number }
  colorScheme?: "light" | "dark"
}

/**
 * Gives `work` a fresh page. Fails on script errors too, and keeps a
 * screenshot of the page when anything went wrong.
 */
export async function withPage(
  name: string,
  baseURL: string,
  work: (page: Page) => Promise<void>,
  { as: role, ...options }: PageOptions = {}
) {
  const context = await (await launch()).newContext({
    baseURL,
    viewport: { width: 1280, height: 800 },
    ...options
  })
  context.setDefaultTimeout(10_000)

  if (role) {
    const answer = await context.request.post("/login?/password", {
      form: { password: PASSWORDS[role] },
      headers: { origin: baseURL }
    })
    if (!answer.ok()) throw new Error(`Signing in gave ${answer.status()}`)
  }

  const page = await context.newPage()
  const problems: string[] = []
  page.on("pageerror", error => problems.push(error.message))
  page.on("console", message => {
    // a refused form is reported by the browser as well as by the page
    if (message.text().startsWith("Failed to load resource")) return
    if (message.type() === "error") problems.push(message.text())
  })

  try {
    await work(page)
    if (problems.length) {
      throw new Error(`Errors in the browser console:\n${problems.join("\n")}`)
    }
  } catch (error) {
    const file = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")
    await page.screenshot({
      path: join(OUTPUT, `${file}.png`),
      fullPage: true
    })
    throw error
  } finally {
    await context.close()
  }
}

/** Waits for the note that says how a form went. */
export const toast = (page: Page, text: string | RegExp) =>
  page.getByRole("status").getByText(text).first().waitFor()
