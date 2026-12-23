<script lang="ts">
import { Draft } from "#lib/components/settings/draft.svelte.ts"
import SaveBar from "#lib/components/settings/SaveBar.svelte"
import type { DnsSettings } from "#lib/server/headscale-config/sections.ts"
import { Submission } from "#lib/submit.svelte.ts"
import DnsFields from "./DnsFields.svelte"

let { dns, canWrite }: { dns: DnsSettings; canWrite: boolean } = $props()

const settings = new Draft(() => dns)

const saving = new Submission({
  keepValues: true,
  onsuccess: () => settings.reset()
})
</script>

<form
  method="POST"
  action="?/save"
  class="flex flex-col gap-2.5"
  {@attach saving.attach}
>
  <input type="hidden" name="base" value={JSON.stringify(settings.base)} />
  <input type="hidden" name="draft" value={JSON.stringify(settings.value)} />
  <DnsFields bind:dns={settings.value} disabled={!canWrite} />
  {#if canWrite}
    <SaveBar
      standalone
      dirty={settings.dirty}
      stale={settings.stale}
      busy={saving.busy}
      reason={saving.reason}
      label="Save DNS settings"
      ondiscard={() => settings.reset()}
    />
  {/if}
</form>
