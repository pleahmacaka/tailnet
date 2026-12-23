<script lang="ts">
import type { Fact } from "#lib/server/headscale-config/facts.ts"

let { facts }: { facts: Fact[] } = $props()
</script>

<dl class="tile flex flex-col gap-3 px-4 py-3 text-sm">
  {#each facts as fact (fact.key)}
    <div class="grid gap-x-4 gap-y-0.5 sm:grid-cols-[2fr_3fr]">
      <dt class="min-w-0">
        <span class="font-medium">{fact.label}</span>
        <code class="block text-xs break-all text-base-content/70">{fact.key}</code>
      </dt>
      <dd class="min-w-0">
        <span class="break-words">{fact.value}</span>
        {#if fact.hint}
          <span class="block text-base-content/70">{fact.hint}</span>
        {/if}
      </dd>
    </div>
  {/each}
</dl>
