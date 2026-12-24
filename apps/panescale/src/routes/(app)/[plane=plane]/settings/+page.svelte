<script lang="ts">
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import Backfill from "#lib/components/settings/Backfill.svelte"
import ConfigMissing from "#lib/components/settings/ConfigMissing.svelte"
import Experimental from "#lib/components/settings/Experimental.svelte"
import HeadscaleSettings from "#lib/components/settings/HeadscaleSettings.svelte"
import ServerStatus from "#lib/components/settings/ServerStatus.svelte"
import TailscaleSettings from "#lib/components/settings/TailscaleSettings.svelte"

let { data, form } = $props()

const changes = $derived(form && "changes" in form ? form.changes : undefined)
</script>

<svelte:head>
  <title>Settings | {data.plane.label} | PaneScale</title>
</svelte:head>

{#if data.kind === "tailscale"}
  <PageHeader title="Settings" hint="Applies to the whole tailnet" />
  <TailscaleSettings
    settings={data.settings}
    policyElsewhere={data.policyElsewhere}
    canWrite={data.canWrite}
  />
{:else}
  <PageHeader title="Settings" hint="The Headscale server behind this tailnet" />
  <ServerStatus server={data.server} />

  {#if data.config.status === "ready"}
    <HeadscaleSettings config={data.config} canWrite={data.canWrite} />
  {:else}
    <ConfigMissing
      config={data.config}
      unlocks="show this server's settings and change sign-in rules, key expiry, relays and logging"
    />
  {/if}

  {#if data.canWrite}
    <Backfill {changes} />
  {/if}
{/if}

<Experimental uptime={data.uptime} canWrite={data.canWrite} />
