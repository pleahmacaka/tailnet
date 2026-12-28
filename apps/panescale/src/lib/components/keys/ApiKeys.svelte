<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import TriangleAlert from "@lucide/svelte/icons/triangle-alert"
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

  if (task.key.expired) return "It no longer works."
  if (task.key.usedBy === "server") {
    return "PaneScale uses this key and stops working without it. Put a new one in HEADSCALE_API_KEY first."
  }
  if (task.key.usedBy === "session") {
    return "You signed in with this key, so this signs you out."
  }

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

  <!-- as close to the edge of the panel as the list of auth keys above -->
  <ul class="entries -mx-3 -mb-3">
    {#each keys as key (key.id)}
      <li
        class="api-key entry tile"
        style:--columns="7rem 9.5rem 7.5rem"
        style:--columns-roomy="minmax(12rem, 0.9fr) minmax(10rem, 0.7fr) minmax(8rem, 0.5fr)"
      >
        <div class="entry-name">
          <p
            class={["truncate text-sm font-medium", key.expired && "text-soft"]}
            title={key.prefix}
          >
            {key.prefix}
          </p>
          {#if key.usedBy}
            <span class="shrink-0 rounded-full bg-accent/14 px-2 text-xs leading-5">
              {key.usedBy === "server" ? "In use here" : "Your key"}
            </span>
          {/if}
        </div>

        <div class="entry-parts text-sm">
          <p class={["state shrink-0", key.expired ? "text-faint" : "text-soft"]}>
            {key.expired ? "Expired" : "Expires"}
            <RelativeTime timestamp={key.expires} />
          </p>
          {#if key.usedBy && endsSoon(key)}
            <p class="advice flex min-w-0 items-center gap-1 text-xs text-soft">
              <TriangleAlert class="size-3.5 shrink-0 text-warning" />
              <span class="truncate">
                {key.usedBy === "server" ? "Replace HEADSCALE_API_KEY" : "Create a new one"}
              </span>
            </p>
          {/if}
        </div>

        {#if canWrite}
          <div class="entry-menu w-8 pointer-coarse:w-11">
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
          </div>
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
    confirmLabel={task.key.usedBy === "server" && !task.key.expired
      ? "Cut PaneScale off"
      : task.name === "expire"
        ? "Expire key"
        : "Delete key"}
    fields={{ prefix: task.key.prefix }}
  >
    <p class="text-sm break-all text-soft">{task.key.prefix}</p>
  </ConfirmDialog>
{/if}

<style>
/* when it ends stands where it does for the auth keys, whatever comes before */
@container entries (width >= 44rem) {
  .api-key .entry-name {
    grid-area: 1 / 1;
  }

  .advice {
    grid-area: 1 / 2 / auto / span 2;
  }

  .state {
    grid-area: 1 / 4;
  }

  .api-key .entry-menu {
    grid-area: 1 / 5;
  }
}
</style>
