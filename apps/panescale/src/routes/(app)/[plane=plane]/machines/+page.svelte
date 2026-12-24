<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import SearchX from "@lucide/svelte/icons/search-x"
import ServerOff from "@lucide/svelte/icons/server-off"
import { untrack } from "svelte"
import { SvelteSet } from "svelte/reactivity"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import AddMachine from "#lib/components/machines/AddMachine.svelte"
import MachineRow from "#lib/components/machines/MachineRow.svelte"
import MachineTaskDialog from "#lib/components/machines/MachineTaskDialog.svelte"
import MachineToolbar from "#lib/components/machines/MachineToolbar.svelte"
import SelectionBar from "#lib/components/machines/SelectionBar.svelte"
import type { MachineTask } from "#lib/components/machines/tasks.ts"
import EmptyState from "#lib/components/ui/EmptyState.svelte"
import {
  type MachineQuery,
  readMachineQuery,
  selectMachines,
  writeMachineQuery
} from "#lib/tailnet/machineQuery.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"
import { isHeadscaleBefore } from "#lib/tailnet/version.ts"
import { notify } from "#lib/toasts.svelte.ts"
import { getViewChoice } from "#lib/view.svelte.ts"
import { afterNavigate, beforeNavigate, goto } from "$app/navigation"
import { page } from "$app/state"

let { data } = $props()

const view = getViewChoice()

const kind = $derived(data.plane.kind)

let query = $state(untrack(() => readMachineQuery(page.url.searchParams)))
let adding = $state(false)
let task = $state<{ name: MachineTask; machines: MachineView[] } | null>(null)

let selecting = $state(false)
let selectButton = $state<HTMLButtonElement>()

const selection = new SvelteSet<string>()

const shown = $derived(selectMachines(data.machines, query))
// what is filtered away is not acted on, so nobody deletes what they cannot see
const selected = $derived(shown.filter(machine => selection.has(machine.id)))
const selectable = $derived(shown.filter(machine => !machine.external))
const allSelected = $derived(
  selectable.length > 0 && selected.length === selectable.length
)

const canSelect = $derived(
  data.canWrite && data.machines.some(machine => !machine.external)
)

const connected = $derived(
  data.machines.filter(machine => machine.online).length
)
const showSystem = $derived(
  data.machines.some(machine => machine.os || machine.clientVersion)
)

const actionFor = (name: string) => `?/${name}`

// the list reacts to every keystroke, the address bar catches up
let timer: ReturnType<typeof setTimeout> | undefined

beforeNavigate(() => clearTimeout(timer))

afterNavigate(({ type }) => {
  if (type === "goto") return

  query = readMachineQuery(page.url.searchParams)
  selecting = false
  selection.clear()
})

function change(update: Partial<MachineQuery>) {
  query = { ...query, ...update }

  clearTimeout(timer)
  timer = setTimeout(
    () => {
      goto(`${page.url.pathname}${writeMachineQuery(query)}`, {
        replace: true,
        reset: false
      })
    },
    "q" in update ? 250 : 0
  )
}

function leaveSelection() {
  selecting = false
  selection.clear()
  selectButton?.focus()
}

function onkeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || !selecting) return
  // it closes a dialog or a menu first, and empties the search
  if (document.querySelector("dialog[open], [popover='']:popover-open")) return
  if (event.target instanceof HTMLInputElement && event.target.value) {
    if (event.target.type === "search") return
  }

  leaveSelection()
}

function finish(result: Record<string, unknown>) {
  selecting = false
  selection.clear()

  const problems = result.problems as string[] | undefined
  if (problems?.length) notify("error", problems.join("\n"))
}

function toggleAll() {
  if (allSelected) selection.clear()
  else for (const { id } of selectable) selection.add(id)
}

const bulkTasks = $derived<{ name: MachineTask; label: string }[]>([
  { name: "tag", label: "Add tags" },
  ...(selected.some(machine => machine.tags.length)
    ? [{ name: "untag" as const, label: "Remove tags" }]
    : []),
  { name: "expire", label: "Expire keys" },
  { name: "delete", label: "Delete" }
])
</script>

<svelte:window {onkeydown} />

<svelte:head><title>Machines | {data.plane.label} | PaneScale</title></svelte:head>

<PageHeader
  title="Machines"
  count={data.machines.length}
  facts={[
    { count: connected, text: "connected", tone: connected ? "success" : undefined }
  ]}
>
  {#snippet action()}
    {#if data.canWrite}
      <button class="btn btn-primary btn-sm gap-1.5" onclick={() => (adding = true)}>
        <Plus class="size-4" />
        Add machine
      </button>
    {/if}
  {/snippet}
</PageHeader>

{#if data.machines.length}
<div class="panel p-2">
  <MachineToolbar
    machines={data.machines}
    {query}
    {selecting}
    bind:selectButton
    onchange={change}
    onselect={canSelect
      ? () => (selecting ? leaveSelection() : (selecting = true))
      : undefined}
  />

  {#if shown.length}
    <ul class={["entries", view.current === "grid" && "entries-grid"]}>
      {#each shown as machine (machine.id)}
        <MachineRow
          {machine}
          {kind}
          href="/{kind}/machines/{machine.id}"
          canWrite={data.canWrite}
          {showSystem}
          {selecting}
          bind:selected={
            () => selection.has(machine.id),
            value => (value ? selection.add(machine.id) : selection.delete(machine.id))
          }
          ontask={(name, target) => (task = { name, machines: [target] })}
        />
      {/each}
    </ul>
  {:else}
    <EmptyState
      icon={SearchX}
      title="Nothing matches"
    >
      {#snippet action()}
        <button
          type="button"
          class="btn btn-sm"
          onclick={() => change({ q: "", owner: "", filter: "all" })}
        >
          Show all machines
        </button>
      {/snippet}
    </EmptyState>
  {/if}

  {#if selecting}
    <SelectionBar
      count={selected.length}
      total={selectable.length}
      tasks={bulkTasks}
      ontask={name => (task = { name, machines: selected })}
      onall={toggleAll}
      ondone={leaveSelection}
    />
  {/if}
</div>
{:else}
  <EmptyState
    icon={ServerOff}
    title="No machines yet"
  >
    {#snippet action()}
      {#if data.canWrite}
        <button type="button" class="btn btn-primary btn-sm" onclick={() => (adding = true)}>
          Add the first machine
        </button>
      {/if}
    {/snippet}
  </EmptyState>
{/if}

<AddMachine
  {kind}
  open={adding}
  onclose={() => (adding = false)}
  owners={data.owners}
  tags={data.tags}
  join={data.join}
  canAnswer={!isHeadscaleBefore(data.plane.health.version, 29)}
  {actionFor}
/>

{#if task}
  <MachineTaskDialog
    task={task.name}
    machines={task.machines}
    {kind}
    tags={data.tags}
    {actionFor}
    onclose={() => (task = null)}
    onsuccess={finish}
  />
{/if}
