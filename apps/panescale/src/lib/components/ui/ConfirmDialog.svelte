<script lang="ts">
import type { Snippet } from "svelte"
import { Submission } from "#lib/submit.svelte.ts"
import Dialog from "./Dialog.svelte"

let {
  open,
  onclose,
  onsuccess,
  action,
  title,
  consequence,
  confirmLabel,
  fields = {},
  tone = "breaking",
  children
}: {
  open: boolean
  onclose: () => void
  onsuccess?: (data: Record<string, unknown>) => void
  action: string
  title: string
  consequence: string
  confirmLabel: string
  fields?: Record<string, string | string[]>
  /** `plain` for something worth asking about that breaks nothing. */
  tone?: "plain" | "breaking"
  children?: Snippet
} = $props()

const submission = new Submission({
  onsuccess: data => {
    onclose()
    onsuccess?.(data)
  }
})

const inputs = $derived(
  Object.entries(fields).flatMap(([name, value]) =>
    [value].flat().map(entry => ({ name, value: entry }))
  )
)
</script>

<Dialog {open} {onclose} {title} {tone}>
  <p class="text-sm">{consequence}</p>
  {@render children?.()}
  {#if submission.reason}
    <p class="text-sm whitespace-pre-line text-error" role="alert">
      {submission.reason}
    </p>
  {/if}

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>
      Cancel
    </button>
    <form method="POST" {action} {@attach submission.attach}>
      {#each inputs as input (`${input.name} ${input.value}`)}
        <input type="hidden" name={input.name} value={input.value} />
      {/each}
      <button
        class={["btn btn-sm", tone === "breaking" ? "btn-error" : "btn-primary"]}
        disabled={submission.busy}
      >
        {confirmLabel}
      </button>
    </form>
  {/snippet}
</Dialog>
