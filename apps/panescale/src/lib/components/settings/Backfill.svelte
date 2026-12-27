<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"

let { changes }: { changes: string[] | undefined } = $props()
</script>

<Section title="Missing addresses">
  <div class="tile px-4 py-2">
    <div class="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <p class="min-w-0 flex-1 basis-40 text-sm text-soft">
        For after an IP range was added or removed
      </p>
      <ConfirmButton
        variant="button"
        action="?/backfill"
        label="Update addresses"
        consequence="Machines get an address in every range of the config, and lose those in removed ranges."
        confirmLabel="Update addresses"
      />
    </div>
    {#if changes?.length}
      <ul class="flex flex-col gap-1 pt-2 pb-1 text-sm" role="status">
        {#each changes as change, index (index)}
          <li class="break-words">{change}</li>
        {/each}
      </ul>
    {/if}
  </div>
</Section>
