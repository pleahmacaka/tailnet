<script lang="ts">
import SettingRow from "./SettingRow.svelte"

let {
  value = $bindable(),
  label,
  hint = "",
  placeholder = "",
  type = "text",
  min,
  max,
  suffix = "",
  short = type === "number",
  disabled = false
}: {
  value: string | number
  label: string
  hint?: string
  placeholder?: string
  type?: "text" | "number"
  min?: number
  max?: number
  /** The unit behind a number. */
  suffix?: string
  /** For a value of a few characters. */
  short?: boolean
  disabled?: boolean
} = $props()

const id = $props.id()
</script>

{#snippet input()}
  <input
    {type}
    {min}
    {max}
    bind:value
    {disabled}
    {placeholder}
    class={["input input-sm disabled:text-soft", short ? "w-24" : "w-full"]}
    aria-labelledby="{id}-label"
    aria-describedby={hint ? `${id}-hint` : undefined}
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
  />
{/snippet}

{#if short}
  <SettingRow {id} {label} {hint}>
    <span class="flex items-center gap-2">
      {@render input()}
      {#if suffix}
        <span class="text-sm text-faint">{suffix}</span>
      {/if}
    </span>
  </SettingRow>
{:else}
  <label class="tile flex flex-col gap-1.5 px-4 pt-2 pb-3 text-sm">
    <span class="flex min-h-8 flex-wrap items-center gap-x-3">
      <span id="{id}-label" class="font-medium">{label}</span>
      {#if hint}
        <span id="{id}-hint" class="text-faint">{hint}</span>
      {/if}
    </span>
    {@render input()}
  </label>
{/if}
