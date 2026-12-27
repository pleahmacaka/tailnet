<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import KeyExpiry from "#lib/components/machines/KeyExpiry.svelte"
import MachineFacts from "#lib/components/machines/MachineFacts.svelte"
import MachineHeader from "#lib/components/machines/MachineHeader.svelte"
import RouteList from "#lib/components/machines/RouteList.svelte"
import TagEditor from "#lib/components/machines/TagEditor.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import CopyField from "#lib/components/ui/CopyField.svelte"
import UptimeHistory from "#lib/components/uptime/UptimeHistory.svelte"
import { isHeadscaleBefore } from "#lib/tailnet/version.ts"

let { data } = $props()

const kind = $derived(data.plane.kind)
const machine = $derived(data.machine)
const base = $derived(`/${kind}/machines`)
const editable = $derived(data.canWrite && !machine.external)

// 0.28 expires the key at once when asked to turn expiry off
const isOldHeadscale = $derived(
  kind === "headscale" && isHeadscaleBefore(data.plane.health.version, 29)
)

const ids = $derived(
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

<MachineHeader {machine} {kind} tabs={data.tabs} tab={data.tab} {editable} />

{#if data.uptime}
  <UptimeHistory {...data.uptime} />
{:else if data.policy}
  <Section title="Details">
    <MachineFacts
      {machine}
      details={data.details}
      host={data.host}
      osVersion={data.system?.osVersion ?? ""}
    />
    <TagEditor {machine} {kind} tags={data.policy.tags} {editable} />
  </Section>

  {#if machine.routes.length}
    <Section
      title="Routes"
      hint={data.policy.autoApprovesRoutes && editable
        ? "The policy may approve a route again"
        : ""}
    >
      <RouteList {machine} {base} {editable} />
    </Section>
  {:else}
    <section class="panel flex items-center gap-4 px-5 py-3.5 text-sm">
      <h2 class="font-semibold">Routes</h2>
      <p class="text-faint">None advertised</p>
    </section>
  {/if}
{:else}
  <KeyExpiry
    {machine}
    details={data.details}
    {kind}
    canTurnOff={!isOldHeadscale}
    {editable}
  />

  <Section title="IDs">
    <div class="@container">
      <div class="grid gap-3 @2xl:grid-cols-2">
        {#each ids as { label, value } (label)}
          <CopyField {label} {value} />
        {/each}
      </div>
    </div>
  </Section>

  {#if editable}
    <section
      class="panel flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
    >
      <h2 class="text-sm font-semibold text-error">Danger zone</h2>
      <div class="flex flex-wrap gap-2">
        {#if data.deviceApproval && machine.authorized}
          <ConfirmButton
            variant="button"
            action="?/setAuthorized"
            label="Withdraw approval"
            confirmLabel="Withdraw approval"
            consequence="{machine.name} is cut off until someone approves it again."
            fields={{ authorized: "false" }}
          />
        {/if}
        <ConfirmButton
          variant="button"
          action="{base}?/delete"
          label="Delete machine"
          confirmLabel="Delete machine"
          consequence="{machine.name} loses its addresses, name and routes, and can only join as new.{machine.isSelf
            ? ' PaneScale runs here, so you may lose this page.'
            : ''}"
          fields={{ id: machine.id }}
        />
      </div>
    </section>
  {/if}
{/if}
