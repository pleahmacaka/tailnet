<script lang="ts">
/** How much of a whole there is, as three quarters of a circle. */
let {
  value,
  total,
  noun,
  caption
}: {
  value: number
  total: number
  noun: string
  /** What the counted ones are, as in "5 of 7 machines connected". */
  caption: string
} = $props()

const RADIUS = 42
const SWEEP = 0.75
const LENGTH = 2 * Math.PI * RADIUS

const share = $derived(total > 0 ? Math.min(value / total, 1) : 0)
const dashes = (part: number) => `${LENGTH * SWEEP * part} ${LENGTH}`
</script>

<div class="relative size-28" role="img" aria-label="{value} of {total} {noun} {caption}">
  <svg viewBox="0 0 100 100" class="size-full rotate-135 text-accent" aria-hidden="true">
    <circle
      cx="50"
      cy="50"
      r={RADIUS}
      fill="none"
      stroke="currentColor"
      stroke-width="7"
      stroke-linecap="round"
      stroke-dasharray={dashes(1)}
      opacity="0.2"
    />
    {#if share > 0}
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill="none"
        stroke="currentColor"
        stroke-width="7"
        stroke-linecap="round"
        stroke-dasharray={dashes(share)}
        class="transition-[stroke-dasharray] duration-500"
      />
    {/if}
  </svg>
  <div
    class="absolute inset-0 flex flex-col items-center justify-center proportional-nums"
    aria-hidden="true"
  >
    <p class="pt-1 text-3xl leading-none font-semibold tracking-tight">
      {value}<span class="text-sm font-normal tracking-normal text-base-content/70">/{total}</span>
    </p>
    <p class="absolute bottom-1.5 text-xs text-base-content/70">{caption}</p>
  </div>
</div>
