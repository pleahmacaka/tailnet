import type { AuthKey, ControlPlaneKind, TailnetUser } from "@tailnet/core"
import type { HeadscaleApiKey } from "@tailnet/headscale"
import type { TailscaleUser } from "@tailnet/tailscale"
import { plural, realDate, timeAgo } from "./format.ts"
import { isSameApiKey, toKeyViews } from "./keys.ts"
import { writeMachineQuery } from "./machineQuery.ts"
import {
  type Attention,
  EXPIRY_WARNING_DAYS,
  type MachineView
} from "./machines.ts"
import { personLabel } from "./people.ts"

const DAY = 86_400_000

const MAX_EVENTS = 16

/** How many machines the first page lists. */
const ROSTER_SIZE = 8

export interface Share {
  connected: number
  total: number
}

export interface AttentionItem {
  id: string
  title: string
  reasons: Attention[]
  href: string
}

export interface Activity {
  id: string
  kind: "joined" | "offline" | "person" | "key" | "policy"
  /** What it happened to, and what happened, to be read as one sentence. */
  subject: string
  event: string
  at: string
  href: string
}

/** A machine in a single line. */
export type RosterEntry = Pick<
  MachineView,
  "id" | "name" | "online" | "os" | "lastSeen"
> & { address: string }

export interface Overview {
  machines: Share
  /** `null` for anything the key PaneScale uses may not read. */
  people: Share | null
  keys: { active: number; nextExpiry: string | null } | null
  routes: { approved: number; waiting: number; exitNodes: number }
  attention: AttentionItem[]
  /** Some of the machines, with those worth a look first. */
  roster: RosterEntry[]
  activity: Activity[]
}

export interface OverviewSources {
  kind: ControlPlaneKind
  machines: MachineView[]
  users: TailnetUser[] | null
  keys: AuthKey[] | null
  policyUpdatedAt: string | null
  /** Headscale's own API keys, and which of them this was asked with. */
  apiKeys?: HeadscaleApiKey[] | null
  ownKey?: { secret?: string; isServers: boolean }
  now?: number
}

/** The most pressing first. */
const URGENCY: Attention["kind"][] = [
  "expired",
  "copied",
  "approval",
  "routes",
  "expiring",
  "update"
]

const urgency = (item: AttentionItem) =>
  Math.min(...item.reasons.map(({ kind }) => URGENCY.indexOf(kind)))

/** Someone who only has a machine shared with them is not part of the tailnet. */
function members(users: TailnetUser[], kind: ControlPlaneKind) {
  return kind === "tailscale"
    ? users.filter(user => (user.raw as TailscaleUser).type !== "shared")
    : users
}

const labelOf = (user: TailnetUser) => personLabel(user.name, user.displayName)

function toAttentionItems(sources: OverviewSources, now: number) {
  const { kind, machines, users, apiKeys, ownKey } = sources
  const items: AttentionItem[] = machines
    .filter(machine => machine.attention.length > 0)
    .map(machine => ({
      id: `machine ${machine.id}`,
      title: machine.name,
      reasons: machine.attention,
      href: `/${kind}/machines/${machine.id}`
    }))

  if (kind === "tailscale") {
    for (const user of users ?? []) {
      if ((user.raw as TailscaleUser).status !== "needs-approval") continue

      items.push({
        id: `user ${user.id}`,
        title: labelOf(user),
        reasons: [{ kind: "approval", label: "Needs approval" }],
        href: `/${kind}/users`
      })
    }
  }

  const own = apiKeys?.find(key => isSameApiKey(key.prefix, ownKey?.secret))
  const expires = realDate(own?.expiration)
  if (expires && Date.parse(expires) - now <= EXPIRY_WARNING_DAYS * DAY) {
    items.push({
      id: "api key",
      title: ownKey?.isServers ? "API key of PaneScale" : "Your API key",
      reasons: [
        { kind: "expiring", label: `Expires ${timeAgo(expires, now)}` }
      ],
      href: `/${kind}/keys`
    })
  }

  return items.sort(
    (a, b) => urgency(a) - urgency(b) || a.title.localeCompare(b.title)
  )
}

/**
 * What went offline last, then what needs attention, then the rest. Those that
 * are offline get half of the places at most, as phones and laptops often are.
 */
function toRoster(machines: MachineView[]): RosterEntry[] {
  const seen = ({ lastSeen }: MachineView) => Date.parse(lastSeen ?? "") || 0
  const online = machines
    .filter(machine => machine.online)
    .sort((a, b) => Number(!a.attention.length) - Number(!b.attention.length))
  const offline = machines
    .filter(machine => !machine.online)
    .sort((a, b) => seen(b) - seen(a))
    .slice(0, Math.max(ROSTER_SIZE / 2, ROSTER_SIZE - online.length))

  return [...offline, ...online]
    .slice(0, ROSTER_SIZE)
    .map(({ id, name, online, os, lastSeen, addresses }) => ({
      id,
      name,
      online,
      os,
      lastSeen,
      address: addresses[0] ?? ""
    }))
}

