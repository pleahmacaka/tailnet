<script lang="ts">
import Search from "@lucide/svelte/icons/search"
import X from "@lucide/svelte/icons/x"
import {
  FILTERS,
  type MachineQuery,
  matchesFilter,
  matchesSearch,
  SORTS
} from "#lib/tailnet/machineQuery.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"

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
  }))
})
</script>

<div class="flex flex-col gap-3">
  <div class="flex flex-wrap items-center gap-2">
    <label class="input input-sm min-w-48 flex-1 sm:max-w-sm">
      <Search class="size-4 opacity-60" />
      <input
        value={query.q}
        oninput={event => onchange({ q: event.currentTarget.value })}
        type="search"
        placeholder="Name, address, owner, tag or OS"
        aria-label="Search machines"
      />
    </label>

    <label class="select select-sm w-auto">
      <span class="label">Sort</span>
      <select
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
        class="flex items-center gap-1.5 rounded-field border border-primary/50 bg-primary/10 px-2.5 py-1 text-sm"
        onclick={() => onchange({ owner: "" })}
        aria-label="Show machines of every owner, not only {query.owner}"
      >
        Owner {query.owner}
        <X class="size-3.5 opacity-70" />
      </button>
    {/if}
  </div>

  <div
    class="flex gap-1.5 max-sm:-mx-6 max-sm:overflow-x-auto max-sm:px-6 sm:flex-wrap"
    role="group"
    aria-label="Filter machines"
  >
    {#each filters as filter (filter.key)}
      <button
        type="button"
        aria-pressed={query.filter === filter.key}
        onclick={() => onchange({ filter: filter.key })}
        class={[
          "shrink-0 rounded-field border px-2.5 py-1 text-xs transition-colors",
          query.filter === filter.key
            ? "border-primary/50 bg-primary/10 font-medium text-base-content"
            : "border-base-300 text-base-content/70 hover:bg-base-100"
        ]}
      >
        {filter.label}
        <span class="ml-1 opacity-75">{filter.count}</span>
      </button>
    {/each}
  </div>
</div>
