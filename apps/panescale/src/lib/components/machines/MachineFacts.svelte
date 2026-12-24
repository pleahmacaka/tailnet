<script lang="ts">
import ArrowDown from "@lucide/svelte/icons/arrow-down"
import ArrowUp from "@lucide/svelte/icons/arrow-up"
import type { Snippet } from "svelte"
import { bytes, dateTime, shortVersion } from "#lib/tailnet/format.ts"
import type { HostInfo } from "#lib/tailnet/hosts.ts"
import type { MachineDetails, MachineView } from "#lib/tailnet/machines.ts"
import Address from "./Address.svelte"

/** What is known about a machine beyond the header of its page. */
let {
  machine,
  details,
  host,
  osVersion
}: {
  machine: MachineView
  details: MachineDetails
  /** What the daemon next to PaneScale says, when it is on the same tailnet. */
  host: HostInfo | null
  osVersion: string
} = $props()

const PATHS: Partial<Record<HostInfo["connection"], string>> = {
  idle: "Idle",
  direct: "Direct",
  "peer-relay": "Peer relay",
  relay: "Relayed"
}

/** The header has the first one. */
const addresses = $derived(
  [...machine.addresses.slice(1), machine.fqdn].filter(Boolean)
)

const facts = $derived(
  [
    {
      label: "Hostname",
      value: machine.hostname === machine.name ? "" : machine.hostname
    },
    { label: "System version", value: osVersion },
    {
      label: "Client",
      value: shortVersion(machine.clientVersion),
      title: machine.clientVersion
    },
    {
      label: "Joined",
      value: machine.createdAt ? dateTime(machine.createdAt) : ""
    },
    { label: "Joined with", value: details.registeredWith },
    { label: "Auth key", value: details.authKey }
  ].filter(({ value }) => value)
)
</script>

{#snippet fact(label: string, content: Snippet)}
  <div class="min-w-0">
    <dt class="text-xs text-faint">{label}</dt>
    <dd class="text-sm wrap-anywhere">{@render content()}</dd>
  </div>
{/snippet}

<div class="@container">
  <dl class="grid grid-cols-2 gap-x-5 gap-y-3 @2xl:grid-cols-3 @4xl:grid-cols-4">
    {#each addresses as address (address)}
      {#snippet content()}
        <!-- its padding would put it below the facts beside it -->
        <span class="-my-0.5 flex"><Address {address} /></span>
      {/snippet}
      {@render fact(address.includes(":") ? "IPv6" : address === machine.fqdn ? "DNS name" : "Address", content)}
    {/each}

    {#each facts as { label, value, title } (label)}
      {#snippet content()}<span {title}>{value}</span>{/snippet}
      {@render fact(label, content)}
    {/each}

    {#if host && !host.isSelf}
      {#snippet path()}
        <span class="flex flex-wrap gap-x-3">
          <span>{PATHS[host.connection]}</span>
          {#if host.via}
            <span class="text-soft">{host.via}</span>
          {/if}
          <span class="flex items-center gap-1 text-faint">
            <ArrowDown class="size-3" aria-label="Received" />{bytes(host.rxBytes)}
          </span>
          <span class="flex items-center gap-1 text-faint">
            <ArrowUp class="size-3" aria-label="Sent" />{bytes(host.txBytes)}
          </span>
        </span>
      {/snippet}
      {@render fact("Path from PaneScale", path)}
    {/if}
  </dl>
</div>
