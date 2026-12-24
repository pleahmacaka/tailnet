<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import Trash2 from "@lucide/svelte/icons/trash-2"
import Section from "#lib/components/layout/Section.svelte"
import ListField from "#lib/components/settings/ListField.svelte"
import TextField from "#lib/components/settings/TextField.svelte"
import ToggleField from "#lib/components/settings/ToggleField.svelte"
import type { DnsSettings } from "#lib/server/headscale-config/sections.ts"

let { dns = $bindable(), disabled }: { dns: DnsSettings; disabled: boolean } =
  $props()
</script>

<Section title="Machine names">
  <ToggleField
    bind:checked={dns.magicDns}
    label="MagicDNS"
    {disabled}
  />
  {#if dns.baseDomain !== null}
    <TextField
      bind:value={dns.baseDomain}
      label="Base domain"
      hint="A change breaks the old names"
      placeholder="tail.example.net"
      {disabled}
    />
  {/if}
  <ListField
    bind:values={dns.searchDomains}
    label="Search domains"
    entry="search domain"
    placeholder="example.com"
    {disabled}
  />
</Section>

<Section title="Global nameservers">
  <ListField
    bind:values={dns.nameservers}
    label="Nameservers"
    hideLabel
    none="None"
    entry="nameserver"
    placeholder="1.1.1.1"
    {disabled}
  />
  <ToggleField
    bind:checked={dns.overrideLocalDns}
    label="Override local DNS"
    hint="Machines use only these"
    {disabled}
  />
</Section>

<Section title="Split DNS">
  {#if !dns.splitDns.length}
    <p class="text-sm text-faint">None</p>
  {/if}
  {#each dns.splitDns as split, index (index)}
    <fieldset
      class="tile flex flex-col gap-3 p-4"
    >
      <legend class="sr-only">Split domain {index + 1}</legend>
      <div class="flex items-end gap-2">
        <div class="min-w-0 flex-1">
          <TextField
            bind:value={split.domain}
            label="Domain"
            placeholder="corp.example.com"
            {disabled}
          />
        </div>
        {#if !disabled}
          <button
            type="button"
            class="btn btn-ghost btn-sm btn-square"
            aria-label="Remove {split.domain || 'this domain'}"
            onclick={() => dns.splitDns.splice(index, 1)}
          >
            <Trash2 class="size-4" />
          </button>
        {/if}
      </div>
      <ListField
        bind:values={split.nameservers}
        label="Nameservers"
        entry="nameserver"
        placeholder="10.0.0.53"
        {disabled}
      />
    </fieldset>
  {/each}
  {#if !disabled}
    <button
      type="button"
      class="btn btn-sm self-start gap-1"
      onclick={() => dns.splitDns.push({ domain: "", nameservers: [""] })}
    >
      <Plus class="size-4" />
      Add domain
    </button>
  {/if}
</Section>
