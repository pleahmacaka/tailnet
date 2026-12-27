<script lang="ts">
import type { Snippet } from "svelte"

/** One setting: what it is on the left, what changes it on the right. */
let {
  id,
  label,
  hint = "",
  children
}: {
  /** The control names itself with `{id}-label` and `{id}-hint`. */
  id: string
  label: string
  hint?: string
  children: Snippet
} = $props()
</script>

<label
  class="tile flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2"
>
  <span class="min-w-0 flex-1 basis-22">
    <span id="{id}-label" class="block text-sm font-medium">{label}</span>
    {#if hint}
      <span id="{id}-hint" class="block text-sm text-faint">{hint}</span>
    {/if}
  </span>
  {@render children()}
</label>
