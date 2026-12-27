<script lang="ts" generics="T extends string">
import SettingRow from "./SettingRow.svelte"

let {
  value = $bindable(),
  label,
  options,
  disabled = false
}: {
  value: T
  label: string
  options: { value: T; label: string }[]
  disabled?: boolean
} = $props()

const id = $props.id()
</script>

<SettingRow {id} {label}>
  <select
    bind:value
    {disabled}
    class="select select-sm disabled:text-soft w-34"
    aria-labelledby="{id}-label"
  >
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</SettingRow>
