import type { ControlPlaneKind } from "@tailnet/core"
import type { Component } from "svelte"
import type { Person } from "./tailnet/people.ts"

export type EntryGroup = "Pages" | "Machines" | "People"

/** Something the search can jump to: a page with `href`, or a `person`. */
export interface PaletteEntry {
  id: string
  group: EntryGroup
  label: string
  detail: string
  /** What else finds it, apart from the label and the detail. */
  words?: string[]
  plane: ControlPlaneKind | null
  icon?: Component<{ class?: string }>
  online?: boolean
  href?: string
  person?: Person
}

/** What the search knows about the control planes, as the server sends it. */
export interface SearchIndex {
  machines: {
    plane: ControlPlaneKind
    id: string
    name: string
    owner: string
    address: string
    words: string[]
    online: boolean
  }[]
  people: { plane: ControlPlaneKind; person: Person; email: string }[]
  /** Control planes that did not answer, so nothing of theirs is found. */
  missing: ControlPlaneKind[]
}

const GROUPS: EntryGroup[] = ["Pages", "Machines", "People"]

const MAX_PER_GROUP = 6

export function toEntries({ machines, people }: SearchIndex): PaletteEntry[] {
  return [
    ...machines.map(machine => ({
      id: `${machine.plane} machine ${machine.id}`,
      group: "Machines" as const,
      label: machine.name,
      detail: [machine.address, machine.owner].filter(Boolean).join(", "),
      words: machine.words,
      plane: machine.plane,
      online: machine.online,
      href: `/${machine.plane}/machines/${machine.id}`
    })),
    ...people.map(({ plane, person, email }) => ({
      id: `${plane} person ${person.name}`,
      group: "People" as const,
      label: person.label,
      detail: person.label === person.name ? email : person.name,
      words: [email],
      plane,
      person
    }))
  ]
}

/** 0 for a label that starts with the search, 3 for no match at all. */
function rank(entry: PaletteEntry, search: string): number {
  const label = entry.label.toLowerCase()
  const everything = [label, entry.detail, ...(entry.words ?? [])]
    .join("\n")
    .toLowerCase()
  // the server narrows a search down, but only by the start of its name, or
  // "al" would find everything on Tailscale
  const matches = (word: string) =>
    everything.includes(word) || (entry.plane?.startsWith(word) ?? false)

  if (!search.split(/\s+/).every(matches)) return 3
  if (label.startsWith(search)) return 0

  return label.includes(search) ? 1 : 2
}

/**
 * The entries to show, the best first in each group. Without a search only the
 * pages are listed, because every machine at once helps nobody.
 */
export function findEntries(
  entries: PaletteEntry[],
  query: string
): PaletteEntry[] {
  const search = query.trim().toLowerCase()
  if (!search) return entries.filter(({ group }) => group === "Pages")

  const ranked = entries
    .map(entry => ({ entry, rank: rank(entry, search) }))
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank)

  return GROUPS.flatMap(group =>
    ranked
      .filter(({ entry }) => entry.group === group)
      .slice(0, MAX_PER_GROUP)
      .map(({ entry }) => entry)
  )
}
