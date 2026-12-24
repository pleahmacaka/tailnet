<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import Status from "#lib/components/ui/Status.svelte"
import Switch from "#lib/components/ui/Switch.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { dateTime } from "#lib/tailnet/format.ts"
import {
  expiryConsequence,
  type MachineDetails,
  type MachineView
} from "#lib/tailnet/machines.ts"

let {
  machine,
  details,
  kind,
  canTurnOff,
  editable
}: {
  machine: MachineView
  details: MachineDetails
  kind: ControlPlaneKind
  canTurnOff: boolean
  editable: boolean
} = $props()

const PRESETS = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 180, label: "180 days" },
  { days: 365, label: "1 year" }
]

const saving = new Submission({ onsuccess: () => (picked = "") })

// what a datetime-local input holds: local time without a zone
let picked = $state("")

const isExpired = $derived(
  machine.expires !== null && Date.parse(machine.expires) <= Date.now()
)
const storedHasPassed = $derived(
  details.storedExpiry !== null &&
    Date.parse(details.storedExpiry) <= Date.now()
)

function pick(days: number) {
  const date = new Date(Date.now() + days * 86_400_000)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  picked = date.toISOString().slice(0, 16)
}

const consequence = $derived(
  `${expiryConsequence(kind)}${
    machine.isSelf
      ? " PaneScale runs on this machine, so if you reach it over this tailnet you lose this page too."
      : ""
  }`
)
</script>

{#snippet when(word: string, date: string)}
  <span class="flex flex-wrap gap-x-3">
    <span>{word} <RelativeTime timestamp={date} /></span>
    <span class="text-faint">{dateTime(date)}</span>
  </span>
{/snippet}

<div class="tile flex items-center justify-between gap-4 px-4 py-3">
  <div class="min-w-0 text-sm">
    <p class="font-medium">Key expiry</p>
    {#if isExpired && machine.expires}
      <Status tone="error">
        {@render when("Expired", machine.expires)}
      </Status>
    {:else}
      <p class="text-soft">
        {#if machine.expires}
          {@render when("Expires", machine.expires)}
        {:else}
          Off. The key never expires.
        {/if}
      </p>
    {/if}
  </div>
  {#if editable && (canTurnOff || !machine.expires)}
    <Switch
      on={machine.expires !== null}
      label="Key expiry"
      action="?/setKeyExpiry"
      fields={{ enabled: String(machine.expires === null) }}
      confirm={!machine.expires && storedHasPassed && kind === "tailscale"
        ? {
            title: `Turn on key expiry for ${machine.name}`,
            consequence: "The date its key had before has passed, so this cuts the machine off until someone signs in on it.",
            confirmLabel: "Turn on and cut off"
          }
        : null}
    />
  {/if}
</div>

{#if editable && isExpired && kind === "headscale"}
  <p class="text-sm">
    Set a later date{canTurnOff ? " or turn expiry off" : ""} to let it back in
    without anyone signing in on it.
  </p>
{/if}

{#if editable && machine.expires && !canTurnOff}
  <p class="text-sm text-soft">
    Turning expiry off needs Headscale 0.29 or newer. A date far ahead comes close.
  </p>
{/if}

{#if editable && !machine.expires}
  <p class="text-sm text-soft">
    {#if kind === "headscale"}
      Turning it on gives the key 180 days from now.
    {:else if details.storedExpiry && storedHasPassed}
      Tailscale brings back the date the key had before, which was
      {dateTime(details.storedExpiry)}. That has passed, so turning it on cuts the
      machine off until someone signs in on it.
    {:else if details.storedExpiry}
      Turning it on brings back the date the key had before,
      {dateTime(details.storedExpiry)}.
    {/if}
  </p>
{/if}

{#if editable && kind === "headscale"}
  <form
    method="POST"
    action="?/expireAt"
    class="flex flex-col gap-2"
    {@attach saving.attach}
  >
    <label class="text-sm font-medium" for="expires-at">Expire on a set date</label>
    <div class="flex flex-wrap items-center gap-2">
      <input
        id="expires-at"
        type="datetime-local"
        class="input input-sm w-56"
        required
        bind:value={picked}
      />
      <input
        type="hidden"
        name="when"
        value={picked ? new Date(picked).toISOString() : ""}
      />
      <button class="btn btn-sm" disabled={saving.busy || !picked}>Set date</button>
    </div>
    <div class="flex flex-wrap gap-1.5">
      {#each PRESETS as preset (preset.days)}
        <button type="button" class="btn btn-ghost btn-xs" onclick={() => pick(preset.days)}>
          {preset.label}
        </button>
      {/each}
    </div>
  </form>
{/if}

{#if editable && !isExpired}
  <div>
    <ConfirmButton
      variant="button"
      action="?/expire"
      label="Expire key now"
      confirmLabel="Expire key"
      {consequence}
    />
  </div>
{/if}
