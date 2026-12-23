<script lang="ts">
import ConfirmDialog from "./ConfirmDialog.svelte"

let {
  action,
  label,
  consequence,
  confirmLabel,
  fields = {},
  variant = "menu"
}: {
  action: string
  label: string
  consequence: string
  confirmLabel: string
  fields?: Record<string, string>
  variant?: "menu" | "button"
} = $props()

let open = $state(false)
</script>

{#if variant === "menu"}
  <button
    type="button"
    class="w-full text-left text-error"
    onclick={() => (open = true)}
  >
    {label}
  </button>
{:else}
  <button
    type="button"
    class="btn btn-outline btn-error btn-sm"
    onclick={() => (open = true)}
  >
    {label}
  </button>
{/if}

<ConfirmDialog
  {open}
  onclose={() => (open = false)}
  title={label}
  {action}
  {consequence}
  {confirmLabel}
  {fields}
/>
