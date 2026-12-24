<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left"
import Pencil from "@lucide/svelte/icons/pencil"
import ShieldCheck from "@lucide/svelte/icons/shield-check"
import Section from "#lib/components/layout/Section.svelte"
import Address from "#lib/components/machines/Address.svelte"
import AttentionList from "#lib/components/machines/AttentionList.svelte"
import KeyExpiry from "#lib/components/machines/KeyExpiry.svelte"
import RenameMachine from "#lib/components/machines/RenameMachine.svelte"
import RouteList from "#lib/components/machines/RouteList.svelte"
import TagEditor from "#lib/components/machines/TagEditor.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import CopyField from "#lib/components/ui/CopyField.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import RangeTabs from "#lib/components/uptime/RangeTabs.svelte"
import SpanList from "#lib/components/uptime/SpanList.svelte"
import UptimeBars from "#lib/components/uptime/UptimeBars.svelte"
import UptimeLegend from "#lib/components/uptime/UptimeLegend.svelte"
import PersonButton from "#lib/components/users/PersonButton.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { bytes, dateTime, osName, shortVersion } from "#lib/tailnet/format.ts"
import type { HostInfo } from "#lib/tailnet/hosts.ts"
import { isHeadscaleBefore } from "#lib/tailnet/version.ts"
import { percent, summarize } from "#lib/uptime.ts"

let { data } = $props()

const kind = $derived(data.plane.kind)
const machine = $derived(data.machine)
const base = $derived(`/${kind}/machines`)
const editable = $derived(data.canWrite && !machine.external)

// 0.28 expires the key at once when asked to turn expiry off
const isOldHeadscale = $derived(
  kind === "headscale" && isHeadscaleBefore(data.plane.health.version, 29)
)

let renaming = $state(false)

const approving = new Submission()

const PATHS: Partial<Record<HostInfo["connection"], string>> = {
  direct: "Direct",
  "peer-relay": "Through a peer relay",
  relay: "Relayed"
}

const raw = $derived(
  [
    { label: "Machine id", value: machine.id },
    { label: "Node key", value: data.details.nodeKey },
    { label: "Machine key", value: data.details.machineKey },
    { label: "Disco key", value: data.details.discoKey }
  ].filter(entry => entry.value)
)
</script>

<svelte:head>
  <title>{machine.name} | {data.plane.label} | PaneScale</title>
</svelte:head>

