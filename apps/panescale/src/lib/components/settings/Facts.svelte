<script lang="ts">
import type { Fact } from "#lib/server/headscale-config/facts.ts"

let { facts }: { facts: Fact[] } = $props()
</script>

<dl class="tile flex flex-col gap-3 px-4 py-3 text-sm">
  {#each facts as fact (fact.key)}
    <div class="grid gap-x-4 gap-y-0.5 sm:grid-cols-[2fr_3fr]">
      <dt class="min-w-0">
        <span class="font-medium">{fact.label}</span>
        <code class="block text-xs break-all text-faint">{fact.key}</code>
      </dt>
      <dd class="min-w-0">
        <span class="flex flex-wrap gap-x-4">
          {#each [fact.value].flat() as value (value)}
            <span class="min-w-0 break-words">{value}</span>
          {/each}
        </span>
        {#if fact.hint}
          <span class="block text-faint">{fact.hint}</span>
        {/if}
      </dd>
    </div>
  {/each}
</dl>
