<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import Switch from "#lib/components/ui/Switch.svelte"
import { KEPT_DAYS } from "#lib/uptime.ts"

let {
  uptime,
  canWrite
}: {
  uptime: { on: boolean; hasHistory: boolean }
  canWrite: boolean
} = $props()
</script>

<Section
  title="Experimental"
  hint="Parts of PaneScale that are new and may still change. The server is left alone."
>
  <div class="tile flex items-center justify-between gap-4 px-4 py-3">
    <div class="min-w-0">
      <p class="text-sm font-medium">Uptime history</p>
      <p class="text-sm text-faint">
        Checks every minute which machines are online, and keeps when each one
        came and went for {KEPT_DAYS} days. Adds the page Uptime.
      </p>
    </div>
    <Switch
      on={uptime.on}
      label="Uptime history"
      action="?/setUptime"
      fields={{ on: String(!uptime.on) }}
      disabled={!canWrite}
    />
  </div>

  {#if uptime.hasHistory && canWrite}
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-soft">
        {uptime.on
          ? "What was recorded so far can be removed."
          : "Nothing new is recorded. What there is stays until you delete it."}
      </p>
      <ConfirmButton
        variant="button"
        action="?/forgetUptime"
        label="Delete history"
        confirmLabel="Delete history"
        consequence="Every start and end recorded for this server is gone. The machines themselves are not touched."
      />
    </div>
  {/if}
</Section>
