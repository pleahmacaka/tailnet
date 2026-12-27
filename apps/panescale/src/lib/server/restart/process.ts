import { spawn } from "node:child_process"

export interface CommandResult {
  /** Null when the program does not exist or was killed. */
  code: number | null
  output: string
}

const LIMIT = 60_000

/**
 * Runs a program to its end and collects what it printed.
 *
 * It waits for the exit, not for the output to close: a restart command may
 * leave the server running in the background with the same output open.
 */
export function run(file: string, args: string[]): Promise<CommandResult> {
  return new Promise(resolve => {
    const child = spawn(file, args, {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: LIMIT
    })
    let output = ""
    const finish = (code: number | null) => {
      child.stdout.destroy()
      child.stderr.destroy()
      resolve({ code, output: clean(output) })
    }

    child.stdout.on("data", chunk => {
      output += chunk
    })
    child.stderr.on("data", chunk => {
      output += chunk
    })
    child.on("error", error => {
      output += error.message
      finish(null)
    })
    // what was printed last can arrive just after the exit
    child.on("exit", code => setTimeout(finish, 50, code))
  })
}

const ESCAPE = String.fromCharCode(27)

/** Drops colours and keeps the end, where the reason is. */
export function clean(output: string): string {
  return output
    .replaceAll(new RegExp(`${ESCAPE}\\[[0-9;]*m`, "g"), "")
    .replaceAll("\r", "")
    .trim()
    .slice(-2000)
}
