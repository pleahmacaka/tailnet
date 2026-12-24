<script lang="ts">
import Check from "@lucide/svelte/icons/check"
import Copy from "@lucide/svelte/icons/copy"
import { Copier } from "#lib/clipboard.svelte.ts"

let { address }: { address: string } = $props()

const copier = new Copier()
</script>

<button
  type="button"
  class="group/address inline-flex max-w-full items-center gap-1.5 rounded-field py-0.5 text-left text-sm hover:text-accent pointer-coarse:-my-2.5 pointer-coarse:py-3"
  onclick={() => copier.copy(address)}
  aria-label="Copy {address}"
  title="Copy"
>
  <span class="truncate">{address}</span>
  {#if copier.copied}
    <Check class="size-3.5 shrink-0 text-success" />
  {:else}
    <Copy
      class="size-3.5 shrink-0 opacity-40 group-hover/address:opacity-100 group-focus-visible/address:opacity-100"
    />
  {/if}
</button>
<span class="sr-only" aria-live="polite">{copier.copied ? "Copied" : ""}</span>
