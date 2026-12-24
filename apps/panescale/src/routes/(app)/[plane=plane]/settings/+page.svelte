<script lang="ts">
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import Backfill from "#lib/components/settings/Backfill.svelte"
import ConfigMissing from "#lib/components/settings/ConfigMissing.svelte"
import Experimental from "#lib/components/settings/Experimental.svelte"
import HeadscaleSettings from "#lib/components/settings/HeadscaleSettings.svelte"
import RestartNotice from "#lib/components/settings/RestartNotice.svelte"
import ServerStatus from "#lib/components/settings/ServerStatus.svelte"
import TailscaleSettings from "#lib/components/settings/TailscaleSettings.svelte"
import CardGrid from "#lib/components/ui/CardGrid.svelte"

let { data, form } = $props()

const changes = $derived(form && "changes" in form ? form.changes : undefined)
</script>

<svelte:head>
  <title>Settings | {data.plane.label} | PaneScale</title>
</svelte:head>

{#snippet experimental()}
  <Experimental uptime={data.uptime} canWrite={data.canWrite} />
{/snippet}

<PageHeader title="Settings" />

{#if data.kind === "tailscale"}
  <TailscaleSettings
    settings={data.settings}
    policyElsewhere={data.policyElsewhere}
    canWrite={data.canWrite}
    beside={experimental}
  />
{:else if data.config.status === "ready"}
  <RestartNotice
    restart={data.config.restart}
    path={data.config.path}
    canWrite={data.canWrite}
  />
  <ServerStatus
    server={data.server}
    config={{
      path: data.config.path,
      locked: data.canWrite ? data.config.locked : null
    }}
  />
  <HeadscaleSettings config={data.config} canWrite={data.canWrite}>
    {@render more()}
  </HeadscaleSettings>
{:else}
  <ServerStatus server={data.server} />
  <ConfigMissing
    config={data.config}
    unlocks="show and change these settings"
  />
  <CardGrid>{@render more()}</CardGrid>
{/if}

{#snippet more()}
  {#if data.canWrite}
    <Backfill {changes} />
  {/if}
  {@render experimental()}
{/snippet}
