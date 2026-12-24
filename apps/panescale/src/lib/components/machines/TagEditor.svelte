<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Tag from "#lib/components/ui/Tag.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"
import TaggingNotice from "./TaggingNotice.svelte"
import TagPicker from "./TagPicker.svelte"

let {
  machine,
  kind,
  tags,
  editable
}: {
  machine: MachineView
  kind: ControlPlaneKind
  /** The tags the policy defines. */
  tags: string[]
  editable: boolean
} = $props()

let editing = $state(false)
let chosen = $state<string[]>([])

const saving = new Submission({ onsuccess: () => (editing = false) })

const changed = $derived(
  [...chosen].sort().join() !== [...machine.tags].sort().join()
)
const cannotClear = $derived(
  kind === "headscale" && machine.tags.length > 0 && !chosen.length
)

function edit() {
  chosen = [...machine.tags]
  editing = true
}
</script>

{#if editing}
  <form
    method="POST"
    action="?/setTags"
    class="flex flex-col gap-4"
    {@attach saving.attach}
  >
    <span class="-mb-2 text-xs text-faint">Tags</span>
    <TagPicker {kind} known={tags} bind:value={chosen} />

    {#if cannotClear}
      <p class="text-sm text-warning">
        The last tag has to stay.
      </p>
    {/if}
    {#if chosen.length && machine.owner}
      <TaggingNotice {kind} owned={[machine]} />
    {/if}

    <div class="flex gap-2">
      <button
        class="btn btn-primary btn-sm"
        disabled={saving.busy ||
          !changed ||
          cannotClear ||
          !chosen.every(tag => tags.includes(tag))}
      >
        Save tags
      </button>
      <button type="button" class="btn btn-ghost btn-sm" onclick={() => (editing = false)}>
        Cancel
      </button>
    </div>
  </form>
{:else}
  <div class="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1.5">
    <span class="text-xs text-faint">Tags</span>
    {#if machine.tags.length}
      <div class="flex flex-wrap gap-1.5">
        {#each machine.tags as tag (tag)}
          <Tag {tag} invalid={!tags.includes(tag)} />
        {/each}
      </div>
    {:else if !editable}
      <span class="text-sm text-faint">None</span>
    {/if}
    {#if editable}
      <button
        type="button"
        class="btn btn-xs pointer-coarse:btn-sm"
        onclick={edit}
      >
        {machine.tags.length ? "Edit tags" : "Add tags"}
      </button>
    {/if}
  </div>
{/if}
