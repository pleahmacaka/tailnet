import Gauge from "@lucide/svelte/icons/gauge"
import Globe from "@lucide/svelte/icons/globe"
import KeyRound from "@lucide/svelte/icons/key-round"
import Server from "@lucide/svelte/icons/server"
import Settings from "@lucide/svelte/icons/settings"
import Shield from "@lucide/svelte/icons/shield"
import Users from "@lucide/svelte/icons/users"
import type { ControlPlaneKind } from "@tailnet/core"

/** The pages every control plane has, as the menu groups them. */
export const PAGE_GROUPS = [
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

/** Everything in the menu, from top to bottom. */
const MENU_ORDER = [
  "headscale",
  "tailscale",
  "local",
  ...PAGE_GROUPS.flatMap(({ pages }) => pages.map(({ path }) => path))
]

/** Whether going from one address to the other is a step down the menu. */
export function goesDown(from: string, to: string): boolean {
  const [, kind = "", path = "", ...rest] = from.split("/")
  const [, nextKind = "", nextPath = "", ...nextRest] = to.split("/")
  const step =
    MENU_ORDER.indexOf(nextKind) - MENU_ORDER.indexOf(kind) ||
    MENU_ORDER.indexOf(nextPath) - MENU_ORDER.indexOf(path)

  return step ? step > 0 : nextRest.length >= rest.length
}

/** The page below the control plane that a route shows, "" for the overview. */
export function sectionOf(routeId: string | null): string {
  return routeId?.split("/")[3] ?? ""
}

export function pageHref(kind: ControlPlaneKind, path: string): string {
  return path ? `/${kind}/${path}` : `/${kind}`
}

/** Where to give the key of a server that is not open yet, to land on it. */
export function addHref(kind: ControlPlaneKind, path: string): string {
  return `/login?${new URLSearchParams({ add: kind, next: pageHref(kind, path) })}`
}
