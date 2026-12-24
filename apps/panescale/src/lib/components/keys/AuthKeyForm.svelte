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
// on Tailscale the key belongs to whoever owns the API token
const needsUser = $derived(kind === "headscale" && owner === "user")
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
        An OAuth client can only create keys for tagged machines.
      </p>
    {:else}
      <fieldset class="flex flex-wrap gap-x-6 gap-y-2">
        <legend class="mb-2 text-sm font-medium">Owner</legend>
        <label class="flex items-center gap-2 text-sm">
          <input type="radio" name="owner" value="user" class="radio radio-sm" bind:group={owner} />
          {kind === "headscale" ? "User" : "API token owner"}
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="radio" name="owner" value="tags" class="radio radio-sm" bind:group={owner} />
          Tags
        </label>
      </fieldset>
    {/if}

    {#if owner === "tags"}
      <TagPicker {kind} known={tags} bind:value={chosenTags} allowNew={kind === "headscale"} />
    {:else if needsUser && !owners.length}
      <p class="text-sm text-soft">
        <a class="link" href="/{kind}/users">Add a user</a> first.
      </p>
    {/if}

    <!-- one field alone takes the whole line -->
    <div class="grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-4">
      {#if needsUser && owners.length}
        <label class="flex flex-col gap-1 text-sm">
          <span class="font-medium">User</span>
          <select name="userId" class="select select-sm w-full" required>
            {#each owners as user (user.id)}
              <option value={user.id}>{user.name}</option>
            {/each}
          </select>
        </label>
      {/if}
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">Valid days</span>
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
            class="input input-sm w-full"
          />
        </label>
      {/if}
    </div>

    <label class="flex items-center gap-2 text-sm">
      <input type="checkbox" name="reusable" class="checkbox checkbox-sm" />
      Reusable
    </label>
    <label class="flex items-start gap-2 text-sm">
      <input type="checkbox" name="ephemeral" class="checkbox checkbox-sm mt-0.5" />
      <span>
        Ephemeral
        <span class="block text-faint">
          Machines are removed once offline
        </span>
      </span>
    </label>

    <button
      class="btn btn-primary btn-sm self-end"
      disabled={creating.busy ||
        (owner === "tags" && !chosenTags.length) ||
        (needsUser && !owners.length)}
    >
      Create key
    </button>
  </form>
{/if}
