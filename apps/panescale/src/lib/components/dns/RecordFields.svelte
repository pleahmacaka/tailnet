<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import X from "@lucide/svelte/icons/x"
import type { ExtraRecord } from "#lib/server/headscale-config/sections.ts"

let {
  records = $bindable(),
  disabled
}: { records: ExtraRecord[]; disabled: boolean } = $props()
</script>

{#if records.length}
  <ul class="flex flex-col gap-3 sm:gap-2">
    {#each records as record, index (index)}
      <li class="flex items-start gap-2">
        <div class="grid min-w-0 flex-1 gap-2 sm:grid-cols-[3fr_2fr]">
          <input
            bind:value={record.name}
            {disabled}
            class="input input-sm w-full"
            placeholder="grafana.example.net"
            aria-label="Name of record {index + 1}"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          <input
            bind:value={record.value}
            {disabled}
            class="input input-sm w-full"
            placeholder="100.64.0.3"
            aria-label="Address of record {index + 1}"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        {#if !disabled}
          <button
            type="button"
            class="btn btn-ghost btn-sm btn-square"
            aria-label="Remove {record.name || `record ${index + 1}`}"
            onclick={() => records.splice(index, 1)}
          >
            <X class="size-4" />
          </button>
        {/if}
      </li>
    {/each}
  </ul>
{:else}
  <p class="text-sm text-base-content/70">No extra records.</p>
{/if}
{#if !disabled}
  <button
    type="button"
    class="btn btn-sm self-start gap-1"
    onclick={() => records.push({ name: "", type: "A", value: "" })}
  >
    <Plus class="size-4" />
    Add record
  </button>
{/if}
