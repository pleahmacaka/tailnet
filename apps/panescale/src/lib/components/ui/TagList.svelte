<script lang="ts">
import Tag from "./Tag.svelte"

/** Tags on a single line: the first in full, the others behind a button. */
let { tags, shown = 1 }: { tags: string[]; shown?: number } = $props()

const id = $props.id()

const more = $derived(tags.length - shown)
</script>

{#each tags.slice(0, shown) as tag (tag)}
  <Tag {tag} />
{/each}
{#if more > 0}
  <button
    type="button"
    class="shrink-0 rounded-full px-1.5 text-xs leading-5 text-soft hover:bg-base-300 hover:text-base-content pointer-coarse:-my-3 pointer-coarse:px-2.5 pointer-coarse:py-3"
    style:anchor-name="--{id}"
    popovertarget={id}
    aria-label="Show all {tags.length} tags"
  >
    +{more}
  </button>
  <div
    {id}
    popover
    class="dropdown max-w-72 rounded-box border border-base-300 bg-base-100 p-2.5 shadow-lg"
    style:position-anchor="--{id}"
    style:position-try-fallbacks="flip-block, flip-inline, flip-block flip-inline"
  >
    <ul class="flex flex-wrap gap-1.5">
      {#each tags as tag (tag)}
        <li class="flex min-w-0"><Tag {tag} /></li>
      {/each}
    </ul>
  </div>
{/if}
