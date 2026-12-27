<script lang="ts">
import TriangleAlert from "@lucide/svelte/icons/triangle-alert"
import type { ControlPlaneKind } from "@tailnet/core"
import type { MachineView } from "#lib/tailnet/machines.ts"

let {
  kind,
  owned
}: {
  kind: ControlPlaneKind
  /** Machines that still belong to a user. */
  owned: MachineView[]
} = $props()

const owners = $derived([
  ...new Set(owned.map(machine => machine.owner?.label ?? ""))
])
</script>

{#if owned.length}
  <div class="flex items-start gap-2 text-sm">
    <TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" />
    <div class="flex flex-col gap-1">
      <p>
        Tags replace {owners.join(" and ")} as owner,
        and rules for users stop applying.
      </p>
      {#if kind === "headscale"}
        <p>
          To undo, run
          <code class="font-medium">tailscale up --advertise-tags= --force-reauth</code>
          on it.
        </p>
      {/if}
    </div>
  </div>
{/if}
