import type { MachineView } from "./machines.ts"

export const FILTERS = [
  { key: "all", label: "All" },
  { key: "connected", label: "Connected" },
  { key: "offline", label: "Offline" },
  { key: "attention", label: "Needs attention" },
  { key: "exit", label: "Exit nodes" },
  { key: "routers", label: "Subnet routers" },
  { key: "tagged", label: "Tagged" }
] as const

export const SORTS = [
  { key: "name", label: "Name" },
  { key: "seen", label: "Last seen" },
  { key: "created", label: "Newest" },
  { key: "expiry", label: "Key expiry" },
  { key: "owner", label: "Owner" },
  { key: "address", label: "Address" }
] as const

export type FilterKey = (typeof FILTERS)[number]["key"]
export type SortKey = (typeof SORTS)[number]["key"]

/** What the machine list is narrowed to. Lives in the page's URL. */
export interface MachineQuery {
  q: string
  filter: FilterKey
  sort: SortKey
  /** The exact login of a user, as opposed to a search. */
  owner: string
}

const DEFAULTS: MachineQuery = { q: "", filter: "all", sort: "name", owner: "" }

const TESTS: Record<FilterKey, (machine: MachineView) => boolean> = {
  all: () => true,
  connected: machine => machine.online,
  offline: machine => !machine.online,
  attention: machine => machine.attention.length > 0,
  exit: machine => machine.routes.some(route => route.isExit),
  routers: machine => machine.routes.some(route => !route.isExit),
  tagged: machine => machine.tags.length > 0
}

const time = (timestamp: string | null) =>
  timestamp ? Date.parse(timestamp) : null

/** Pads each part so that `100.64.0.9` sorts before `100.64.0.10`. */
const addressKey = (machine: MachineView) =>
  (machine.addresses[0] ?? "")
    .split(".")
    .map(part => part.padStart(3, "0"))
    .join(".")

const ORDERS: Record<SortKey, (a: MachineView, b: MachineView) => number> = {
  name: () => 0,
  seen: (a, b) =>
    Number(b.online) - Number(a.online) ||
    (time(b.lastSeen) ?? 0) - (time(a.lastSeen) ?? 0),
  created: (a, b) => (time(b.createdAt) ?? 0) - (time(a.createdAt) ?? 0),
  // a key that never expires goes last
  expiry: (a, b) =>
    (time(a.expires) ?? Number.MAX_SAFE_INTEGER) -
    (time(b.expires) ?? Number.MAX_SAFE_INTEGER),
  // tagged machines have no owner and follow the owned ones
  owner: (a, b) =>
    Number(!a.owner) - Number(!b.owner) ||
    (a.owner?.label ?? "").localeCompare(b.owner?.label ?? ""),
  address: (a, b) => addressKey(a).localeCompare(addressKey(b))
}

const haystack = (machine: MachineView) =>
  [
    machine.name,
    machine.hostname,
    machine.fqdn,
    machine.owner?.name ?? "",
    machine.owner?.label ?? "",
    machine.os,
    ...machine.tags,
    ...machine.addresses
  ]
    .join("\n")
    .toLowerCase()

export function matchesFilter(machine: MachineView, filter: FilterKey) {
  return TESTS[filter](machine)
}

/** Every word has to match somewhere, so `linux alice` narrows down. */
export function matchesSearch(machine: MachineView, query: MachineQuery) {
  if (query.owner && machine.owner?.name !== query.owner) return false

  const text = haystack(machine)
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean)

  return words.every(word => text.includes(word))
}

export function selectMachines(
  machines: MachineView[],
  query: MachineQuery
): MachineView[] {
  return machines
    .filter(machine => matchesSearch(machine, query))
    .filter(machine => matchesFilter(machine, query.filter))
    .sort((a, b) => ORDERS[query.sort](a, b) || a.name.localeCompare(b.name))
}

export function readMachineQuery(params: {
  get(name: string): string | null
}): MachineQuery {
  const known = <T extends { key: string }>(
    options: readonly T[],
    value: string | null
  ) => options.find(option => option.key === value)?.key as T["key"] | undefined

  return {
    q: params.get("q") ?? "",
    owner: params.get("owner") ?? "",
    filter: known(FILTERS, params.get("filter")) ?? DEFAULTS.filter,
    sort: known(SORTS, params.get("sort")) ?? DEFAULTS.sort
  }
}

/** The search part of the URL, without what is already the default. */
export function writeMachineQuery(query: Partial<MachineQuery>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value && value !== DEFAULTS[key as keyof MachineQuery]) {
      params.set(key, value)
    }
  }

  const search = params.toString()

  return search ? `?${search}` : ""
}
