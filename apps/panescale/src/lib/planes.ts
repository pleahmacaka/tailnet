import type { ControlHealth, ControlPlaneKind } from "@tailnet/core"

/** What every screen may show about a configured control plane. */
export interface PlaneView {
  kind: ControlPlaneKind
  label: string
  /** The server's address, or the tailnet's name. */
  target: string
  health: ControlHealth
}

/** In the order the menu has them. */
export const PLANE_KINDS = ["headscale", "tailscale"] as const

export const PLANE_LABELS: Record<ControlPlaneKind, string> = {
  headscale: "Headscale",
  tailscale: "Tailscale"
}

export function isPlaneKind(value: string): value is ControlPlaneKind {
  return value in PLANE_LABELS
}
