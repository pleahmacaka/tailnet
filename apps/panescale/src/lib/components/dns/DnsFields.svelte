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

const id = $props.id()
</script>

<Section title="Machine names">
  <div class="flex flex-col gap-1.5">
    <ToggleField bind:checked={dns.magicDns} label="MagicDNS" {disabled} />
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
      none="None"
      entry="search domain"
      placeholder="example.com"
      {disabled}
    />
  </div>
</Section>

<Section title="Global nameservers">
  <div class="flex flex-col gap-1.5">
    <ToggleField
      bind:checked={dns.overrideLocalDns}
      label="Override local DNS"
      hint="Machines use only these"
      {disabled}
    />
    <ListField
      bind:values={dns.nameservers}
      label="Nameservers"
      none="None"
      entry="nameserver"
      placeholder="1.1.1.1"
      {disabled}
    />
  </div>
</Section>

<Section title="Split DNS">
  {#if dns.splitDns.length}
    <div class="flex flex-col gap-1.5">
      {#each dns.splitDns as split, index (index)}
        <fieldset class="@container tile px-4 pt-2 pb-3">
          <legend class="sr-only">Split domain {index + 1}</legend>
          <div class="grid gap-x-6 gap-y-1.5 @lg:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <p id="{id}-domain-{index}" class="flex min-h-8 items-center text-sm font-medium">
                Domain
              </p>
              <div class="flex items-center gap-1">
                <input
                  bind:value={split.domain}
                  {disabled}
                  class="input input-sm disabled:text-soft min-w-0 flex-1"
                  placeholder="corp.example.com"
                  aria-labelledby="{id}-domain-{index}"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                />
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
            </div>
            <ListField
              bind:values={split.nameservers}
              nested
              label="Nameservers"
              entry="nameserver"
              placeholder="10.0.0.53"
              {disabled}
            />
          </div>
        </fieldset>
      {/each}
    </div>
  {:else}
    <p class="text-sm text-faint">None</p>
  {/if}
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
