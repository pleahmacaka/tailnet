<script lang="ts">
import ChevronRight from "@lucide/svelte/icons/chevron-right"
import AttentionList from "#lib/components/machines/AttentionList.svelte"
import type { AttentionItem } from "#lib/tailnet/overview.ts"

let { items }: { items: AttentionItem[] } = $props()
</script>

<ul class="@container flex flex-col gap-1">
  {#each items as item (item.id)}
    <li>
      <a
        href={item.href}
        class="tile grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,auto)_auto] items-center gap-x-2.5 px-3 transition-colors hover:bg-base-300/70 @md:grid-cols-[40%_minmax(0,1fr)_auto] pointer-coarse:min-h-11"
      >
        <span class="truncate text-sm font-medium" title={item.title}>{item.title}</span>
        <AttentionList attention={item.reasons} compact />
        <ChevronRight class="size-4 text-faint" />
      </a>
    </li>
  {/each}
</ul>
