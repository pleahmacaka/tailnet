<script lang="ts">
import type { Snippet } from "svelte"

/** One number about the network, and the way to what it counts. */
let {
  title,
  href,
  value,
  total,
  label,
  aside,
  children
}: {
  title: string
  href: string
  /** `null` when the key PaneScale uses may not read it. */
  value: number | null
  /** Given when the number is a part of something, which draws a meter. */
  total?: number
  /** The number in full, for whoever does not see the card. */
  label?: string
  /** In the corner, where the meter would be. */
  aside?: Snippet
  /** What there is to say beside the number. */
  children?: Snippet
} = $props()

/** Up to here every one gets a piece of the meter, beyond it is one bar. */
const MAX_PIECES = 6
</script>

<a {href} class="panel flex flex-col gap-0.5 px-5 py-3 transition-colors hover:bg-base-200">
  <span class="flex items-center justify-between gap-3">
    <h2 class="text-sm font-medium text-soft">{title}</h2>
    {#if value !== null && total}
      <span
        class="flex h-1.5 w-14 shrink-0 gap-0.5 *:rounded-full"
        role="img"
        aria-label={label}
      >
        {#if total <= MAX_PIECES}
          {#each { length: total }, index}
            <span class={["flex-1", index < value ? "bg-accent" : "bg-accent/20"]}></span>
          {/each}
        {:else}
          <span class="flex-1 overflow-hidden bg-accent/20">
            <span class="block h-full bg-accent" style:width="{(value / total) * 100}%"></span>
          </span>
        {/if}
      </span>
    {:else if aside}
      <span class="shrink-0 text-xs text-soft">{@render aside()}</span>
    {/if}
  </span>

  <p class="flex h-8 min-w-0 items-baseline gap-2 text-xs text-faint">
    {#if value === null}
      <span class="self-center text-sm">No permission</span>
    {:else}
      <span
        class={[
          "text-2xl leading-8 font-semibold tracking-tight proportional-nums",
          value ? "text-base-content" : "text-faint"
        ]}
      >
        {value}{#if total !== undefined}<span
            class="text-sm font-normal tracking-normal text-faint">/{total}</span
          >{/if}
      </span>
      <span class="truncate">{@render children?.()}</span>
    {/if}
  </p>
</a>
