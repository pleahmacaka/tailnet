import type { CommandResult } from "./process.ts"

/**
 * What `headscale configtest` has against the config, or null when it passed
 * or never ran.
 */
export function configTestProblem(result: CommandResult): string | null {
  // 126 and 127 are the shell's and Docker's codes for a missing program
  if (result.code === null || [0, 126, 127].includes(result.code)) return null

  const lines = result.output.split("\n").map(line => line.trim())
  const reason = lines.findLast(line => /^Error: |\bFTL\b/.test(line))

  return (reason ?? lines.at(-1) ?? "")
    .replace(/^.*\bFTL\b\s*/, "")
    .replace(/^Error: /, "")
    .replace(/^configuration error: (?:loading configuration: )?/, "")
}
