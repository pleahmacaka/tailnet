<script lang="ts">
import CopyField from "#lib/components/ui/CopyField.svelte"
import { isLocalAddress, type JoinTarget } from "#lib/tailnet/commands.ts"

let {
  issued,
  join
}: { issued: { secret: string; command: string }; join: JoinTarget } = $props()
</script>

<div class="flex flex-col gap-4">
  <p class="text-sm">Copy the key now. It is not shown again.</p>
  <CopyField label="Run this on the machine" value={issued.command} wrap />
  <CopyField label="Auth key" value={issued.secret} wrap />
  {#if join.kind === "headscale" && isLocalAddress(join.loginServer)}
    <p class="text-sm text-base-content/70">
      Other machines may not be able to reach {join.loginServer}. If this one uses
      another address, put that one in the command.
    </p>
  {/if}
</div>
