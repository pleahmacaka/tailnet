import type { ControlHealth, ControlPlaneKind } from "@tailnet/core"

/** What every screen may show about a configured control plane. */
export interface PlaneView {
  kind: ControlPlaneKind
  label: string
  /** The server's address, or the tailnet's name. */
  target: string
  health: ControlHealth
  /** Whether the uptime history is switched on, and with it its page. */
  hasUptime: boolean
}

export const PLANE_LABELS: Record<ControlPlaneKind, string> = {
  headscale: "Headscale",
  tailscale: "Tailscale"
}

export const PLANE_SUMMARIES: Record<ControlPlaneKind, string> = {
  headscale: "Self-hosted control server",
  tailscale: "Hosted by Tailscale"
}

export function isPlaneKind(value: string): value is ControlPlaneKind {
  return value in PLANE_LABELS
}
