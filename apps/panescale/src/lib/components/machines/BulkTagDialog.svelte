<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Dialog from "#lib/components/ui/Dialog.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"
import TaggingNotice from "./TaggingNotice.svelte"
import TagPicker from "./TagPicker.svelte"

let {
  machines,
  kind,
  tags,
  removing,
  title,
  action,
  onclose,
  onsuccess
}: {
  machines: MachineView[]
  kind: ControlPlaneKind
  tags: string[]
  removing: boolean
  title: string
  action: string
  onclose: () => void
  onsuccess: (data: Record<string, unknown>) => void
} = $props()

let chosen = $state<string[]>([])

const present = $derived(
  [...new Set(machines.flatMap(machine => machine.tags))].sort()
)

/** Machines that would end up without a tag, which Headscale refuses. */
const stripped = $derived(
  machines.filter(
    machine =>
      kind === "headscale" &&
      removing &&
      machine.tags.length > 0 &&
      machine.tags.every(tag => chosen.includes(tag))
  )
)

const saving = new Submission({
  onsuccess: data => {
    onclose()
    onsuccess(data)
  }
})
</script>

<Dialog open {onclose} {title}>
  <form
    id="bulk-tags"
    method="POST"
    {action}
    class="flex flex-col gap-4"
    {@attach saving.attach}
  >
    {#each machines as machine (machine.id)}
      <input type="hidden" name="id" value={machine.id} />
    {/each}
    <input type="hidden" name="mode" value={removing ? "remove" : "add"} />
    <TagPicker {kind} known={removing ? present : tags} bind:value={chosen} />
  </form>

  {#if removing}
    {#if stripped.length}
      <p class="text-sm text-warning">
        Headscale does not let a tagged machine lose its last tag, so
        {stripped.map(machine => machine.name).join(", ")} would stay as before.
      </p>
    {/if}
  {:else}
    <TaggingNotice {kind} owned={machines.filter(machine => machine.owner)} />
  {/if}

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Cancel</button>
    <button
      form="bulk-tags"
      class="btn btn-primary btn-sm"
      disabled={saving.busy || !chosen.length || stripped.length === machines.length}
    >
      {removing ? "Remove tags" : "Add tags"}
    </button>
  {/snippet}
</Dialog>
