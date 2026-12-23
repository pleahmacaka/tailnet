<script lang="ts">
import HeadscaleDns from "#lib/components/dns/HeadscaleDns.svelte"
import TailscaleDns from "#lib/components/dns/TailscaleDns.svelte"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import ConfigMissing from "#lib/components/settings/ConfigMissing.svelte"

let { data } = $props()
</script>

<svelte:head>
  <title>DNS | {data.plane.label} | PaneScale</title>
</svelte:head>

<PageHeader
  title="DNS"
  count={data.source === "api"
    ? "Applies to every machine that accepts DNS settings"
    : "From Headscale's config file. Applies to every machine that accepts DNS settings"}
/>

{#if data.source === "api"}
  <TailscaleDns dns={data.dns} canWrite={data.canWrite} />
{:else if data.source === "missing"}
  <ConfigMissing
    config={data.config}
    unlocks="show and change nameservers, split DNS, MagicDNS and extra records"
  />
{:else}
  <HeadscaleDns
    dns={data.dns}
    records={data.records}
    path={data.path}
    locked={data.locked}
    restart={data.restart}
    canWrite={data.canWrite}
  />
{/if}
