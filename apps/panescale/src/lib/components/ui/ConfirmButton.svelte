<script lang="ts">
import { Submission } from "#lib/submit.svelte.ts"
import Dialog from "./Dialog.svelte"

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

const submission = new Submission({ onsuccess: () => (open = false) })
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

<Dialog {open} onclose={() => (open = false)} title={label} tone="breaking">
  <p class="text-sm">{consequence}</p>
  {#if submission.reason}
    <p class="text-sm text-error" role="alert">{submission.reason}</p>
  {/if}

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={() => (open = false)}>
      Cancel
    </button>
    <form method="POST" {action} {@attach submission.attach}>
      {#each Object.entries(fields) as [name, value] (name)}
        <input type="hidden" {name} {value} />
      {/each}
      <button class="btn btn-error btn-sm" disabled={submission.busy}>
        {confirmLabel}
      </button>
    </form>
  {/snippet}
</Dialog>
