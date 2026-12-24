<script lang="ts">
import { clockTime, shortDate } from "#lib/tailnet/format.ts"
import { duration, isOngoing, type Span, withGaps } from "#lib/uptime.ts"

/** When a machine came online and went offline, the latest first. */
let { spans, now }: { spans: Span[]; now: number } = $props()

const SHOWN = 5

let showAll = $state(false)

const stretches = $derived(withGaps(spans))
const latest = $derived(
  stretches.toReversed().slice(0, showAll ? undefined : SHOWN)
)

const LOOKS = new Map([
  [true, { label: "Online", dot: "bg-success" }],
  [false, { label: "Offline", dot: "bg-error" }],
  [null, { label: "No data", dot: "bg-base-content/25" }]
])
</script>

{#snippet moment(time: number)}
  {const at = $derived(new Date(time).toISOString())}
  <time datetime={at} class="whitespace-nowrap">
    <span class="text-faint">{shortDate(at)}</span>
    {clockTime(at)}
  </time>
{/snippet}

<table class="w-full text-sm max-sm:text-xs">
  <thead>
    <tr class="text-left text-xs text-faint [&>th]:pb-1.5 [&>th]:font-normal">
      <th>State</th>
      <th>From</th>
      <th>Until</th>
      <th class="text-right">Lasted</th>
    </tr>
  </thead>
  <tbody>
    {#each latest as span, index (span.since)}
      {const goesOn = $derived(index === 0 && isOngoing(span, now))}
      {const look = $derived(LOOKS.get(span.online))}
      <tr
        class={[
          "border-t border-base-200 [&>td]:py-2 [&>td]:pr-3",
          span.online === null ? "text-faint" : "text-soft"
        ]}
      >
        <td>
          <span class="flex items-center gap-2">
            <span class={["size-2 shrink-0 rounded-full", look?.dot]}></span>
            {look?.label}
          </span>
        </td>
        <td>{@render moment(span.since)}</td>
        <td>
          {#if goesOn}
            Now
          {:else}
            {@render moment(span.until)}
          {/if}
        </td>
        <td
          class={[
            "pr-0! text-right whitespace-nowrap",
            span.online !== null && "text-base-content"
          ]}
        >
          {duration((goesOn ? now : span.until) - span.since)}
        </td>
      </tr>
    {/each}
  </tbody>
</table>

{#if stretches.length > SHOWN && !showAll}
  <button
    type="button"
    class="btn btn-ghost btn-xs self-start"
    onclick={() => (showAll = true)}
  >
    All {stretches.length}
  </button>
{/if}
