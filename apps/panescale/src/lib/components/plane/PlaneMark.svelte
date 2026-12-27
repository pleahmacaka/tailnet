<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"

let {
  kind,
  class: className = "size-5"
}: { kind: ControlPlaneKind; class?: string } = $props()

// the same dot grid spells T for Tailscale and H for Headscale
const LIT: Record<ControlPlaneKind, number[]> = {
  tailscale: [0, 1, 2, 4, 7],
  headscale: [0, 2, 3, 4, 5, 6, 8]
}

const dots = $derived(
  Array.from({ length: 9 }, (_, index) => ({
    x: 4 + (index % 3) * 8,
    y: 4 + Math.floor(index / 3) * 8,
    lit: LIT[kind].includes(index)
  }))
)
</script>

<svg viewBox="0 0 24 24" class="shrink-0 {className}" aria-hidden="true">
  {#each dots as dot, index (index)}
    <circle cx={dot.x} cy={dot.y} r="3" fill="currentColor" opacity={dot.lit ? 1 : 0.2} />
  {/each}
</svg>
