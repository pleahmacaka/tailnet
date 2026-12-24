<script lang="ts">
import { clockTime, plural, shortDate } from "#lib/tailnet/format.ts"
import {
  type Bar,
  duration,
  percent,
  type Span,
  summarize,
  toBars,
  uptimeOf,
  type Window
} from "#lib/uptime.ts"

let { spans, window }: { spans: Span[]; window: Window } = $props()

/*
 * The state is in the height as well as in the color: full while online, a stub
 * while offline, and always visibly short of full after an interruption.
 */
const TOP = 0
const DIP = 25
const STUB = 78
const BOTTOM = 100

const bars = $derived(toBars(spans, window))

function topOf(uptime: number) {
  if (uptime === 1) return TOP

  return uptime === 0 ? STUB : DIP + (1 - uptime) * (STUB - DIP)
}

const LOOKS = [
  {
    class: "stroke-success",
    fits: (uptime: number | null) => uptime === 1
  },
  {
    class: "stroke-warning",
    fits: (uptime: number | null) => uptime !== null && uptime > 0 && uptime < 1
  },
  { class: "stroke-error", fits: (uptime: number | null) => uptime === 0 }
]

// one path for each look, because a bar each would be thousands of elements
const paths = $derived(
  LOOKS.map(look => ({
    class: look.class,
    d: bars
      .map((bar, index) => ({ uptime: uptimeOf(bar), x: index + 0.5 }))
      .filter(({ uptime }) => look.fits(uptime))
      .map(({ uptime, x }) => `M${x} ${BOTTOM}V${topOf(uptime ?? 0)}`)
      .join("")
  }))
)

const unknown = $derived(
  bars
    .map((bar, index) => ({ uptime: uptimeOf(bar), x: index + 0.5 }))
    .filter(({ uptime }) => uptime === null)
    .map(({ x }) => `M${x} ${BOTTOM}v-0.01`)
    .join("")
)

const description = $derived.by(() => {
  const { uptime, interruptions } = summarize(spans, window)
  if (uptime === null) return "Nothing recorded yet"
  if (!interruptions) return `Online ${percent(uptime)} of the recorded time`

  return `Online ${percent(uptime)} of the recorded time, offline ${plural(interruptions, "time")}`
})

const day = (at: number) => shortDate(new Date(at).toISOString())
const time = (at: number) => clockTime(new Date(at).toISOString())

let pointed = $state<number | null>(null)
const shown = $derived<Bar | undefined>(
  pointed === null ? undefined : bars[pointed]
)

function point(event: PointerEvent & { currentTarget: HTMLElement }) {
  const { left, width } = event.currentTarget.getBoundingClientRect()
  const index = Math.floor(((event.clientX - left) / width) * bars.length)
  pointed = Math.min(Math.max(index, 0), bars.length - 1)
}
</script>

<div
  class="relative h-14 touch-pan-y"
  role="img"
  aria-label={description}
  onpointermove={point}
  onpointerdown={point}
  onpointerleave={() => (pointed = null)}
>
  {#if pointed !== null}
    <div
      class="absolute -inset-y-1 rounded-sm bg-base-content/10"
      style:left="{(pointed / bars.length) * 100}%"
      style:width="{100 / bars.length}%"
    ></div>
  {/if}

  <!-- the round ends reach over the drawing, so it leaves room for them -->
  <svg
    viewBox="0 0 {bars.length} 100"
    preserveAspectRatio="none"
    class="absolute inset-x-0 top-0.75 h-12.5 w-full overflow-visible fill-none stroke-3 sm:stroke-5"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path d={unknown} class="stroke-base-content/25" vector-effect="non-scaling-stroke" />
    {#each paths as path (path.class)}
      <path d={path.d} class={path.class} vector-effect="non-scaling-stroke" />
    {/each}
  </svg>

  {#if shown && pointed !== null}
    {const uptime = $derived(uptimeOf(shown))}
    <div
      class={[
        "pointer-events-none absolute bottom-full z-10 mb-2 rounded-field bg-base-100 px-3 py-2 text-xs whitespace-nowrap shadow-lg ring-1 ring-base-content/10",
        pointed < bars.length / 2 ? "left-(--at)" : "right-(--rest)"
      ]}
      style:--at="{(pointed / bars.length) * 100}%"
      style:--rest="{(1 - (pointed + 1) / bars.length) * 100}%"
    >
      <p class="font-medium">
        {#if uptime === null}
          No data
        {:else if uptime === 1}
          Online
        {:else if uptime === 0}
          Offline
        {:else}
          Offline for {duration(shown.offline)}
        {/if}
      </p>
      <p class="mt-0.5 text-soft">
        <span class="text-faint">{day(shown.from)}</span>
        {time(shown.from)} to
        {#if day(shown.from) !== day(shown.to)}
          <span class="text-faint">{day(shown.to)}</span>
        {/if}
        {time(shown.to)}
      </p>
    </div>
  {/if}
</div>
