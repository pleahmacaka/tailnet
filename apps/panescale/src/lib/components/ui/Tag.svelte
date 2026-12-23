<script lang="ts">
import { tagHue } from "#lib/tailnet/tagColor.ts"

let { tag, invalid = false }: { tag: string; invalid?: boolean } = $props()

const hue = $derived(tagHue(tag))
</script>

<span
  class={[
    "rounded-selector border px-1.5 py-0.5 text-xs leading-4 whitespace-nowrap",
    invalid ? "border-error bg-error text-error-content" : "tag"
  ]}
  style:--hue={hue}
  title={invalid ? "No owner for this tag in the policy" : undefined}
>
  {tag}
</span>

<style>
.tag {
  --tint: light-dark(oklch(42% 0.1 var(--hue)), oklch(84% 0.09 var(--hue)));

  color: var(--tint);
  background-color: color-mix(in oklch, var(--tint) 12%, transparent);
  border-color: color-mix(in oklch, var(--tint) 35%, transparent);
}
</style>
