<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import { untrack } from "svelte"
import TagPicker from "#lib/components/machines/TagPicker.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import type { JoinTarget } from "#lib/tailnet/commands.ts"
import IssuedKey from "./IssuedKey.svelte"

let {
  kind,
  action,
  owners,
  tags,
  join
}: {
  kind: ControlPlaneKind
  action: string
  owners: { id: string; name: string }[]
  tags: string[]
  join: JoinTarget
} = $props()

// Tailscale refuses anything longer
const MAX_DAYS: Record<ControlPlaneKind, number | undefined> = {
  headscale: undefined,
  tailscale: 90
}

let owner = $state<"user" | "tags">(
  untrack(() => (join.needsTags ? "tags" : "user"))
)
let chosenTags = $state<string[]>([])
let issued = $state<{ secret: string; command: string } | null>(null)

const creating = new Submission({
  onsuccess: data => {
    issued = data.issued as typeof issued
    chosenTags = []
  }
})
</script>

{#if issued}
  <IssuedKey {issued} {join} />
  <button type="button" class="btn btn-sm self-start" onclick={() => (issued = null)}>
    Create another
  </button>
{:else}
  <form
    method="POST"
    {action}
    class="flex flex-col gap-4"
    {@attach creating.attach}
  >
    {#if join.needsTags}
      <input type="hidden" name="owner" value="tags" />
      <p class="text-sm">
        PaneScale signs in with an OAuth client, and Tailscale lets those create
        keys for tagged machines only.
      </p>
    {:else}
      <fieldset class="flex flex-col gap-2">
        <legend class="mb-2 text-sm font-medium">Machines that join with it belong to</legend>
        <label class="flex items-center gap-2 text-sm">
          <input type="radio" name="owner" value="user" class="radio radio-sm" bind:group={owner} />
          {kind === "headscale" ? "A user" : "Whoever owns the API token PaneScale uses"}
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="radio" name="owner" value="tags" class="radio radio-sm" bind:group={owner} />
          Tags, for servers and other machines no person sits at
        </label>
      </fieldset>
    {/if}

    {#if owner === "tags"}
      <TagPicker {kind} known={tags} bind:value={chosenTags} allowNew={kind === "headscale"} />
    {:else if kind === "headscale"}
      {#if owners.length}
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-medium">User</span>
          <select name="userId" class="select select-sm w-full" required>
            {#each owners as user (user.id)}
              <option value={user.id}>{user.name}</option>
            {/each}
          </select>
        </label>
      {:else}
        <p class="text-sm text-base-content/70">
          There are no users yet. <a class="link" href="/{kind}/users">Create one</a> first.
        </p>
      {/if}
    {/if}

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">Works for (days)</span>
        <input
          name="days"
          type="number"
          min="1"
          max={MAX_DAYS[kind]}
          value="1"
          required
          class="input input-sm w-full"
        />
      </label>
      {#if kind === "tailscale"}
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-medium">Description</span>
          <input
            name="description"
            maxlength="50"
            pattern="[A-Za-z0-9 \-]*"
            title="Letters, digits, dashes and spaces"
            placeholder="What it is for"
            class="input input-sm w-full"
          />
        </label>
      {/if}
    </div>

    <label class="flex items-start gap-2 text-sm">
      <input type="checkbox" name="reusable" class="checkbox checkbox-sm mt-0.5" />
      <span>
        Reusable
        <span class="block text-base-content/70">
          Any number of machines can join with it until it expires.
        </span>
      </span>
    </label>
    <label class="flex items-start gap-2 text-sm">
      <input type="checkbox" name="ephemeral" class="checkbox checkbox-sm mt-0.5" />
      <span>
        Ephemeral
        <span class="block text-base-content/70">
          Its machines are removed soon after they go offline. Meant for CI jobs
          and containers.
        </span>
      </span>
    </label>

    <button
      class="btn btn-primary btn-sm self-start"
      disabled={creating.busy ||
        (owner === "tags" && !chosenTags.length) ||
        (kind === "headscale" && owner === "user" && !owners.length)}
    >
      Create key
    </button>
  </form>
{/if}
