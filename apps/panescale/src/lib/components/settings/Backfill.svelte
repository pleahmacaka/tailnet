<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"

let { changes }: { changes: string[] | undefined } = $props()
</script>

<Section
  title="Missing addresses"
  hint="Only needed after the IPv4 or IPv6 range was added or removed in the config file."
>
  <p class="text-sm text-base-content/70">
    Machines keep the addresses they joined with. After a range was added, this
    gives each machine an address from it. After a range was removed, machines lose
    the address they had in it.
  </p>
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
      label="Update machine addresses"
      consequence="Every machine gets an address from each range in the server's config, and loses addresses from ranges that are no longer there. Connections to a removed address stop working."
      confirmLabel="Update addresses"
    />
  </div>
</Section>