/** How many of a kind in a row are listed one by one before they are counted. */
const RUN_LENGTHS: Record<Activity["kind"], number> = {
  joined: 4,
  offline: 4,
  person: 2,
  key: 1,
  policy: 1
}

/** Several in a row as one event, at the time and with the name of the last. */
function toRun(run: Activity[]): Activity[] {
  const [latest] = run
  if (!latest || run.length <= RUN_LENGTHS[latest.kind]) return run

  const { kind, event } = latest
  // one machine has a page of its own, several are only found in the list
  const href = latest.href.replace(/\/machines\/.+$/, "/machines")
  if (kind === "key") {
    return [
      { ...latest, subject: `${run.length} auth keys`, event: "created", href }
    ]
  }

  return [
    {
      ...latest,
      event: `and ${plural(run.length - 1, "other")} ${kind === "person" ? "were added" : event}`,
      href
    }
  ]
}

/** Folds what happened to many at once, so it leaves room for the rest. */
function foldRuns(events: Activity[]): Activity[] {
  const runs: Activity[][] = []
  for (const event of events) {
    const run = runs.at(-1)
    const last = run?.at(-1)
    const follows =
      last?.kind === event.kind &&
      Date.parse(last.at) - Date.parse(event.at) < DAY
    if (run && follows) run.push(event)
    else runs.push([event])
  }

  return runs.flatMap(toRun)
}

function toActivity(sources: OverviewSources, now: number): Activity[] {
  const { kind, machines, users, keys, policyUpdatedAt } = sources
  const events: (Omit<Activity, "at"> & { at: string | null })[] = []

  for (const machine of machines) {
    const href = `/${kind}/machines/${machine.id}`
    events.push({
      id: `joined ${machine.id}`,
      kind: "joined",
      subject: machine.name,
      event: "joined",
      at: machine.createdAt,
      href
    })
    if (!machine.online) {
      events.push({
        id: `offline ${machine.id}`,
        kind: "offline",
        subject: machine.name,
        event: "went offline",
        at: machine.lastSeen,
        href
      })
    }
  }

  for (const user of members(users ?? [], kind)) {
    events.push({
      id: `person ${user.id}`,
      kind: "person",
      subject: labelOf(user),
      event: "was added",
      at: realDate(user.createdAt),
      href: `/${kind}/users`
    })
  }

  for (const key of toKeyViews(keys ?? [], users ?? [], now)) {
    const holder = key.tags.join(", ") || key.owner?.label
    events.push({
      id: `key ${key.id}`,
      kind: "key",
      subject: "Auth key",
      event: holder ? `for ${holder}` : "created",
      at: key.createdAt,
      href: `/${kind}/keys${key.state === "active" ? "" : "?show=all"}`
    })
  }

  events.push({
    id: "policy",
    kind: "policy",
    subject: "Access policy",
    event: "changed",
    at: realDate(policyUpdatedAt),
    href: `/${kind}/access`
  })

  const latest = events
    .filter((event): event is Activity => event.at !== null)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))

  return foldRuns(latest).slice(0, MAX_EVENTS)
}

function toPeopleShare({ kind, machines, users }: OverviewSources) {
  if (!users) return null

  const online = new Set(
    machines.filter(({ online }) => online).map(({ owner }) => owner?.name)
  )
  const known = members(users, kind)

  return {
    connected: known.filter(({ name }) => online.has(name)).length,
    total: known.length
  }
}

/** Everything the first page of a control plane says, from what it reports. */
export function toOverview(sources: OverviewSources): Overview {
  const { machines, keys, now = Date.now() } = sources
  const routes = machines.flatMap(machine => machine.routes)
  const active = keys?.filter(({ valid }) => valid)

  return {
    machines: {
      connected: machines.filter(({ online }) => online).length,
      total: machines.length
    },
    people: toPeopleShare(sources),
    keys: active
      ? {
          active: active.length,
          nextExpiry:
            active
              .map(({ expires }) => realDate(expires))
              .filter(expires => expires !== null)
              .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
        }
      : null,
    routes: {
      approved: routes.filter(({ approved, isExit }) => approved && !isExit)
        .length,
      waiting: routes.filter(({ state }) => state === "waiting").length,
      exitNodes: routes.filter(({ approved, isExit }) => approved && isExit)
        .length
    },
    attention: toAttentionItems(sources, now),
    roster: toRoster(machines),
    activity: toActivity(sources, now)
  }
}

export const CONNECTED_MACHINES = writeMachineQuery({ filter: "connected" })
export const MACHINES_IN_NEED = writeMachineQuery({ filter: "attention" })
