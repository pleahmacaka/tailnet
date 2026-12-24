import type { ControlPlaneKind } from "@tailnet/core"
import type { Prefs } from "@tailnet/tailscaled"

export type SwitchField =
  "corpDns" | "routeAll" | "shieldsUp" | "runSsh" | "exitNodeAllowLanAccess"

export interface PrefSwitch {
  field: SwitchField
  label: string
  hint: string
  /** What turning it on breaks, for one that has to be asked about first. */
  breaks?: string
}

export const PREF_SWITCHES: PrefSwitch[] = [
  {
    field: "corpDns",
    label: "Use the tailnet's DNS",
    hint: "Resolve machine names and the tailnet's nameservers on this machine"
  },
  {
    field: "routeAll",
    label: "Accept routes",
    hint: "Reach the subnets that other machines route"
  },
  {
    field: "shieldsUp",
    label: "Block incoming connections",
    hint: "Nobody on the tailnet can connect to this machine, whatever the policy says",
    breaks:
      "Open connections to this machine drop. If you reach PaneScale over the tailnet, you lose this page too, and only someone at the machine can undo it."
  },
  {
    field: "runSsh",
    label: "Tailscale SSH",
    hint: "Let the people your policy names open a shell on this machine"
  }
]

/** Sits with the exit node, because it does nothing without one. */
export const LAN_SWITCH: PrefSwitch = {
  field: "exitNodeAllowLanAccess",
  label: "Keep the local network reachable",
  hint: "Otherwise printers and other machines nearby go through the exit node too"
}

export function isSwitchField(value: string): value is SwitchField {
  return [...PREF_SWITCHES, LAN_SWITCH].some(({ field }) => field === value)
}

export function switchValues(prefs: Prefs): Record<SwitchField, boolean> {
  return {
    corpDns: prefs.corpDns,
    routeAll: prefs.routeAll,
    shieldsUp: prefs.shieldsUp,
    runSsh: prefs.runSsh,
    exitNodeAllowLanAccess: prefs.exitNodeAllowLanAccess
  }
}

/** What a daemon uses until it is told otherwise. */
export const TAILSCALE_CONTROL_URL = "https://controlplane.tailscale.com"

const TAILSCALE_HOSTS = ["controlplane.tailscale.com", "login.tailscale.com"]

/** Which kind of server a daemon with this control URL answers to. */
export function controlKind(controlUrl: string): ControlPlaneKind {
  if (!controlUrl) return "tailscale"

  return URL.canParse(controlUrl) &&
    TAILSCALE_HOSTS.includes(new URL(controlUrl).hostname)
    ? "tailscale"
    : "headscale"
}
