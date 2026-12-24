import Activity from "@lucide/svelte/icons/activity"
import Gauge from "@lucide/svelte/icons/gauge"
import Globe from "@lucide/svelte/icons/globe"
import KeyRound from "@lucide/svelte/icons/key-round"
import Server from "@lucide/svelte/icons/server"
import Settings from "@lucide/svelte/icons/settings"
import Shield from "@lucide/svelte/icons/shield"
import Users from "@lucide/svelte/icons/users"
import type { ControlPlaneKind } from "@tailnet/core"
import type { PlaneView } from "./planes.ts"

const UPTIME = { path: "uptime", label: "Uptime", icon: Activity }

/** The pages every control plane has, as the menu groups them. */
const PAGE_GROUPS = [
  {
    title: "Network",
    pages: [
      { path: "", label: "Overview", icon: Gauge },
      { path: "machines", label: "Machines", icon: Server },
      { path: "users", label: "Users", icon: Users },
      { path: "keys", label: "Keys", icon: KeyRound }
    ]
  },
  {
    title: "Configuration",
    pages: [
      { path: "access", label: "Access control", icon: Shield },
      { path: "dns", label: "DNS", icon: Globe },
      { path: "settings", label: "Settings", icon: Settings }
    ]
  }
]

/** The pages a control plane has with what is switched on for it. */
export function pageGroups({ hasUptime }: Pick<PlaneView, "hasUptime">) {
  if (!hasUptime) return PAGE_GROUPS

  return PAGE_GROUPS.map(group =>
    group.title === "Network"
      ? { ...group, pages: [...group.pages, UPTIME] }
      : group
  )
}

export function pageHref(kind: ControlPlaneKind, path: string): string {
  return path ? `/${kind}/${path}` : `/${kind}`
}
