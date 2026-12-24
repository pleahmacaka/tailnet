<script lang="ts">
import CircleCheck from "@lucide/svelte/icons/circle-check"
import KeyRound from "@lucide/svelte/icons/key-round"
import LogIn from "@lucide/svelte/icons/log-in"
import Shield from "@lucide/svelte/icons/shield"
import Unplug from "@lucide/svelte/icons/unplug"
import UserPlus from "@lucide/svelte/icons/user-plus"
import type { Snippet } from "svelte"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import Section from "#lib/components/layout/Section.svelte"
import AttentionList from "#lib/components/machines/AttentionList.svelte"
import Gauge from "#lib/components/ui/Gauge.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import { PLANE_SUMMARIES } from "#lib/planes.ts"
import { plural } from "#lib/tailnet/format.ts"
import {
  type Activity,
  CONNECTED_MACHINES,
  MACHINES_IN_NEED
} from "#lib/tailnet/overview.ts"

const SHOWN_ATTENTION = 6

let { data } = $props()

const kind = $derived(data.plane.kind)
const overview = $derived(data.overview)
const routes = $derived(overview.routes)

const ICONS: Record<Activity["kind"], typeof LogIn> = {
  joined: LogIn,
  offline: Unplug,
  person: UserPlus,
  key: KeyRound,
  policy: Shield
}
</script>

<svelte:head><title>Overview | {data.plane.label} | PaneScale</title></svelte:head>

{#snippet figure(title: string, href: string, content: Snippet)}
  <a
    {href}
    class="panel flex min-h-44 flex-col gap-2 px-5 py-4 transition-colors hover:bg-base-200"
  >
    <h2 class="text-sm font-medium text-soft">{title}</h2>
    <div class="flex flex-1 flex-col items-center justify-center">{@render content()}</div>
  </a>
{/snippet}

{#snippet number(value: number)}
  <p
    class={["text-4xl font-semibold tracking-tight proportional-nums", !value && "text-faint"]}
  >
    {value}
  </p>
{/snippet}

{#snippet note(text: string)}
  <p class="mt-1 text-center text-xs text-faint">{text}</p>
{/snippet}

{#snippet unreadable()}
  {@render note("The key PaneScale uses may not read this")}
{/snippet}

{#snippet machines()}
  <Gauge
    value={overview.machines.connected}
    total={overview.machines.total}
    noun="machines"
    caption="connected"
  />
{/snippet}

{#snippet people()}
  {#if overview.people}
    <Gauge
      value={overview.people.connected}
      total={overview.people.total}
      noun="people"
      caption="connected"
    />
  {:else}
    {@render unreadable()}
  {/if}
{/snippet}

{#snippet keys()}
  {#if overview.keys}
    {@render number(overview.keys.active)}
    <p class="mt-1 text-center text-xs text-faint">
      {#if overview.keys.nextExpiry}
        Next one expires <RelativeTime timestamp={overview.keys.nextExpiry} />
      {:else}
        {overview.keys.active ? "None of them expires" : "None can be used to join"}
      {/if}
    </p>
  {:else}
    {@render unreadable()}
  {/if}
{/snippet}

{#snippet networks()}
  {@render number(routes.approved)}
  {@render note(routes.exitNodes ? plural(routes.exitNodes, "exit node") : "No exit node")}
  {#if routes.waiting}
    <p class="mt-0.5 text-center text-xs text-soft">
      <span class="mr-0.5 inline-block size-1.5 rounded-full bg-warning align-middle"></span>
      {routes.waiting} waiting for approval
    </p>
  {/if}
{/snippet}

<PageHeader title="Overview" facts={[{ text: PLANE_SUMMARIES[kind] }, { text: data.plane.target }]} />

<div class="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
  {@render figure("Machines", `/${kind}/machines${CONNECTED_MACHINES}`, machines)}
  {@render figure("People", `/${kind}/users`, people)}
  {@render figure("Active auth keys", `/${kind}/keys`, keys)}
  {@render figure("Routed networks", `/${kind}/machines?filter=routers`, networks)}
</div>

<div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
  <Section title="Needs attention">
    {#snippet action()}
      {#if overview.attention.length > SHOWN_ATTENTION}
        <a class="link text-xs" href="/{kind}/machines{MACHINES_IN_NEED}">
          All {overview.attention.length}
        </a>
      {/if}
    {/snippet}

    {#if overview.attention.length}
      <ul class="entries">
        {#each overview.attention.slice(0, SHOWN_ATTENTION) as item (item.id)}
          <li>
            <a
              href={item.href}
              class="tile flex h-full flex-col justify-center gap-0.5 px-4 py-2 transition-colors hover:bg-base-300/70"
            >
              <span class="truncate text-sm font-medium">{item.title}</span>
              <AttentionList attention={item.reasons} compact />
            </a>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="flex items-center gap-2 text-sm text-soft">
        <CircleCheck class="size-4 shrink-0 text-success" />
        Nothing to approve, renew or fix.
      </p>
    {/if}
  </Section>

  <Section
    title="Recent activity"
    hint="From the dates the server keeps. A rename or a deletion leaves none."
  >
    {#if overview.activity.length}
      <ul class="flex flex-col">
        {#each overview.activity as item (item.id)}
          {const Icon = $derived(ICONS[item.kind])}
          <li>
            <a
              href={item.href}
              class="-mx-2 flex min-h-10 items-center gap-3 rounded-field px-2 py-1.5 text-sm transition-colors hover:bg-base-200"
            >
              <Icon class="size-4 shrink-0 text-faint" />
              <span class="min-w-0 flex-1 truncate">
                <span class="font-medium">{item.subject}</span>
                <span class="text-soft">{item.event}</span>
              </span>
              <span class="shrink-0 text-xs text-faint">
                <RelativeTime timestamp={item.at} />
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-sm text-faint">Nothing has happened here yet.</p>
    {/if}
  </Section>
</div>
