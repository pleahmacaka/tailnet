<script lang="ts">
import type { Snippet } from "svelte"

let {
  title,
  count = "",
  hint = "",
  action
}: {
  title: string
  count?: string
  hint?: string
  action?: Snippet
} = $props()
</script>

<header class="panel flex min-h-18 flex-wrap items-center justify-between gap-3 px-5 py-3.5">
  <div class="min-w-0">
    <h1 class="text-xl font-semibold tracking-tight">{title}</h1>
    {#if count}
      <p class="mt-0.5 text-sm text-base-content/70">{count}</p>
    {/if}
    {#if hint}
      <p class="mt-1 text-sm text-base-content/70">{hint}</p>
    {/if}
  </div>
  {#if action}
    <div class="flex items-center gap-2">{@render action()}</div>
  {/if}
</header>
