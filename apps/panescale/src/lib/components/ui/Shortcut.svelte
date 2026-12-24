<script lang="ts">
import { onMount } from "svelte"
import { shortcutLabel } from "#lib/shortcuts.ts"

/** A hint for the eye. The control itself says it with `aria-keyshortcuts`. */
let { key, class: className = "" }: { key: string; class?: string } = $props()

// the server cannot tell which keyboard this is
let label = $state<string>()

onMount(() => {
  label = shortcutLabel(key)
})
</script>

<kbd
  class={[
    "rounded-selector bg-base-300/70 px-1.5 text-[0.6875rem] leading-5 whitespace-nowrap text-base-content/70 pointer-coarse:hidden",
    className
  ]}
  aria-hidden="true">{label ?? shortcutLabel(key, false)}</kbd
>
