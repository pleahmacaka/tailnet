<script lang="ts">
import Activity from "@lucide/svelte/icons/activity"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import EmptyState from "#lib/components/ui/EmptyState.svelte"
import RangeTabs from "#lib/components/uptime/RangeTabs.svelte"
import UptimeLegend from "#lib/components/uptime/UptimeLegend.svelte"
import UptimeRow from "#lib/components/uptime/UptimeRow.svelte"
import { nounFor } from "#lib/tailnet/format.ts"

let { data } = $props()

const offline = $derived(data.machines.filter(({ online }) => !online).length)
</script>

<svelte:head>
  <title>Uptime | {data.plane.label} | PaneScale</title>
</svelte:head>

<PageHeader
  title="Uptime"
  facts={[
    { count: data.machines.length, text: nounFor(data.machines.length, "machine") },
    ...(offline ? [{ count: offline, text: "offline", tone: "warning" as const }] : [])
  ]}
/>

{#if data.machines.length}
  <div class="panel flex flex-col gap-2.5 p-1.5 md:p-2">
    <div class="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 pb-1">
      <RangeTabs range={data.range} />
      <UptimeLegend />
    </div>
    <ul class="entries">
      {#each data.machines as machine (machine.id)}
        <UptimeRow
          {machine}
          window={data.window}
          href="/{data.plane.kind}/machines/{machine.id}"
        />
      {/each}
    </ul>
  </div>
{:else}
  <EmptyState
    icon={Activity}
    title="No machines yet"
    hint="Once one has joined, this shows when it was online."
  />
{/if}
