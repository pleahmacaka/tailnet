<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import { expiryConsequence, type MachineView } from "#lib/tailnet/machines.ts"
import BulkTagDialog from "./BulkTagDialog.svelte"
import type { MachineTask } from "./tasks.ts"

let {
  task,
  machines,
  kind,
  tags,
  actionFor,
  onclose,
  onsuccess
}: {
  task: MachineTask
  machines: MachineView[]
  kind: ControlPlaneKind
  /** The tags the policy defines. */
  tags: string[]
  actionFor: (name: string) => string
  onclose: () => void
  onsuccess: (data: Record<string, unknown>) => void
} = $props()

const one = $derived(machines.length === 1)
const subject = $derived(
  one ? machines[0]?.name : `${machines.length} machines`
)

const copy = $derived({
  authorize: {
    action: "authorize",
    title: `Approve ${subject}`,
    consequence: `${subject} can join the tailnet and reach whatever the policy allows.`,
    confirmLabel: "Approve"
  },
  routes: {
    action: "approveRoutes",
    title: `Approve the routes of ${subject}`,
    consequence:
      "Traffic for these starts going through the machine that advertises them.",
    confirmLabel: "Approve routes"
  },
  expire: {
    action: "expire",
    title: `Expire the ${one ? "key" : "keys"} of ${subject}`,
    consequence: expiryConsequence(kind, one),
    confirmLabel: one ? "Expire key" : "Expire keys"
  },
  delete: {
    action: "delete",
    title: `Delete ${subject}`,
    consequence: `${one ? "It is" : "They are"} removed from the tailnet, with ${one ? "its addresses, name and approved routes" : "their addresses, names and approved routes"}. To come back, ${one ? "it has" : "they have"} to join as new.`,
    confirmLabel: "Delete"
  }
})
</script>

{#if task === "tag" || task === "untag"}
  <BulkTagDialog
    {machines}
    {kind}
    {tags}
    removing={task === "untag"}
    title="{task === 'tag' ? 'Add tags to' : 'Remove tags from'} {subject}"
    action={actionFor("tag")}
    {onclose}
    {onsuccess}
  />
{:else}
  {const text = $derived(copy[task])}
  <ConfirmDialog
    open
    {onclose}
    {onsuccess}
    tone={task === "expire" || task === "delete" ? "breaking" : "plain"}
    action={actionFor(text.action)}
    title={text.title}
    consequence={text.consequence}
    confirmLabel={text.confirmLabel}
    fields={{ id: machines.map(machine => machine.id) }}
  >
    {#if task === "routes"}
      <ul class="flex flex-col gap-1 text-sm">
        {#each machines as machine (machine.id)}
          {#each machine.routes.filter(route => route.state === "waiting") as route (route.key)}
            <li>
              <span class="font-medium">{machine.name}</span>
              {route.isExit ? "as an exit node, for all internet traffic" : route.key}
            </li>
          {/each}
        {/each}
      </ul>
    {:else if !one}
      <ul class="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto text-sm">
        {#each machines as machine (machine.id)}
          <li class="rounded-selector border border-base-300 px-2 py-0.5">{machine.name}</li>
        {/each}
      </ul>
    {/if}

    {#if machines.some(machine => machine.isSelf) && task !== "routes"}
      <p class="text-sm font-medium text-error">
        PaneScale runs on {machines.find(machine => machine.isSelf)?.name}. If you
        reach it over this tailnet, you lose this page too.
      </p>
    {/if}
  </ConfirmDialog>
{/if}
