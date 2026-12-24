<script lang="ts">
import SettingRow from "./SettingRow.svelte"

let {
  checked = $bindable(),
  label,
  hint = "",
  disabled = false
}: {
  checked: boolean
  label: string
  hint?: string
  disabled?: boolean
} = $props()

const id = $props.id()
</script>

<SettingRow {id} {label} {hint}>
  <input
    type="checkbox"
    bind:checked
    {disabled}
    class="toggle toggle-accent shrink-0"
    aria-labelledby="{id}-label"
    aria-describedby={hint ? `${id}-hint` : undefined}
  />
</SettingRow>
