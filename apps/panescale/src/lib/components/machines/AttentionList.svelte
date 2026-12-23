<script lang="ts">
import CircleArrowUp from "@lucide/svelte/icons/circle-arrow-up"
import CopyX from "@lucide/svelte/icons/copy-x"
import KeyRound from "@lucide/svelte/icons/key-round"
import Route from "@lucide/svelte/icons/route"
import ShieldQuestionMark from "@lucide/svelte/icons/shield-question-mark"
import type { Attention } from "#lib/tailnet/machines.ts"

let { attention }: { attention: Attention[] } = $props()

const ICONS = {
  expired: KeyRound,
  expiring: KeyRound,
  routes: Route,
  approval: ShieldQuestionMark,
  copied: CopyX,
  update: CircleArrowUp
}

/** Only the icon has a color, the text is secondary to the name above it. */
const TONES: Record<Attention["kind"], string> = {
  expired: "text-error",
  copied: "text-error",
  expiring: "text-warning",
  routes: "text-warning",
  approval: "text-warning",
  update: "text-info"
}
</script>

{#if attention.length}
  <ul class="flex flex-wrap gap-x-3 gap-y-0.5">
    {#each attention as reason (reason.kind)}
      {const Icon = $derived(ICONS[reason.kind])}
      <li class="flex items-center gap-1 text-xs text-base-content/70">
        <Icon class={["size-3.5 shrink-0", TONES[reason.kind]]} />
        {reason.label}
      </li>
    {/each}
  </ul>
{/if}
