<script lang="ts">
import CardForm from "#lib/components/settings/CardForm.svelte"
import { Draft } from "#lib/components/settings/draft.svelte.ts"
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

<CardForm
  action="?/save"
  submission={saving}
  draft={settings}
  label="Save DNS settings"
  canSave={canWrite}
>
  {#snippet fields()}
    <input type="hidden" name="base" value={JSON.stringify(settings.base)} />
    <input type="hidden" name="draft" value={JSON.stringify(settings.value)} />
  {/snippet}
  <DnsFields bind:dns={settings.value} disabled={!canWrite} />
</CardForm>
