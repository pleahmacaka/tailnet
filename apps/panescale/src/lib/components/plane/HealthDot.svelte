<script lang="ts">
import type { ControlHealth } from "@tailnet/core"

let { health }: { health: ControlHealth } = $props()

const LABELS: Record<ControlHealth["status"], string> = {
  ok: "Connected",
  unauthorized: "Key refused",
  unreachable: "Not answering",
  error: "Error"
}

const TONES: Record<ControlHealth["status"], string> = {
  ok: "bg-success",
  unauthorized: "bg-warning",
  unreachable: "bg-error",
  error: "bg-error"
}
</script>

<span
  class={["size-2 shrink-0 rounded-full", TONES[health.status]]}
  role="img"
  aria-label={LABELS[health.status]}
  title={LABELS[health.status]}
></span>
