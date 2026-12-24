<script lang="ts">
import Search from "@lucide/svelte/icons/search"
import X from "@lucide/svelte/icons/x"
import ViewToggle from "#lib/components/ui/ViewToggle.svelte"
import {
  FILTERS,
  type MachineQuery,
  matchesFilter,
  matchesSearch,
  SORTS
} from "#lib/tailnet/machineQuery.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"
import { personLabel } from "#lib/tailnet/people.ts"

let {
  machines,
  query,
  onchange
}: {
  machines: MachineView[]
  query: MachineQuery
  onchange: (change: Partial<MachineQuery>) => void
} = $props()

// counts follow the search, so a filter never promises more than it shows
const filters = $derived.by(() => {
  const found = machines.filter(machine => matchesSearch(machine, query))

  return FILTERS.map(filter => ({
    ...filter,
    count: found.filter(machine => matchesFilter(machine, filter.key)).length
  })).filter(({ key, count }) => count || key === "all" || key === query.filter)
})

const owner = $derived(
  machines.find(machine => machine.owner?.name === query.owner)?.owner?.label ??
    personLabel(query.owner)
)
</script>

<div class="flex flex-col gap-3 px-2 pt-2 pb-1">
  <div class="flex flex-wrap items-center gap-2">
    <label class="input input-sm min-w-48 flex-1 rounded-full max-sm:basis-full sm:max-w-sm">
      <Search class="size-4 opacity-60" />
      <input
        value={query.q}
        oninput={event => onchange({ q: event.currentTarget.value })}
        type="search"
        placeholder="Search"
        aria-label="Search machines"
      />
    </label>

    <label class="select select-sm w-auto rounded-full">
      <select
        aria-label="Sort by"
        value={query.sort}
        onchange={event =>
          onchange({ sort: event.currentTarget.value as MachineQuery["sort"] })}
      >
        {#each SORTS as sort (sort.key)}
          <option value={sort.key}>{sort.label}</option>
        {/each}
      </select>
    </label>

    {#if query.owner}
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-full bg-accent/14 px-3 py-1 text-sm"
        onclick={() => onchange({ owner: "" })}
        aria-label="Show machines of every owner, not only {owner}"
        title={query.owner}
      >
        {owner}
        <X class="size-3.5 opacity-70" />
      </button>
    {/if}

    <span class="flex-1"></span>
    <ViewToggle />
  </div>

  <div
    class="flex gap-1.5 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 sm:flex-wrap"
    role="group"
    aria-label="Filter machines"
  >
    {#each filters as filter (filter.key)}
      <button
        type="button"
        aria-pressed={query.filter === filter.key}
        onclick={() => onchange({ filter: filter.key })}
        class={[
          "shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors",
          query.filter === filter.key
            ? "bg-accent/14 font-medium text-base-content"
            : "bg-base-200 text-soft hover:text-base-content"
        ]}
      >
        {filter.label}
        <span
          class={["ml-1", query.filter === filter.key ? "text-soft" : "text-faint"]}
        >
          {filter.count}
        </span>
      </button>
    {/each}
  </div>
</div>
