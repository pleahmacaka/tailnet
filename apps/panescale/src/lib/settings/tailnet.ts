import type { TailnetSettings, TailnetSettingsPatch } from "@tailnet/tailscale"

/** The settings the page can change, with null for what it cannot see. */
export interface TailnetForm {
  devicesApprovalOn: boolean | null
  devicesKeyDurationDays: number | null
  devicesAutoUpdatesOn: boolean | null
  usersApprovalOn: boolean | null
  usersRoleAllowedToJoinExternalTailnets: ExternalRole | null
  adminConsoleSessionTimeoutMinutes: number | null
  httpsEnabled: boolean | null
  networkFlowLoggingOn: boolean | null
  postureIdentityCollectionOn: boolean | null
}

type ExternalRole = "none" | "admin" | "member"

const ROLES: ExternalRole[] = ["none", "admin", "member"]

export const KEY_DAYS = { min: 1, max: 180 }

export const SESSION_MINUTES = { min: 0, max: 43_200 }

/**
 * Tailscale leaves out, or answers null for, whatever the plan or the token
 * does not cover. That is not the same as off, so it stays null here.
 */
export function toTailnetForm(settings: TailnetSettings): TailnetForm {
  return {
    devicesApprovalOn: settings.devicesApprovalOn ?? null,
    devicesKeyDurationDays: settings.devicesKeyDurationDays ?? null,
    devicesAutoUpdatesOn: settings.devicesAutoUpdatesOn ?? null,
    usersApprovalOn: settings.usersApprovalOn ?? null,
    usersRoleAllowedToJoinExternalTailnets:
      settings.usersRoleAllowedToJoinExternalTailnets ?? null,
    adminConsoleSessionTimeoutMinutes:
      settings.adminConsoleSessionTimeoutMinutes ?? null,
    httpsEnabled: settings.httpsEnabled ?? null,
    networkFlowLoggingOn: settings.networkFlowLoggingOn ?? null,
    postureIdentityCollectionOn: settings.postureIdentityCollectionOn ?? null
  }
}

const isWithin = (value: unknown, { min, max }: { min: number; max: number }) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max

/** What is wrong with a value, or null when Tailscale would take it. */
function problemWith(name: keyof TailnetForm, value: unknown): string | null {
  switch (name) {
    case "devicesKeyDurationDays":
      return isWithin(value, KEY_DAYS)
        ? null
        : "Machine keys last between 1 and 180 whole days"
    case "adminConsoleSessionTimeoutMinutes":
      return isWithin(value, SESSION_MINUTES)
        ? null
        : "The session timeout is between 0 and 43200 whole minutes"
    case "usersRoleAllowedToJoinExternalTailnets":
      return ROLES.includes(value as ExternalRole) ? null : "Pick a role"
    default:
      return typeof value === "boolean" ? null : `Missing ${name}`
  }
}

export type SettingsChange =
  { patch: TailnetSettingsPatch } | { problem: string }

/** Only what someone changed, so other people's changes are left alone. */
export function settingsPatch(
  base: Partial<TailnetForm>,
  draft: Partial<TailnetForm>
): SettingsChange {
  const names = Object.keys(toTailnetForm({})) as (keyof TailnetForm)[]
  const changed = names.filter(
    name => (base[name] ?? null) !== null && draft[name] !== base[name]
  )

  for (const name of changed) {
    const problem = problemWith(name, draft[name])
    if (problem) return { problem }
  }
  if (!changed.length) return { problem: "There is nothing to change" }

  return {
    patch: Object.fromEntries(changed.map(name => [name, draft[name]]))
  }
}
