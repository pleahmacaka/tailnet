<script lang="ts">
import ListChecks from "@lucide/svelte/icons/list-checks"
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
  selecting,
  selectButton = $bindable(),
  onchange,
  onselect
}: {
  machines: MachineView[]
  query: MachineQuery
  selecting: boolean
  selectButton?: HTMLButtonElement
  onchange: (change: Partial<MachineQuery>) => void
  /** Left out when there is nothing to do with a selection. */
  onselect?: () => void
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

<div class="toolbar">
  <div class="flex flex-wrap items-center gap-2 px-1 pt-1 pb-2">
    <label class="input input-sm min-w-40 flex-1 rounded-full @max-[34rem]/toolbar:basis-full @min-[34rem]/toolbar:max-w-sm">
      <Search class="size-4 opacity-60" />
      <input
        value={query.q}
        oninput={event => onchange({ q: event.currentTarget.value })}
        type="search"
        placeholder="Search"
        aria-label="Search machines"
      />
    </label>

    <label
      class={[
        "select select-sm w-auto rounded-full",
        query.filter !== "all" && "border-transparent bg-accent/14! font-medium"
      ]}
    >
      <select
        aria-label="Show"
        value={query.filter}
        onchange={event =>
          onchange({ filter: event.currentTarget.value as MachineQuery["filter"] })}
      >
        {#each filters as filter (filter.key)}
          <option value={filter.key}>{filter.label} ({filter.count})</option>
        {/each}
      </select>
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

    <div class="ml-auto flex items-center gap-2">
      {#if onselect}
        <button
          bind:this={selectButton}
          type="button"
          class={[
            "btn btn-sm gap-1.5 @max-[34rem]/toolbar:btn-square",
            selecting && "border-transparent bg-accent/14 shadow-none"
          ]}
          aria-pressed={selecting}
          aria-label="Select"
          onclick={onselect}
        >
          <ListChecks class="size-4" />
          <span class="@max-[34rem]/toolbar:hidden">Select</span>
        </button>
      {/if}
      <ViewToggle />
    </div>
  </div>
</div>

<style>
.toolbar {
  container: toolbar / inline-size;
}
</style>
