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

const VIEWER = "Your account can look at these settings but not change them."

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

{#if settingsLock}
  <p class="panel px-5 py-4 text-sm text-base-content/70">
    {settingsLock}
  </p>
{/if}

<ConfigForm
  section="dns"
  draft={settings}
  locked={settingsLock}
  {restart}
  standalone
>
  <DnsFields bind:dns={settings.value} disabled={settingsLock !== null} />
</ConfigForm>

{#snippet recordFields()}
  <Section
    title="Extra records"
    hint={records.file
      ? `Names that point at any address. They live in ${records.file}, which Headscale watches, so changes apply without a restart.`
      : "Names that point at any address, for services that are not machines on the tailnet."}
  >
    {#if records.locked && canWrite && records.locked !== locked}
      <p class="text-sm break-words text-base-content/70">{records.locked}</p>
    {/if}
    <RecordFields bind:records={names.value} disabled={recordsLock !== null} />
    {#if records.file && recordsLock === null}
      <SaveBar
        dirty={names.dirty}
        stale={names.stale}
        busy={saving.busy}
        reason={saving.reason}
        label="Save records"
        ondiscard={() => names.reset()}
      />
    {/if}
  </Section>
{/snippet}

{#if records.file}
  <form method="POST" action="?/records" {@attach saving.attach}>
    <input type="hidden" name="base" value={JSON.stringify(names.base)} />
    <input
      type="hidden"
      name="draft"
      value={JSON.stringify({ records: names.value })}
    />
    {@render recordFields()}
  </form>
{:else}
  <ConfigForm
    section="records"
    draft={names}
    payload={{ records: names.value }}
    locked={recordsLock}
    {restart}
    standalone
  >
    {@render recordFields()}
  </ConfigForm>
{/if}
