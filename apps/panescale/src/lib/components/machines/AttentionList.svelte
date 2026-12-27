<script lang="ts">
import CircleArrowUp from "@lucide/svelte/icons/circle-arrow-up"
import CopyX from "@lucide/svelte/icons/copy-x"
import KeyRound from "@lucide/svelte/icons/key-round"
import Route from "@lucide/svelte/icons/route"
import ShieldQuestionMark from "@lucide/svelte/icons/shield-question-mark"
import type { Attention } from "#lib/tailnet/machines.ts"

let {
  attention,
  compact = false
}: {
  attention: Attention[]
  /** Stays on one line: the first in words, the others as icons. */
  compact?: boolean
} = $props()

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
  <ul class={["flex gap-x-3 gap-y-0.5", compact ? "min-w-0" : "flex-wrap"]}>
    {#each attention as reason, index (reason.kind)}
      {const iconOnly = $derived(compact && index > 0)}
      {const Icon = $derived(ICONS[reason.kind])}
      <li
        class={[
          "flex items-center gap-1 text-xs text-soft",
          compact && (iconOnly ? "relative z-1 shrink-0" : "min-w-0")
        ]}
        title={compact ? reason.label : undefined}
      >
        <Icon class={["size-3.5 shrink-0", TONES[reason.kind]]} />
        <!-- after a name there may be room for the icon alone -->
        <span class={iconOnly ? "sr-only" : "truncate @max-[8rem]/extras:sr-only"}>
          {reason.label}
        </span>
      </li>
    {/each}
  </ul>
{/if}
