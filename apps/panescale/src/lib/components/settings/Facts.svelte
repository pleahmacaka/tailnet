<script lang="ts">
import type { Fact } from "#lib/server/headscale-config/facts.ts"

let { facts }: { facts: Fact[] } = $props()
</script>

<dl class="tile flex flex-col gap-2 px-4 py-3 text-sm">
  {#each facts as fact (fact.key)}
    <div class="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-4">
      <dt class="min-w-0 text-soft" title={fact.key}>{fact.label}</dt>
      <dd class="min-w-0">
        <span class="flex flex-wrap gap-x-4">
          {#each [fact.value].flat() as value (value)}
            <span class="min-w-0 break-words">{value}</span>
          {/each}
        </span>
      </dd>
    </div>
  {/each}
</dl>
