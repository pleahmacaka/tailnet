<script lang="ts">
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_SUMMARIES } from "#lib/planes.ts"

let { data, children } = $props()

const plane = $derived(data.plane)
</script>

<div
  class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-primary/25 bg-primary/8 px-6 py-2 text-xs"
>
  <PlaneMark kind={plane.kind} class="size-4 text-primary" />
  <span class="font-semibold">{plane.label}</span>
  <span class="text-base-content/70">{PLANE_SUMMARIES[plane.kind]}</span>
  <span class="flex-1"></span>
  <span class="truncate text-base-content/70">{plane.target}</span>
  {#if plane.health.version}
    <span class="text-base-content/70">{plane.health.version}</span>
  {/if}
  <HealthDot health={plane.health} />
</div>

<div class="mx-auto flex w-full max-w-6xl flex-col gap-5 p-6">
  {@render children()}
</div>
