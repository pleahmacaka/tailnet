<script lang="ts">
import type { Snippet } from "svelte"

/**
 * A state below or beside a name. Only the dot has a color, so the text stays
 * as quiet as everything else at that level.
 */
let {
  tone,
  children
}: {
  tone: "success" | "warning" | "error" | "off"
  children: Snippet
} = $props()

const DOTS = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  off: "bg-base-content/30"
}
</script>

<span
  class={["flex items-start gap-2 text-sm", tone === "off" ? "text-faint" : "text-soft"]}
>
  <span class={["mt-1.5 size-2 shrink-0 rounded-full", DOTS[tone]]}></span>
  <span class="min-w-0">{@render children()}</span>
</span>
