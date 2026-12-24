<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfigForm from "#lib/components/settings/ConfigForm.svelte"
import { Draft } from "#lib/components/settings/draft.svelte.ts"
import RestartNotice from "#lib/components/settings/RestartNotice.svelte"
import SaveBar from "#lib/components/settings/SaveBar.svelte"
import type {
  RecordsView,
  RestartState
} from "#lib/server/headscale-config/index.ts"
import type { DnsSettings } from "#lib/server/headscale-config/sections.ts"
import { Submission } from "#lib/submit.svelte.ts"
import DnsFields from "./DnsFields.svelte"
import RecordFields from "./RecordFields.svelte"

let {
  dns,
  records,
  path,
  locked,
  restart,
  canWrite
}: {
  dns: DnsSettings
  records: RecordsView
  path: string
  locked: string | null
  restart: RestartState
  canWrite: boolean
} = $props()

const VIEWER = "View only"

const settings = new Draft(() => dns)
const names = new Draft(() => records.records)

const settingsLock = $derived(canWrite ? locked : VIEWER)
const recordsLock = $derived(canWrite ? records.locked : VIEWER)

const saving = new Submission({
  keepValues: true,
  onsuccess: () => names.reset()
})
</script>

<RestartNotice {restart} {path} {canWrite} />

{#if settingsLock && canWrite}
  <p class="panel px-5 py-4 text-sm text-soft">
    {settingsLock}
  </p>
{/if}

<ConfigForm
  section="dns"
  draft={settings}
  locked={settingsLock}
  {restart}
  cards
>
  <DnsFields bind:dns={settings.value} disabled={settingsLock !== null} />

  {#snippet beside()}
    <Section title="Extra records" hint={records.file ?? ""}>
      {#if records.locked && canWrite && records.locked !== locked}
        <p class="text-sm break-words text-soft">{records.locked}</p>
      {/if}
      {#if records.file}
        <form
          method="POST"
          action="?/records"
          class="flex flex-col gap-1.5"
          {@attach saving.attach}
        >
          <input type="hidden" name="base" value={JSON.stringify(names.base)} />
          <input
            type="hidden"
            name="draft"
            value={JSON.stringify({ records: names.value })}
          />
          <RecordFields bind:records={names.value} disabled={recordsLock !== null} />
          {#if recordsLock === null}
            <SaveBar
              dirty={names.dirty}
              stale={names.stale}
              busy={saving.busy}
              reason={saving.reason}
              label="Save records"
              ondiscard={() => names.reset()}
            />
          {/if}
        </form>
      {:else}
        <ConfigForm
          section="records"
          draft={names}
          payload={{ records: names.value }}
          locked={recordsLock}
          {restart}
        >
          <RecordFields bind:records={names.value} disabled={recordsLock !== null} />
        </ConfigForm>
      {/if}
    </Section>
  {/snippet}
</ConfigForm>
