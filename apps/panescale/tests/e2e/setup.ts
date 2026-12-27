import { afterAll } from "bun:test"
import { closeBrowser } from "./harness/browser.ts"
import { removeStack, skipReason } from "./harness/index.ts"
import { stopAll } from "./harness/process.ts"

if (skipReason && process.env.E2E_REQUIRED) throw new Error(skipReason)
if (skipReason) console.warn(skipReason)

afterAll(async () => {
  await closeBrowser()
  await stopAll()
  await removeStack()
})
