<script lang="ts">
import type { Snippet } from "svelte"

let {
  title,
  hint = "",
  count,
  action,
  children
}: {
  title: string
  hint?: string
  count: number
  action?: Snippet
  children: Snippet
} = $props()
</script>

<section class="border-b border-base-300 last:border-b-0">
  <header class="flex items-start justify-between gap-3 px-4 pt-3">
    <div>
      <h3 class="text-sm font-semibold">
        {title}
        {#if count}
          <span class="font-normal text-base-content/70">{count}</span>
        {/if}
      </h3>
      {#if hint}
        <p class="text-xs text-base-content/70">{hint}</p>
      {/if}
    </div>
    {@render action?.()}
  </header>
  <div class="px-4 pt-2 pb-3">
    {#if count}
      {@render children()}
    {:else}
      <p class="text-xs text-base-content/70">None</p>
    {/if}
  </div>
</section>
