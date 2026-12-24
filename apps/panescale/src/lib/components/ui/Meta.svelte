<script lang="ts">
/** Facts about one thing, side by side. What comes first matters most. */
let { items }: { items: (string | null | undefined)[] } = $props()

const known = $derived(items.filter(Boolean))
</script>

<span class="flex min-w-0 gap-x-3">
  {#each known as item, index (index)}
    <span class={["truncate", index === 0 ? "text-soft" : "text-faint"]}>{item}</span>
  {/each}
</span>
