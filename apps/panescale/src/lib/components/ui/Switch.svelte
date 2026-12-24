<script lang="ts">
import { Submission } from "#lib/submit.svelte.ts"
import ConfirmDialog from "./ConfirmDialog.svelte"
import type { Confirmation } from "./confirmation.ts"

let {
  on,
  label,
  action,
  fields = {},
  confirm = null,
  disabled = false
}: {
  on: boolean
  label: string
  action: string
  /** What to send. The names and values describe the state after the change. */
  fields?: Record<string, string | string[]>
  /** Asks first, for a change that cuts somebody off. */
  confirm?: Confirmation | null
  disabled?: boolean
} = $props()

const submission = new Submission()

// Headscale can take a second, and a switch that stays put reads as broken
let wanted = $state(false)
let asking = $state(false)
const shown = $derived(submission.busy ? wanted : on)

const inputs = $derived(
  Object.entries(fields).flatMap(([name, value]) =>
    [value].flat().map(entry => ({ name, value: entry }))
  )
)
</script>

<form method="POST" {action} class="flex" {@attach submission.attach}>
  {#each inputs as input (`${input.name} ${input.value}`)}
    <input type="hidden" name={input.name} value={input.value} />
  {/each}
  <button
    type={confirm ? "button" : "submit"}
    role="switch"
    aria-checked={shown}
    aria-label={label}
    class="toggle toggle-accent"
    disabled={disabled || submission.busy}
    onclick={() => {
      if (confirm) asking = true
      else wanted = !on
    }}
  ></button>
</form>

{#if confirm && asking}
  <ConfirmDialog
    open
    onclose={() => (asking = false)}
    {action}
    {fields}
    {...confirm}
  />
{/if}
