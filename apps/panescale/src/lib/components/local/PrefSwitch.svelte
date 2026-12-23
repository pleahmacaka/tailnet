<script lang="ts">
import { Submission } from "#lib/submit.svelte.ts"

let {
  action,
  checked,
  label,
  hint,
  field = "",
  disabled = false
}: {
  action: string
  checked: boolean
  label: string
  hint: string
  field?: string
  disabled?: boolean
} = $props()

const id = $props.id()
const saving = new Submission()

// shows where it is going while the daemon applies it, and falls back on failure
const shown = $derived(saving.busy ? !checked : checked)
</script>

<form
  method="POST"
  {action}
  class="tile flex items-center justify-between gap-4 px-4 py-3"
  {@attach saving.attach}
>
  {#if field}<input type="hidden" name="field" value={field} />{/if}
  <input type="hidden" name="value" value={checked ? "off" : "on"} />

  <div class="min-w-0">
    <p id="{id}-label" class="text-sm font-medium">{label}</p>
    <p id="{id}-hint" class="text-sm text-base-content/70">{hint}</p>
    {#if saving.reason}
      <p class="mt-1 text-sm text-error" role="alert">{saving.reason}</p>
    {/if}
  </div>

  <div class="flex shrink-0 items-center gap-2">
    {#if saving.busy}
      <span class="text-xs text-base-content/70">Saving</span>
    {/if}
    <button
      role="switch"
      aria-checked={shown}
      aria-labelledby="{id}-label"
      aria-describedby="{id}-hint"
      aria-busy={saving.busy}
      class="toggle toggle-accent"
      {disabled}
    ></button>
  </div>
</form>
