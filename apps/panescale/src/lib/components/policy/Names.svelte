<script lang="ts">
import Tag from "#lib/components/ui/Tag.svelte"

let { names, none = "nobody" }: { names: string[]; none?: string } = $props()

// with ports behind it, the same tag would get another colour
const isTag = (name: string) => /^tag:[^:]+$/.test(name)
</script>

{#if names.length}
  <ul class="flex flex-wrap gap-1">
    {#each names as name, index (index)}
      <li class="max-w-full">
        {#if isTag(name)}
          <Tag tag={name} />
        {:else}
          <span
            class="inline-block max-w-full rounded-selector border border-base-300 bg-base-200 px-1.5 py-0.5 text-xs leading-4 break-all"
          >
            {name}
          </span>
        {/if}
      </li>
    {/each}
  </ul>
{:else}
  <span class="text-xs text-base-content/70">{none}</span>
{/if}
