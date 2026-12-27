import { configTestProblem } from "./configtest.ts"
import { run } from "./process.ts"
import type { Restarter } from "./restarter.ts"

export function systemdRestarter(unit: string, configPath: string): Restarter {
  return {
    label: `systemctl restart ${unit}`,

    async restart() {
      const { code, output } = await run("systemctl", ["restart", unit])
      if (code !== 0) throw new Error(output || `systemctl exited with ${code}`)
    },

    async configTest() {
      return configTestProblem(
        await run("headscale", ["--config", configPath, "configtest"])
      )
    },

    async startedAt() {
      const { code, output } = await run("systemctl", [
        "show",
        unit,
        "--property=ExecMainStartTimestamp",
        "--timestamp=unix",
        "--value"
      ])
      const seconds = Number(output.replace("@", ""))

      return code === 0 && seconds > 0 ? new Date(seconds * 1000) : null
    }
  }
}
