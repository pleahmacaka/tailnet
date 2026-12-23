import type { ControlPlaneKind } from "@tailnet/core"

export interface JoinTarget {
  kind: ControlPlaneKind
  /** The address machines reach Headscale at. Tailscale needs none. */
  loginServer: string
  /** Tailscale lets an OAuth client create auth keys for tags only. */
  needsTags: boolean
}

/** The command that joins a machine, with or without an auth key. */
export function joinCommand(target: JoinTarget, authKey?: string): string {
  return [
    "tailscale up",
    target.kind === "headscale" && `--login-server ${target.loginServer}`,
    authKey && `--authkey ${authKey}`
  ]
    .filter(Boolean)
    .join(" ")
}

/** Whether an address only means something on the machine PaneScale runs on. */
export function isLocalAddress(address: string): boolean {
  try {
    const { hostname } = new URL(address)

    return (
      hostname === "localhost" ||
      hostname === "[::1]" ||
      hostname === "0.0.0.0" ||
      hostname.startsWith("127.") ||
      !/[.:]/.test(hostname)
    )
  } catch {
    return false
  }
}
