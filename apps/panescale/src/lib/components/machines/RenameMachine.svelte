<script lang="ts">
import Dialog from "#lib/components/ui/Dialog.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"

let { machine, onclose }: { machine: MachineView; onclose: () => void } =
  $props()

const saving = new Submission({ onsuccess: () => onclose() })
</script>

<Dialog open {onclose} title="Rename {machine.name}">
  <form
    id="rename-machine"
    method="POST"
    action="?/rename"
    class="flex flex-col gap-3"
    {@attach saving.attach}
  >
    <label class="flex flex-col gap-1 text-sm">
      <span class="font-medium">Name</span>
      <input
        name="name"
        value={machine.name}
        required
        maxlength="63"
        pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])?"
        title="Lowercase letters, digits and dashes, without a dash at either end"
        autocomplete="off"
        spellcheck="false"
        class="input w-full"
      />
      <span class="text-base-content/70">
        Lowercase letters, digits and dashes.
      </span>
    </label>
    <p class="text-sm">
      Its MagicDNS name changes with it, so anything that reaches the machine as
      {machine.name} stops finding it.
    </p>
  </form>

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Cancel</button>
    <button form="rename-machine" class="btn btn-primary btn-sm" disabled={saving.busy}>
      Rename
    </button>
  {/snippet}
</Dialog>
