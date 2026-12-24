<script lang="ts">
import { plural, shortDate } from "#lib/tailnet/format.ts"
import {
  percent,
  type RangeKey,
  type Span,
  summarize,
  type Window
} from "#lib/uptime.ts"
import RangeTabs from "./RangeTabs.svelte"
import SpanList from "./SpanList.svelte"
import UptimeBars from "./UptimeBars.svelte"
import UptimeLegend from "./UptimeLegend.svelte"

/** When a machine was online: how much of the time, as bars and as a list. */
let {
  range,
  spans,
  window
}: {
  range: RangeKey
  spans: Span[]
  window: Window
} = $props()

const { uptime, interruptions } = $derived(summarize(spans, window))
</script>

<section class="panel flex flex-col gap-4 px-5 pt-4 pb-5">
  <header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
    <div>
      <h2 class="sr-only">Uptime</h2>
      <p class="flex flex-wrap items-baseline gap-x-2.5">
        {#if uptime === null}
          <span class="text-2xl font-semibold tracking-tight text-faint">No data</span>
        {:else}
          <span class="text-2xl font-semibold tracking-tight">{percent(uptime)}</span>
          {#if interruptions}
            <span class="text-sm text-faint">
              offline {plural(interruptions, "time")}
            </span>
          {/if}
        {/if}
      </p>
    </div>
    <RangeTabs {range} />
  </header>

  <div class="flex flex-col gap-2">
    <UptimeBars {spans} {window} />
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-faint">
      <span>{shortDate(new Date(window.from).toISOString())}</span>
      <span class="order-last">Now</span>
      <span class="max-sm:order-last max-sm:basis-full"><UptimeLegend /></span>
    </div>
  </div>

  {#if spans.length}
    <SpanList {spans} now={window.now} />
  {/if}
</section>
