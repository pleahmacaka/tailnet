import { configTestProblem } from "./configtest.ts"
import { run } from "./process.ts"
import type { Restarter } from "./restarter.ts"

export function commandRestarter(
  command: string,
  configPath: string
): Restarter {
  return {
    // the command itself can hold a token, and every page says how it restarts
    label: "the command in HEADSCALE_RESTART",

    async restart() {
      const { code, output } = await run("/bin/sh", ["-c", command])
      if (code !== 0) {
        throw new Error(output || `The restart command exited with ${code}`)
      }
    },

    async configTest() {
      return configTestProblem(
        await run("headscale", ["--config", configPath, "configtest"])
      )
    },

    async startedAt() {
      return null
    }
  }
}
