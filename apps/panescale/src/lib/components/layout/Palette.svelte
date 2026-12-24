<script lang="ts">
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import Search from "@lucide/svelte/icons/search"
import User from "@lucide/svelte/icons/user"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Meta from "#lib/components/ui/Meta.svelte"
import Avatar from "#lib/components/users/Avatar.svelte"
import { pageGroups, pageHref } from "#lib/pages.ts"
import {
  findEntries,
  type PaletteEntry,
  type SearchIndex,
  toEntries
} from "#lib/palette.ts"
import { personCard } from "#lib/personCard.svelte.ts"
import { PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import { goto } from "$app/navigation"
import { page } from "$app/state"

/** Jumps to a page, a machine or a person. Mounted only while it is open. */
let { planes, onclose }: { planes: PlaneView[]; onclose: () => void } = $props()

const id = $props.id()

let query = $state("")
let active = $state(0)
let index = $state.raw<SearchIndex | null>(null)
let failed = $state(false)
let list = $state<HTMLElement>()

// the control plane on screen comes first, the other one is a search away
const pages = $derived.by<PaletteEntry[]>(() => {
  const here = page.params.plane
  const ordered = planes.toSorted(
    (a, b) => Number(b.kind === here) - Number(a.kind === here)
  )

  return [
    ...ordered.flatMap(plane =>
      pageGroups(plane).flatMap(group =>
        group.pages.map(({ path, label: title, icon }) => ({
          id: `${plane.kind} page ${path}`,
          group: "Pages" as const,
          label: title,
          details: [],
          plane: plane.kind,
          icon,
          href: pageHref(plane.kind, path)
        }))
      )
    ),
    {
      id: "local",
      group: "Pages" as const,
      label: "This machine",
      details: [],
      words: ["daemon"],
      plane: null,
      icon: MonitorDot,
      href: "/local"
    }
  ]
})

const found = $derived(
  findEntries([...pages, ...(index ? toEntries(index) : [])], query)
)
const current = $derived(found[Math.min(active, found.length - 1)])

const optionId = (entry: PaletteEntry) => `${id}-${entry.id}`

async function load() {
  try {
    const answer = await fetch("/search", {
      headers: { accept: "application/json" }
    })
    if (answer.ok) index = await answer.json()
    else failed = true
  } catch {
    failed = true
  }
}

$effect(() => {
  load()
})

function choose(entry: PaletteEntry) {
  onclose()
  if (entry.href) goto(entry.href)
  else if (entry.person && entry.plane) {
    personCard.open(entry.plane, entry.person)
  }
}

function move(event: KeyboardEvent) {
  // Enter that finishes a Korean or Japanese syllable is not a choice
  if (event.isComposing) return

  if (event.key === "Enter") {
    event.preventDefault()
    if (current) choose(current)

    return
  }

  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  if (!step || !found.length) return

  event.preventDefault()
  active =
    (Math.min(active, found.length - 1) + step + found.length) % found.length
  requestAnimationFrame(() =>
    list
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" })
  )
}
</script>

<dialog
  class="modal items-start pt-[12dvh] max-sm:pt-3"
  aria-label="Search"
  onclose={onclose}
  {@attach dialog => dialog.showModal()}
>
  <div class="modal-box flex max-w-xl flex-col bg-base-100 p-0 max-sm:w-[calc(100%-1.5rem)]">
    <label class="flex items-center gap-3 px-5 py-4">
      <Search class="size-4 shrink-0 text-soft" />
      <!-- svelte-ignore a11y_autofocus -->
      <input
        class="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
        placeholder="Jump to a page, machine or person"
        role="combobox"
        aria-label="Search pages, machines and people"
        aria-expanded="true"
        aria-controls="{id}-list"
        aria-autocomplete="list"
        aria-activedescendant={current && optionId(current)}
        autocomplete="off"
        spellcheck="false"
        autofocus
        bind:value={query}
        oninput={() => (active = 0)}
        onkeydown={move}
      />
    </label>

    <div
      bind:this={list}
      id="{id}-list"
      role="listbox"
      aria-label="Results"
      class="h-88 max-h-[60dvh] overflow-y-auto px-2 pb-2"
    >
      {#each found as entry, position (entry.id)}
        {#if entry.group !== found[position - 1]?.group}
          <p class="px-3 pt-2 pb-1 text-xs font-semibold text-faint" role="presentation">
            {entry.group}
          </p>
        {/if}
        {const Icon = $derived(entry.person ? User : entry.icon)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          id={optionId(entry)}
          role="option"
          tabindex="-1"
          aria-selected={entry === current}
          data-plane={entry.plane ?? "local"}
          class={[
            "flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-3 py-1.5 text-sm",
            entry === current && "bg-base-200"
          ]}
          onpointermove={() => (active = position)}
          onclick={() => choose(entry)}
        >
          <span class="flex size-5 shrink-0 items-center justify-center">
            {#if entry.person?.picture}
              <Avatar person={entry.person} size="xs" />
            {:else if entry.online !== undefined}
              <span
                class={["size-2 rounded-full", entry.online ? "bg-success" : "bg-base-content/30"]}
                role="img"
                aria-label={entry.online ? "Connected" : "Offline"}
              ></span>
            {:else if Icon}
              <Icon class="size-4 text-soft" />
            {/if}
          </span>
          <span class={["shrink-0 font-medium", entry.online === false && "text-soft"]}>
            {entry.label}
          </span>
          <span class="min-w-0 flex-1 text-xs"><Meta items={entry.details} /></span>
          {#if entry.plane && planes.length > 1}
            <span class="flex items-center gap-2 text-xs text-faint">
              {PLANE_LABELS[entry.plane]}
              <PlaneMark kind={entry.plane} class="size-4 text-accent" />
            </span>
          {/if}
        </div>
      {:else}
        <p class="px-3 py-6 text-center text-sm text-soft">
          {index || failed ? "Nothing matches" : "Searching"}
        </p>
      {/each}
    </div>

    {#if failed || index?.missing.length}
      <p class="flex items-center gap-2 px-5 pt-1 pb-4 text-xs text-soft" role="status">
        <span class="size-2 shrink-0 rounded-full bg-warning"></span>
        {#if failed}
          Machines and people could not be loaded, so only pages are found.
        {:else}
          {index?.missing.map(kind => PLANE_LABELS[kind]).join(" and ")} did not answer,
          so its machines and people are missing here.
        {/if}
      </p>
    {/if}
  </div>

  <button
    type="button"
    class="modal-backdrop cursor-default"
    onclick={onclose}
    tabindex="-1"
    aria-label="Close"
  ></button>
</dialog>
