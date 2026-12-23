<script lang="ts">
import { Submission } from "#lib/submit.svelte.ts"

let {
  on,
  label,
  action,
  fields = {},
  disabled = false
}: {
  on: boolean
  label: string
  action: string
  /** What to send. The names and values describe the state after the change. */
  fields?: Record<string, string | string[]>
  disabled?: boolean
} = $props()

const submission = new Submission()

// Headscale can take a second, and a switch that stays put reads as broken
let wanted = $state(false)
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
    role="switch"
    aria-checked={shown}
    aria-label={label}
    class="toggle toggle-primary"
    disabled={disabled || submission.busy}
    onclick={() => (wanted = !on)}
  ></button>
</form>
