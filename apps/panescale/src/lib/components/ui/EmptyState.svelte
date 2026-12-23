<script lang="ts">
import type { Component, Snippet } from "svelte"

let {
  icon: Icon,
  title,
  hint = "",
  action
}: {
  icon: Component<{ class?: string }>
  title: string
  hint?: string
  action?: Snippet
} = $props()
</script>

<div
  class="flex flex-col items-center gap-3 rounded-box border border-dashed border-base-300 bg-base-100 px-6 py-12 text-center"
>
  <Icon class="size-6 text-base-content/40" />
  <div>
    <p class="text-sm font-medium">{title}</p>
    {#if hint}
      <p class="mx-auto mt-1 max-w-md text-sm text-base-content/60">{hint}</p>
    {/if}
  </div>
  {#if action}
    {@render action()}
  {/if}
</div>
