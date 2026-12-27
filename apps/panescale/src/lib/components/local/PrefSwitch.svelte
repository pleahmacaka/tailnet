<script lang="ts">
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import type { Confirmation } from "#lib/components/ui/confirmation.ts"
import { Submission } from "#lib/submit.svelte.ts"

let {
  action,
  checked,
  label,
  hint = "",
  field = "",
  confirm = null,
  disabled = false
}: {
  action: string
  checked: boolean
  label: string
  hint?: string
  field?: string
  /** Asks first, for a change that cuts somebody off. */
  confirm?: Confirmation | null
  disabled?: boolean
} = $props()

const id = $props.id()
const saving = new Submission()

let asking = $state(false)

// shows where it is going while the daemon applies it, and falls back on failure
const shown = $derived(saving.busy ? !checked : checked)
</script>

<form
  method="POST"
  {action}
  class="tile flex min-h-12 items-center justify-between gap-4 px-4 py-2"
  {@attach saving.attach}
>
  {#if field}<input type="hidden" name="field" value={field} />{/if}
  <input type="hidden" name="value" value={checked ? "off" : "on"} />

  <div class="min-w-0">
    <p id="{id}-label" class="text-sm font-medium">{label}</p>
    {#if hint}
      <p id="{id}-hint" class="text-sm text-faint">{hint}</p>
    {/if}
    {#if saving.reason}
      <p class="mt-1 text-sm text-error" role="alert">{saving.reason}</p>
    {/if}
  </div>

  <div class="flex shrink-0 items-center gap-2">
    {#if saving.busy}
      <span class="text-xs text-faint">Saving</span>
    {/if}
    <button
      type={confirm ? "button" : "submit"}
      role="switch"
      aria-checked={shown}
      aria-labelledby="{id}-label"
      aria-describedby={hint ? `${id}-hint` : undefined}
      aria-busy={saving.busy}
      class="toggle toggle-accent"
      {disabled}
      onclick={() => (asking = confirm !== null)}
    ></button>
  </div>
</form>

{#if confirm && asking}
  <ConfirmDialog
    open
    onclose={() => (asking = false)}
    {action}
    fields={{ ...(field && { field }), value: checked ? "off" : "on" }}
    {...confirm}
  />
{/if}
