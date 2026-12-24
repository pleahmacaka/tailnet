<script lang="ts">
import Monitor from "@lucide/svelte/icons/monitor"
import { osName } from "#lib/tailnet/format.ts"
import { OS_ICONS } from "#lib/tailnet/osIcons.ts"

/** The logo of a machine's operating system, or a screen for a rare one. */
let { os, label = false }: { os: string; label?: boolean } = $props()

const logo = $derived(OS_ICONS[os.toLowerCase()])
</script>

{#if logo}
  <svg
    viewBox="0 0 24 24"
    class="size-3.5 shrink-0"
    fill="currentColor"
    role={label ? "img" : undefined}
    aria-label={label ? osName(os) : undefined}
    aria-hidden={label ? undefined : "true"}
  >
    <path d={logo} />
  </svg>
{:else if os}
  <Monitor class="size-3.5 shrink-0" aria-hidden={label ? undefined : "true"} aria-label={label ? osName(os) : undefined} />
{/if}