{#snippet fact(label: string, value: string, title = "")}
  {#if value}
    <div class="flex flex-col">
      <dt class="text-xs text-faint">{label}</dt>
      <dd class="text-sm break-words" title={title || undefined}>{value}</dd>
    </div>
  {/if}
{/snippet}

<header class="panel flex flex-col gap-3 px-5 py-4">
  <a
    href={base}
    class="flex items-center gap-1.5 self-start text-sm text-soft hover:text-base-content"
  >
    <ArrowLeft class="size-4" />
    Machines
  </a>

  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="flex min-w-0 flex-col gap-1.5">
      <h1 class="text-xl font-semibold tracking-tight break-words">{machine.name}</h1>
      <p class="flex flex-wrap items-center gap-x-2 text-sm text-soft">
        <span
          class={[
            "size-2 rounded-full",
            machine.online ? "bg-success" : "bg-base-content/30"
          ]}
        ></span>
        {#if machine.online}
          Connected
        {:else if machine.lastSeen}
          Offline
          <span class="ml-1 text-faint">
            Last seen <RelativeTime timestamp={machine.lastSeen} />
          </span>
        {:else}
          Never seen
        {/if}
      </p>
      <AttentionList attention={machine.attention} />
    </div>

    {#if editable}
      <div class="flex flex-wrap gap-2">
        {#if !machine.authorized}
          <form method="POST" action="?/setAuthorized" {@attach approving.attach}>
            <input type="hidden" name="authorized" value="true" />
            <button class="btn btn-primary btn-sm gap-1.5" disabled={approving.busy}>
              <ShieldCheck class="size-4" />
              Approve device
            </button>
          </form>
        {/if}
        <button
          type="button"
          class="btn btn-sm gap-1.5"
          onclick={() => (renaming = true)}
        >
          <Pencil class="size-3.5" />
          Rename
        </button>
      </div>
    {/if}
  </div>
</header>

{#if machine.external}
  <p class="panel px-5 py-4 text-sm">
    This machine is shared in from another tailnet. Only that tailnet can rename,
    tag, expire or remove it, so everything here is read only.
  </p>
{/if}

<div class="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1fr)_20rem]">
  <div class="flex min-w-0 flex-col gap-2.5 lg:order-last">
    <Section title="Addresses">
      <div class="flex flex-col items-start gap-1">
        {#each machine.addresses as address (address)}
          <Address {address} />
        {/each}
        {#if machine.fqdn}
          <Address address={machine.fqdn} />
        {/if}
      </div>
    </Section>

    <Section title="Overview">
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-1">
        <div class="flex flex-col">
          <dt class="text-xs text-faint">Belongs to</dt>
          <dd class="text-sm break-words">
            {#if machine.owner}
              <PersonButton person={machine.owner} {kind} />
            {:else}
              Its tags
            {/if}
          </dd>
        </div>
        {#if machine.hostname !== machine.name}
          {@render fact("Name it reports", machine.hostname)}
        {/if}
        {#if machine.os}
          <div class="flex flex-col">
            <dt class="text-xs text-faint">System</dt>
            <dd class="flex items-center gap-1.5 text-sm">
              <SystemIcon os={machine.os} />
              {osName(machine.os)}
            </dd>
          </div>
        {/if}
        {#if data.system}
          {@render fact("System version", data.system.osVersion)}
        {/if}
        {@render fact("Client", shortVersion(machine.clientVersion), machine.clientVersion)}
        {@render fact("Lifetime", machine.ephemeral ? "Removed once it goes offline" : "")}
        {@render fact("Joined", machine.createdAt ? dateTime(machine.createdAt) : "")}
        {@render fact("Joined with", data.details.registeredWith)}
        {@render fact("Auth key", data.details.authKey)}
      </dl>
    </Section>

    {#if data.host}
      {const host = $derived(data.host)}
      <Section title="Connection" hint="As the machine PaneScale runs on sees it">
        {#if host.isSelf}
          <p class="text-sm">PaneScale runs on this machine.</p>
        {:else}
          {#if host.connection === "idle"}
            <p class="text-sm text-soft">
              No traffic between the two right now, so there is no path to show.
            </p>
          {/if}
          <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
            {#if host.connection !== "idle"}
              {@render fact("Path", PATHS[host.connection] ?? "")}
              {@render fact("Via", host.via)}
            {/if}
            {@render fact("Received", bytes(host.rxBytes))}
            {@render fact("Sent", bytes(host.txBytes))}
          </dl>
        {/if}
      </Section>
    {/if}
  </div>

  <div class="flex min-w-0 flex-col gap-2.5">
    {#if data.uptime}
      {const { range, spans, window } = $derived(data.uptime)}
      {const { uptime } = $derived(summarize(spans, window))}
      <Section
        title="Uptime"
        hint={uptime === null ? "Nothing recorded in this period" : `Online ${percent(uptime)} of the recorded time`}
      >
        {#snippet action()}
          <RangeTabs {range} />
        {/snippet}
        <UptimeBars {spans} {window} />
        <UptimeLegend />
        {#if spans.length}
          <SpanList {spans} now={window.now} />
        {/if}
      </Section>
    {/if}

    <Section
      title="Routes"
      hint="Networks others can reach through this machine once you approve them"
    >
      <RouteList {machine} {base} {editable} />
      {#if data.policy.autoApprovesRoutes && machine.routes.length && editable}
        <p class="text-sm text-soft">
          The policy approves some routes on its own, so one you turn off here can
          come back.
        </p>
      {/if}
    </Section>

    <Section title="Tags" hint="What access rules know it by, in place of a user">
      <TagEditor {machine} {kind} tags={data.policy.tags} {editable} />
    </Section>

    <Section title="Key" hint="The machine has to sign in again when its key expires">
      <KeyExpiry
        {machine}
        details={data.details}
        {kind}
        canTurnOff={!isOldHeadscale}
        {editable}
      />
    </Section>

    <details class="group panel">
      <summary class="cursor-pointer px-5 py-4 text-sm font-semibold">
        Keys and ids
      </summary>
      <div class="flex flex-col gap-3 px-5 pb-5">
        {#each raw as entry (entry.label)}
          <CopyField label={entry.label} value={entry.value} />
        {/each}
      </div>
    </details>

    {#if editable}
      <Section title="Danger zone" tone="breaking">
        {#if data.deviceApproval && machine.authorized}
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm">
              Withdrawing approval cuts it off until an administrator approves it
              again.
            </p>
            <ConfirmButton
              variant="button"
              action="?/setAuthorized"
              label="Withdraw approval"
              confirmLabel="Withdraw approval"
              consequence="{machine.name} loses access to the tailnet until someone approves it again. It keeps its addresses, name and tags."
              fields={{ authorized: "false" }}
            />
          </div>
        {/if}
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-sm">Removes the machine from the tailnet for good.</p>
          <ConfirmButton
            variant="button"
            action="{base}?/delete"
            label="Delete machine"
            confirmLabel="Delete machine"
            consequence="{machine.name} loses its addresses, name and approved routes, and has to join as new to come back.{machine.isSelf
              ? ' PaneScale runs on this machine, so if you reach it over this tailnet you lose this page too.'
              : ''}"
            fields={{ id: machine.id }}
          />
        </div>
      </Section>
    {/if}
  </div>
</div>

{#if renaming}
  <RenameMachine {machine} onclose={() => (renaming = false)} />
{/if}
