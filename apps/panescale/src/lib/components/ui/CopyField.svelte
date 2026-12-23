<script lang="ts">
import Check from "@lucide/svelte/icons/check"
import Copy from "@lucide/svelte/icons/copy"
import Eye from "@lucide/svelte/icons/eye"
import EyeOff from "@lucide/svelte/icons/eye-off"
import { untrack } from "svelte"
import { Copier } from "#lib/clipboard.svelte.ts"

let {
  value,
  label = "",
  reveal = true,
  wrap = false
}: {
  value: string
  label?: string
  reveal?: boolean
  /** Shows long values in full, for commands people want to read first. */
  wrap?: boolean
} = $props()

const copier = new Copier()

let shown = $state(untrack(() => reveal))
</script>

<div class="flex min-w-0 flex-col gap-1">
  {#if label}
    <span class="text-xs font-medium text-base-content/70">{label}</span>
  {/if}
  <div
    class="flex items-center gap-2 rounded-field border border-base-300 bg-base-200 px-2 py-1.5"
  >
    <code
      class={[
        "value min-w-0 flex-1 text-xs leading-5 select-all",
        wrap ? "break-all" : "truncate"
      ]}
    >
      {shown ? value : "•".repeat(Math.min(value.length, 40))}
    </code>
    {#if !reveal}
      <button
        type="button"
        class="btn btn-ghost btn-xs"
        onclick={() => (shown = !shown)}
        aria-label={shown ? "Hide value" : "Show value"}
      >
        {#if shown}<EyeOff class="size-3.5" />{:else}<Eye class="size-3.5" />{/if}
      </button>
    {/if}
    <button
      type="button"
      class="btn btn-ghost btn-xs gap-1"
      onclick={() => copier.copy(value)}
      aria-label={label ? `Copy ${label.toLowerCase()}` : undefined}
    >
      {#if copier.copied}<Check class="size-3.5" />{:else}<Copy class="size-3.5" />{/if}
      <span aria-live="polite">{copier.copied ? "Copied" : "Copy"}</span>
    </button>
  </div>
</div>

<style>
/* the font would draw 1x3 inside a key as a multiplication */
.value {
  font-variant-ligatures: no-contextual;
}
</style>
