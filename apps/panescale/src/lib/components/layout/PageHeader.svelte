<script lang="ts">
import type { Snippet } from "svelte"

/** Something short about the page, with a dot when it is a state. */
interface HeaderFact {
  count?: number
  text: string
  tone?: "success" | "warning"
}

let {
  title,
  count,
  facts = [],
  hint = "",
  action
}: {
  title: string
  /** How many of them there are. */
  count?: number
  facts?: HeaderFact[]
  hint?: string
  action?: Snippet
} = $props()
</script>

<header class="panel flex min-h-18 flex-wrap items-center justify-between gap-3 px-5 py-3.5">
  <div class="min-w-0">
    <h1 class="text-xl font-semibold tracking-tight">
      {title}
      {#if count !== undefined}
        <span class="ml-1 font-normal text-faint">{count}</span>
      {/if}
    </h1>
    {#if facts.length}
      <ul class="mt-0.5 flex flex-wrap gap-x-4 text-sm text-faint">
        {#each facts as { count, text, tone } (text)}
          <li class="flex min-w-0 items-center gap-1.5">
            {#if tone}
              <span
                class={["size-2 shrink-0 rounded-full", tone === "success" ? "bg-success" : "bg-warning"]}
              ></span>
            {/if}
            {#if count !== undefined}
              <span class="font-medium text-base-content">{count}</span>
            {/if}
            <span class="truncate">{text}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if hint}
      <p class="mt-0.5 text-sm text-faint">{hint}</p>
    {/if}
  </div>
  {#if action}
    <div class="flex items-center gap-2">{@render action()}</div>
  {/if}
</header>
