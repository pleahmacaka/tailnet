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

<label class="tile flex items-center justify-between gap-4 px-4 py-3">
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
    class="toggle toggle-accent shrink-0"
  />
</label>
