import { execFileSync } from "node:child_process"
import {
  AccessDeniedError,
  DaemonTimeoutError,
  type PingResult,
  Tailscaled
} from "@tailnet/tailscaled"
import { FormError } from "./errors.ts"

export const daemon = new Tailscaled()

// a ping without an answer lasts as long as the client waits
const impatient = new Tailscaled({ timeout: 5000 })

/** Pings a peer. `null` means that it did not answer. */
export async function ping(ip: string): Promise<PingResult | null> {
  try {
    return await impatient.ping(ip)
  } catch (error) {
    if (error instanceof DaemonTimeoutError) return null

    throw error
  }
}

/** The account PaneScale runs as, which decides what the daemon lets it do. */
function readAccount(): string | null {
  try {
    // Bun's userInfo() repeats $USER, which a service often runs without
    return execFileSync("id", ["-un"], { stdio: "pipe" }).toString().trim()
  } catch {
    // a container's user often has no name at all
    return null
  }
}

const account = readAccount()

/** What to run so the daemon takes changes from PaneScale. */
export function operatorHelp() {
  return {
    account: account ?? `the user with id ${process.getuid?.()}`,
    command: account ? `sudo tailscale set --operator=${account}` : null
  }
}

/** Changes the daemon, and explains the fix when it refuses to be changed. */
export async function change<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (!(error instanceof AccessDeniedError)) throw error

    const { account: name, command } = operatorHelp()

    throw new FormError(
      `The daemon does not take changes from ${name}.${command ? ` Allow it with ${command}` : ""}`
    )
  }
}
