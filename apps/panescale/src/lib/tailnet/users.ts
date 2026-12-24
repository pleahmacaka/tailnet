import type { ControlPlaneKind, TailnetNode, TailnetUser } from "@tailnet/core"
import type { HeadscaleUser } from "@tailnet/headscale"
import type { TailscaleUser } from "@tailnet/tailscale"
import { realDate } from "./format.ts"
import { personLabel } from "./people.ts"

export interface UserView {
  id: string
  name: string
  /** What to call them, see {@link personLabel}. */
  label: string
  email: string
  picture: string
  createdAt: string | null
  machineCount: number
  /** Where a Headscale user came from. Empty for one created by hand. */
  provider: string
  /** Everything below is empty on Headscale, which has no such thing. */
  role: string
  status: string
  lastSeen: string | null
  connected: boolean
  /** Only here because a machine was shared with them. */
  shared: boolean
}

/** What the card of one person shows. */
export interface PersonCardData {
  /** `null` for someone from another tailnet, and see `isReadable`. */
  user: UserView | null
  /** `false` when the key PaneScale uses may not read users at all. */
  isReadable: boolean
  machines: {
    id: string
    name: string
    online: boolean
    lastSeen: string | null
  }[]
}

export const ROLES: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  "it-admin": "IT admin",
  "network-admin": "Network admin",
  "billing-admin": "Billing admin",
  auditor: "Auditor",
  member: "Member"
}

/** The roles that can be handed out. Ownership moves in Tailscale's console. */
export const ASSIGNABLE_ROLES = Object.keys(ROLES).filter(
  role => role !== "owner"
)

export const STATUSES: Record<string, string> = {
  active: "Active",
  idle: "Idle",
  suspended: "Suspended",
  "needs-approval": "Waiting for approval",
  "over-billing-limit": "Over the billing limit"
}

function countMachines(nodes: TailnetNode[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { owner } of nodes) {
    if (owner) counts.set(owner.name, (counts.get(owner.name) ?? 0) + 1)
  }

  return counts
}

function toPlaneFields(user: TailnetUser, kind: ControlPlaneKind) {
  if (kind === "headscale") {
    return {
      provider: (user.raw as HeadscaleUser).provider,
      role: "",
      status: "",
      lastSeen: null,
      connected: false,
      shared: false
    }
  }

  const raw = user.raw as TailscaleUser

  return {
    provider: "",
    role: raw.role,
    status: raw.status,
    lastSeen: realDate(raw.lastSeen),
    connected: raw.currentlyConnected,
    shared: raw.type === "shared"
  }
}

export function toUserViews(
  users: TailnetUser[],
  nodes: TailnetNode[],
  kind: ControlPlaneKind
): UserView[] {
  // Tailscale devices name their owner by login only, so count by name
  const counts = countMachines(nodes)

  return users
    .map(user => ({
      id: user.id,
      name: user.name,
      label: personLabel(user.name, user.displayName),
      email: user.email,
      picture: user.profilePicUrl,
      createdAt: realDate(user.createdAt),
      machineCount: counts.get(user.name) ?? 0,
      ...toPlaneFields(user, kind)
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

/** Two letters for people without a picture. */
export function initials(label: string): string {
  const words = label.split(/[\s._-]+/).filter(Boolean)
  const [first = "", second = ""] = words
  const letters = second ? first.slice(0, 1) + second.slice(0, 1) : first

  return letters.slice(0, 2).toUpperCase()
}
