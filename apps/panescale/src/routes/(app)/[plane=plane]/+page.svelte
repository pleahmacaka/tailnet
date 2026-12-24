<script lang="ts">
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import Section from "#lib/components/layout/Section.svelte"
import ActivityFeed from "#lib/components/overview/ActivityFeed.svelte"
import AttentionRows from "#lib/components/overview/AttentionRows.svelte"
import MachineRoster from "#lib/components/overview/MachineRoster.svelte"
import StatCard from "#lib/components/overview/StatCard.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import { plural } from "#lib/tailnet/format.ts"
import { CONNECTED_MACHINES, MACHINES_IN_NEED } from "#lib/tailnet/overview.ts"

const SHOWN_ATTENTION = 6
const MIN_EVENTS = 6

let { data } = $props()

const base = $derived(`/${data.plane.kind}`)
const overview = $derived(data.overview)
const { machines, people, keys, routes, attention } = $derived(overview)

const pressing = $derived(attention.slice(0, SHOWN_ATTENTION))

// one for every row beside them, and two in place of the second heading
const events = $derived(
  Math.max(
    pressing.length + (pressing.length && 2) + overview.roster.length,
    MIN_EVENTS
  )
)

const share = ({ connected, total }: typeof machines, noun: string) =>
  `${connected} of ${total} ${noun} connected`
</script>

<svelte:head><title>Overview | {data.plane.label} | PaneScale</title></svelte:head>

{#snippet all(href: string, count: number)}
  <a class="link text-xs text-soft" {href}>All {count}</a>
{/snippet}

<PageHeader
  title="Overview"
  facts={[
    { text: data.plane.target },
    ...(attention.length || !machines.total ? [] : [{ text: "All good", tone: "success" as const }])
  ]}
/>

<div class="@container/page flex flex-col gap-2.5">
  <div class="grid grid-cols-2 gap-2.5 @2xl/page:grid-cols-4">
    <StatCard
      title="Machines"
      href="{base}/machines{CONNECTED_MACHINES}"
      value={machines.connected}
      total={machines.total}
      label={share(machines, "machines")}
    >
      connected
    </StatCard>
    <StatCard
      title="People"
      href="{base}/users"
      value={people && people.connected}
      total={people?.total}
      label={people ? share(people, "people") : undefined}
    >
      connected
    </StatCard>
    <StatCard title="Auth keys" href="{base}/keys" value={keys && keys.active}>
      {#if keys?.nextExpiry}
        next expires <RelativeTime timestamp={keys.nextExpiry} />
      {:else if keys?.active}
        none expires
      {/if}
    </StatCard>
    <StatCard
      title="Routes"
      href="{base}/machines?filter=routers"
      value={routes.approved}
    >
      {#snippet aside()}
        {#if routes.waiting}
          <span class="mr-0.5 inline-block size-1.5 rounded-full bg-warning align-middle"></span>
          {routes.waiting} waiting
        {/if}
      {/snippet}
      {#if routes.exitNodes}
        {plural(routes.exitNodes, "exit node")}
      {:else}
        approved
      {/if}
    </StatCard>
  </div>

  <div class="grid grid-cols-1 items-start gap-2.5 @4xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <div class="flex min-w-0 flex-col gap-2.5">
      {#if attention.length}
        <Section title="Needs attention">
          {#snippet action()}
            {#if attention.length > SHOWN_ATTENTION}
              {@render all(`${base}/machines${MACHINES_IN_NEED}`, attention.length)}
            {/if}
          {/snippet}
          <AttentionRows items={pressing} />
        </Section>
      {/if}

      <Section title="Machines">
        {#snippet action()}
          {#if machines.total > overview.roster.length}
            {@render all(`${base}/machines`, machines.total)}
          {/if}
        {/snippet}
        {#if overview.roster.length}
          <MachineRoster machines={overview.roster} base="{base}/machines" />
        {:else}
          <p class="text-sm text-faint">None yet</p>
        {/if}
      </Section>
    </div>

    <div class="grid grid-cols-1 self-stretch">
      <Section title="Recent activity">
        {#if overview.activity.length}
          <ActivityFeed activity={overview.activity.slice(0, events)} />
        {:else}
          <p class="text-sm text-faint">Nothing yet</p>
        {/if}
      </Section>
    </div>
  </div>
</div>
