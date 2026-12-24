<script lang="ts">
import KeyRound from "@lucide/svelte/icons/key-round"
import Plus from "@lucide/svelte/icons/plus"
import ApiKeys from "#lib/components/keys/ApiKeys.svelte"
import AuthKeyForm from "#lib/components/keys/AuthKeyForm.svelte"
import AuthKeyRow, {
  type KeyTask
} from "#lib/components/keys/AuthKeyRow.svelte"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import EmptyState from "#lib/components/ui/EmptyState.svelte"
import type { KeyView } from "#lib/tailnet/keys.ts"
import { goto } from "$app/navigation"
import { page } from "$app/state"

let { data } = $props()

const kind = $derived(data.plane.kind)

let creating = $state(false)
let task = $state<{ name: KeyTask; key: KeyView } | null>(null)

const showAll = $derived(page.url.searchParams.get("show") === "all")
const active = $derived(data.keys.filter(key => key.state === "active"))
const shown = $derived(showAll ? data.keys : active)
const inactive = $derived(data.keys.length - active.length)

function toggleInactive() {
  goto(`${page.url.pathname}${showAll ? "" : "?show=all"}`, {
    replace: true,
    reset: false
  })
}
</script>

<svelte:head><title>Keys | {data.plane.label} | PaneScale</title></svelte:head>

<PageHeader
  title="Auth keys"
  facts={[{ count: active.length, text: "active", tone: active.length ? "success" : undefined }]}
  hint="Machines join with one of these without anyone signing in."
>
  {#snippet action()}
    {#if data.canWrite}
      <button class="btn btn-primary btn-sm gap-1.5" onclick={() => (creating = true)}>
        <Plus class="size-4" />
        Create auth key
      </button>
    {/if}
  {/snippet}
</PageHeader>

{#if data.keys.length}
  <div class="panel p-2">
    {#if inactive}
      <label class="flex items-center gap-2.5 self-start px-4 pt-2 pb-3.5 text-sm text-soft">
        <input
          type="checkbox"
          class="checkbox checkbox-sm"
          checked={showAll}
          onchange={toggleInactive}
        />
        Show {inactive} used, expired or revoked
      </label>
    {/if}
    {#if shown.length}
      <ul class="entries">
        {#each shown as key (key.id)}
          <AuthKeyRow
            {key}
            {kind}
            canWrite={data.canWrite}
            ontask={(name, target) => (task = { name, key: target })}
          />
        {/each}
      </ul>
    {:else}
      {@render empty()}
    {/if}
  </div>
{:else}
  {@render empty()}
{/if}

{#snippet empty()}
  <EmptyState
    icon={KeyRound}
    title="No active auth keys"
    hint="Create one to add a machine without signing in on it."
  />
{/snippet}

{#if data.apiKeys}
  <ApiKeys keys={data.apiKeys} canWrite={data.canWrite} />
{/if}

<Dialog
  open={creating}
  onclose={() => (creating = false)}
  title="Create auth key"
  size="lg"
>
  {#if creating}
    <AuthKeyForm
      {kind}
      action="?/create"
      owners={data.owners}
      tags={data.tags}
      join={data.join}
    />
  {/if}
</Dialog>

{#if task}
  <ConfirmDialog
    open
    onclose={() => (task = null)}
    action="?/{task.name}"
    title={task.name === "revoke" ? "Revoke auth key" : "Delete auth key"}
    consequence={task.name === "revoke"
      ? "No machine can join with it anymore. Machines that already did stay."
      : "The key stops working and disappears from this list. Machines that joined with it stay."}
    confirmLabel={task.name === "revoke" ? "Revoke key" : "Delete key"}
    fields={{ id: task.key.id }}
  >
    <p class="text-sm break-all text-soft">{task.key.preview}</p>
  </ConfirmDialog>
{/if}
