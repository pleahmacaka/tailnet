<script lang="ts">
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
</script>

<label class="flex items-start justify-between gap-4">
  <span class="min-w-0">
    <span class="block text-sm font-medium">{label}</span>
    {#if hint}
      <span class="block text-sm text-base-content/70">{hint}</span>
    {/if}
  </span>
  <input
    type="checkbox"
    bind:checked
    {disabled}
    class="toggle toggle-primary shrink-0"
  />
</label>
