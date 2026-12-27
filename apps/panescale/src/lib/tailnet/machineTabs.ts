import type { Tabs } from "../tabs.ts"
import type { Attention } from "./machines.ts"

export type MachineTab = "overview" | "uptime" | "settings"

const OVERVIEW = { key: "overview", label: "Overview" } as const
const UPTIME = { key: "uptime", label: "Uptime" } as const
const SETTINGS = { key: "settings", label: "Settings" } as const

/** The tabs of a machine's page. Uptime needs its history to be switched on. */
export function machineTabs(hasUptime: boolean): Tabs<MachineTab> {
  return hasUptime ? [OVERVIEW, UPTIME, SETTINGS] : [OVERVIEW, SETTINGS]
}

/** Where a machine is given what it asks for, if that is on one of its tabs. */
export const SOLVED_ON: Partial<Record<Attention["kind"], MachineTab>> = {
  routes: "overview",
  expired: "settings",
  expiring: "settings"
}
