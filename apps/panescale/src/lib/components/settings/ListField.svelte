<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import X from "@lucide/svelte/icons/x"
import { tick } from "svelte"

let {
  values = $bindable(),
  label,
  nested = false,
  hint = "",
  none = "",
  entry,
  placeholder = "",
  suggestions = [],
  disabled = false
}: {
  values: string[]
  label: string
  /** It is inside a tile already, or needs none. */
  nested?: boolean
  hint?: string
  /** What an empty list means. */
  none?: string
  /** What one entry is called, such as `nameserver`. */
  entry: string
  placeholder?: string
  suggestions?: string[]
  disabled?: boolean
} = $props()

const id = $props.id()

let rows = $state<HTMLUListElement>()

const focusRow = (index: number) =>
  rows?.querySelectorAll("input")[index]?.focus()

async function add() {
  values.push("")
  await tick()
  focusRow(values.length - 1)
}

async function remove(index: number) {
  values.splice(index, 1)
  await tick()
  focusRow(Math.min(index, values.length - 1))
}
</script>

<div
  role="group"
  aria-labelledby="{id}-label"
  aria-describedby={hint ? `${id}-hint` : undefined}
  class={["flex flex-col gap-1.5", !nested && "tile px-4 py-2"]}
>
  <div class="flex min-h-8 items-center gap-3">
    <p id="{id}-label" class="text-sm font-medium">{label}</p>
    <p id="{id}-hint" class="min-w-0 flex-1 text-sm text-faint">
      {hint}
    </p>
    {#if none && !values.length}
      <p class="text-sm text-faint">{none}</p>
    {/if}
    {#if !disabled}
      <button
        type="button"
        class="btn btn-ghost btn-sm -mr-2 shrink-0 gap-1"
        aria-label="Add {entry}"
        onclick={add}
      >
        <Plus class="size-4" />
        Add
      </button>
    {/if}
  </div>

  {#if values.length}
    <ul bind:this={rows} class={["flex flex-col gap-1.5", !nested && "pb-1"]}>
      {#each values as _, index (index)}
        <li class="flex items-center gap-1">
          <input
            bind:value={values[index]}
            {disabled}
            {placeholder}
            list={suggestions.length ? `${id}-suggestions` : undefined}
            class="input input-sm disabled:text-soft min-w-0 flex-1"
            aria-label="{label}, {entry} {index + 1}"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          {#if !disabled}
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-square"
              aria-label="Remove {entry} {values[index] || index + 1}"
              onclick={() => remove(index)}
            >
              <X class="size-4" />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#if suggestions.length}
    <datalist id="{id}-suggestions">
      {#each suggestions as suggestion (suggestion)}
        <option value={suggestion}></option>
      {/each}
    </datalist>
  {/if}
</div>
