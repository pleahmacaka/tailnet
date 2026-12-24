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
        Tags replace {owners.join(" and ")} as the owner of
        {owned.map(machine => machine.name).join(", ")}, so rules for
        {owners.length === 1 ? "that user" : "those users"} stop applying there.
      </p>
      {#if kind === "headscale"}
        <p>
          Headscale cannot undo this from here. To give a machine back, someone has
          to run
          <code class="font-medium">tailscale up --advertise-tags= --force-reauth</code>
          on it and sign in as the user who had it.
        </p>
      {/if}
    </div>
  </div>
{/if}
