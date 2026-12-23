<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import X from "@lucide/svelte/icons/x"
import { tick } from "svelte"

let {
  values = $bindable(),
  label,
  hideLabel = false,
  hint = "",
  none = "",
  entry,
  placeholder = "",
  suggestions = [],
  disabled = false
}: {
  values: string[]
  label: string
  hideLabel?: boolean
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

<div role="group" aria-labelledby="{id}-label" class="flex flex-col gap-2">
  <div class={[hideLabel && "sr-only"]}>
    <p id="{id}-label" class="text-sm font-medium">{label}</p>
    {#if hint}
      <p class="text-sm text-base-content/70">{hint}</p>
    {/if}
  </div>

  {#if values.length}
    <ul bind:this={rows} class="flex flex-col gap-2">
      {#each values as _, index (index)}
        <li class="flex max-w-lg items-center gap-2">
          <input
            bind:value={values[index]}
            {disabled}
            {placeholder}
            list={suggestions.length ? `${id}-suggestions` : undefined}
            class="input input-sm min-w-0 flex-1"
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
  {:else if none}
    <p class="text-sm text-base-content/70">{none}</p>
  {/if}

  {#if !disabled}
    <button type="button" class="btn btn-sm self-start gap-1" onclick={add}>
      <Plus class="size-4" />
      Add {entry}
    </button>
  {/if}

  {#if suggestions.length}
    <datalist id="{id}-suggestions">
      {#each suggestions as suggestion (suggestion)}
        <option value={suggestion}></option>
      {/each}
    </datalist>
  {/if}
</div>
