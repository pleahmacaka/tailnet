<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"

let { changes }: { changes: string[] | undefined } = $props()
</script>

<Section
  title="Missing addresses"
  hint="For after an IP range was added or removed"
>
  {#if changes?.length}
    <ul class="flex flex-col gap-1 text-sm" role="status">
      {#each changes as change, index (index)}
        <li class="break-words">{change}</li>
      {/each}
    </ul>
  {/if}
  <div>
    <ConfirmButton
      variant="button"
      action="?/backfill"
      label="Update addresses"
      consequence="Machines get an address in every range of the config, and lose those in removed ranges."
      confirmLabel="Update addresses"
    />
  </div>
</Section>
