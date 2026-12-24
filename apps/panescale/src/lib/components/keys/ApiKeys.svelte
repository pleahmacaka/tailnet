<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import Section from "#lib/components/layout/Section.svelte"
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import CopyField from "#lib/components/ui/CopyField.svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import type { ApiKeyView } from "#lib/tailnet/keys.ts"

let { keys, canWrite }: { keys: ApiKeyView[]; canWrite: boolean } = $props()

let creating = $state(false)
let secret = $state("")
let task = $state<{ name: "expire" | "delete"; key: ApiKeyView } | null>(null)

const saving = new Submission({
  onsuccess: data => (secret = String(data.secret))
})

const consequence = $derived.by(() => {
  if (!task) return ""

  if (task.key.own && !task.key.expired) {
    return "PaneScale uses this key and stops working without it. Put a new one in HEADSCALE_API_KEY first."
  }
  if (task.key.expired) return "It no longer works."

  return "Whatever uses it loses access at once."
})

function endsSoon({ expires, expired }: ApiKeyView) {
  return (
    !expired &&
    expires !== null &&
    Date.parse(expires) - Date.now() < 7 * 86_400_000
  )
}

function close() {
  creating = false
  secret = ""
}
</script>

<Section title="API keys">
  {#snippet action()}
    {#if canWrite}
      <button type="button" class="btn btn-sm gap-1.5" onclick={() => (creating = true)}>
        <Plus class="size-4" />
        Create API key
      </button>
    {/if}
  {/snippet}

  <ul class="flex flex-col gap-1.5">
    {#each keys as key (key.id)}
      <li class="tile flex items-center gap-4 px-4 py-3">
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
            <span class={["break-all", key.expired && "text-soft"]}>{key.prefix}</span>
            {#if key.own}
              <span
                class="rounded-full bg-accent/14 px-2 text-xs leading-5 font-normal"
              >
                In use here
              </span>
            {/if}
          </p>
          <p class="flex flex-wrap gap-x-3 text-sm text-faint">
            <span class={key.expired ? "" : "text-soft"}>
              {key.expired ? "Expired" : "Expires"}
              <RelativeTime timestamp={key.expires} />
            </span>
          </p>
          {#if key.own && endsSoon(key)}
            <p class="text-sm text-warning">
              Replace it in HEADSCALE_API_KEY before then.
            </p>
          {/if}
        </div>
        {#if canWrite}
          <RowMenu label="Actions for {key.prefix}">
            {#if !key.expired}
              <li>
                <button
                  type="button"
                  class="text-error"
                  onclick={() => (task = { name: "expire", key })}
                >
                  Expire
                </button>
              </li>
            {/if}
            <li>
              <button
                type="button"
                class="text-error"
                onclick={() => (task = { name: "delete", key })}
              >
                Delete
              </button>
            </li>
          </RowMenu>
        {/if}
      </li>
    {/each}
  </ul>
</Section>

{#if canWrite}
  <Dialog
    open={creating}
    onclose={close}
    title="Create API key"
  >
    {#if secret}
      <p class="text-sm">This key is shown only once.</p>
      <CopyField label="API key" value={secret} wrap />
    {:else}
      <form
        id="create-api-key"
        method="POST"
        action="?/createApiKey"
        {@attach saving.attach}
      >
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-medium">Valid days</span>
          <input
            name="days"
            type="number"
            min="1"
            value="90"
            required
            class="input input-sm w-32"
          />
        </label>
      </form>
    {/if}

    {#snippet footer()}
      <span class="flex-1"></span>
      <button type="button" class="btn btn-ghost btn-sm" onclick={close}>
        {secret ? "Done" : "Cancel"}
      </button>
      {#if !secret}
        <button form="create-api-key" class="btn btn-primary btn-sm" disabled={saving.busy}>
          Create key
        </button>
      {/if}
    {/snippet}
  </Dialog>
{/if}

{#if task}
  <ConfirmDialog
    open
    onclose={() => (task = null)}
    action="?/{task.name}ApiKey"
    title={task.name === "expire" ? "Expire API key" : "Delete API key"}
    {consequence}
    confirmLabel={task.key.own && !task.key.expired
      ? "Cut PaneScale off"
      : task.name === "expire"
        ? "Expire key"
        : "Delete key"}
    fields={{ prefix: task.key.prefix }}
  >
    <p class="text-sm break-all text-soft">{task.key.prefix}</p>
  </ConfirmDialog>
{/if}
