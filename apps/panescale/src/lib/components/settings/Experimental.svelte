<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import Switch from "#lib/components/ui/Switch.svelte"
import { KEPT_DAYS } from "#lib/uptime.ts"

let {
  uptime,
  canWrite
}: {
  uptime: { on: boolean; hasHistory: boolean; missingKey: string | null }
  canWrite: boolean
} = $props()
</script>

<Section title="Experimental">
  <div class="tile flex items-center justify-between gap-4 px-4 py-3">
    <div class="min-w-0">
      <p class="text-sm font-medium">Uptime history</p>
      <p class="text-sm text-faint">
        {#if uptime.missingKey}
          Needs {uptime.missingKey} on the server
        {:else}
          A tab on every machine, for the last {KEPT_DAYS} days
        {/if}
      </p>
    </div>
    <Switch
      on={uptime.on}
      label="Uptime history"
      action="?/setUptime"
      fields={{ on: String(!uptime.on) }}
      disabled={!canWrite || (Boolean(uptime.missingKey) && !uptime.on)}
    />
  </div>

  {#if uptime.hasHistory && canWrite}
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-faint">
        {#if !uptime.on}Nothing new is recorded{/if}
      </p>
      <ConfirmButton
        variant="button"
        action="?/forgetUptime"
        label="Delete history"
        confirmLabel="Delete history"
        consequence="Everything recorded for this server is gone."
      />
    </div>
  {/if}
</Section>
