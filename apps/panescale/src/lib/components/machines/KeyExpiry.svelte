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

const saving = new Submission({
  onsuccess() {
    picked = ""
    picking = false
  }
})

// what a datetime-local input holds: local time without a zone
let picked = $state("")
let picking = $state(false)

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
    machine.isSelf ? " PaneScale runs here, so you may lose this page." : ""
  }`
)
</script>

{#snippet when(word: string, date: string)}
  <span class="flex flex-wrap gap-x-3">
    <span>{word} <RelativeTime timestamp={date} /></span>
    <span class="text-faint">{dateTime(date)}</span>
  </span>
{/snippet}

<section class="panel flex flex-col gap-3 px-5 py-3.5">
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
    <div class="min-w-0 text-sm">
      <h2 class="font-semibold">Key expiry</h2>
      {#if isExpired && machine.expires}
        <Status tone="error">
          {@render when("Expired", machine.expires)}
        </Status>
      {:else}
        <p class="text-soft">
          {#if machine.expires}
            {@render when("Expires", machine.expires)}
          {:else}
            Never expires
          {/if}
        </p>
      {/if}
      {#if editable && isExpired && kind === "headscale"}
        <p class="text-faint">A later date lets it back in</p>
      {:else if editable && machine.expires && !canTurnOff}
        <p class="text-faint">Turning it off needs Headscale 0.29</p>
      {/if}
    </div>

    {#if editable}
      <div class="flex flex-wrap items-center gap-2">
        {#if kind === "headscale"}
          <button type="button" class="btn btn-sm" onclick={() => (picking = !picking)}>
            {picking ? "Cancel" : "Pick a date"}
          </button>
        {/if}
        {#if !isExpired}
          <ConfirmButton
            variant="button"
            action="?/expire"
            label="Expire now"
            confirmLabel="Expire key"
            {consequence}
          />
        {/if}
        {#if canTurnOff || !machine.expires}
          <Switch
            on={machine.expires !== null}
            label="Key expiry"
            action="?/setKeyExpiry"
            fields={{ enabled: String(machine.expires === null) }}
            confirm={!machine.expires && storedHasPassed && kind === "tailscale"
              ? {
                  title: `Turn on key expiry for ${machine.name}`,
                  consequence: "Its old date has passed, so it is cut off until someone signs in on it.",
                  confirmLabel: "Turn on and cut off"
                }
              : null}
          />
        {/if}
      </div>
    {/if}
  </div>

  {#if editable && kind === "headscale" && picking}
    <form
      method="POST"
      action="?/expireAt"
      class="flex flex-wrap items-center gap-x-4 gap-y-2"
      {@attach saving.attach}
    >
      <div class="flex flex-wrap gap-2">
        <input
          aria-label="Expires"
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
</section>
