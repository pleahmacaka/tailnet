import type { TailnetNode } from "@tailnet/core"

const EXIT_ROUTES = ["0.0.0.0/0", "::/0"]

export type RouteState =
  /** Advertised, but not approved. */
  | "waiting"
  /** Approved and advertised, on a control plane that says no more. */
  | "approved"
  /** Carrying traffic right now. */
  | "serving"
  /** Approved, while another machine or none carries the traffic. */
  | "standby"
  /** Approved, but the machine no longer advertises it. */
  | "withdrawn"

export interface RouteView {
  /** The prefix, or `exit` for both exit routes together. */
  key: string
  prefixes: string[]
  isExit: boolean
  approved: boolean
  state: RouteState
  /** Who carries the traffic while this machine is on standby. */
  servedBy: { id: string; name: string } | null
}

export function isExitRoute(route: string): boolean {
  return EXIT_ROUTES.includes(route)
}

type RouteNode = Pick<
  TailnetNode,
  "advertisedRoutes" | "enabledRoutes" | "online"
>

export interface Serving {
  /** The routes this machine carries traffic for. */
  routes: string[]
  /** Who carries the traffic for each prefix across the tailnet. */
  servers: Map<string, { id: string; name: string }>
}

function toState(
  node: RouteNode,
  prefixes: string[],
  approved: boolean,
  serving: Serving | null
): RouteState {
  if (!prefixes.some(route => node.advertisedRoutes.includes(route))) {
    return "withdrawn"
  }
  if (!approved) return "waiting"
  if (!serving) return "approved"

  // Headscale lists an exit node as serving even while it is switched off
  const active = prefixes.some(route => serving.routes.includes(route))

  return active && node.online ? "serving" : "standby"
}

function toView(
  node: RouteNode,
  key: string,
  known: string[],
  serving: Serving | null
): RouteView {
  const advertised = known.filter(route =>
    node.advertisedRoutes.includes(route)
  )
  const prefixes = advertised.length ? advertised : known
  const approved = prefixes.every(route => node.enabledRoutes.includes(route))
  const state = toState(node, prefixes, approved, serving)

  return {
    key,
    prefixes,
    isExit: key === "exit",
    approved,
    state,
    servedBy: state === "standby" ? (serving?.servers.get(key) ?? null) : null
  }
}

/**
 * Turns advertised and approved prefixes into one row per decision. The two
 * exit routes are a single one, because a machine is an exit node or it is not.
 *
 * @param serving - `null` when the control plane does not report it.
 */
export function toRouteViews(
  node: RouteNode,
  serving: Serving | null
): RouteView[] {
  const known = new Set([...node.advertisedRoutes, ...node.enabledRoutes])
  const exits = EXIT_ROUTES.filter(route => known.has(route))
  const subnets = [...known].filter(route => !isExitRoute(route)).sort()

  return [
    ...(exits.length ? [toView(node, "exit", exits, serving)] : []),
    ...subnets.map(route => toView(node, route, [route], serving))
  ]
}

/** The approved set after switching some routes on or off. */
export function withRoutes(
  enabled: string[],
  changed: string[],
  approve: boolean
): string[] {
  const next = new Set(enabled)
  for (const route of changed) {
    if (approve) next.add(route)
    else next.delete(route)
  }

  return [...next]
}
