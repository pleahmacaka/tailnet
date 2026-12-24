<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Badge from "#lib/components/ui/Badge.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import Status from "#lib/components/ui/Status.svelte"
import TagList from "#lib/components/ui/TagList.svelte"
import PersonButton from "#lib/components/users/PersonButton.svelte"
import type { KeyState, KeyView } from "#lib/tailnet/keys.ts"

export type KeyTask = "revoke" | "delete"

let {
  key,
  kind,
  canWrite,
  ontask
}: {
  key: KeyView
  kind: ControlPlaneKind
  canWrite: boolean
  ontask: (task: KeyTask, key: KeyView) => void
} = $props()

const STATES: Record<KeyState, string> = {
  active: "Active",
  used: "Used",
  expired: "Expired",
  revoked: "Revoked"
}

const badges = $derived([
  ...(key.reusable ? ["Reusable"] : []),
  ...(key.ephemeral ? ["Ephemeral"] : [])
])

// only Headscale keeps a record that can be cleared away
const tasks = $derived<{ name: KeyTask; label: string }[]>([
  ...(key.state === "active"
    ? [{ name: "revoke" as const, label: "Revoke" }]
    : []),
  ...(kind === "headscale"
    ? [{ name: "delete" as const, label: "Delete" }]
    : [])
])
</script>

<li
  class="entry tile"
  style:--columns="7rem 9.5rem 7.5rem"
  style:--columns-roomy="minmax(12rem, 0.9fr) minmax(10rem, 0.7fr) minmax(8rem, 0.5fr)"
>
  <div class="entry-name">
    <p
      class={["truncate text-sm font-medium", key.state !== "active" && "text-soft"]}
      title={key.preview}
    >
      {key.description || key.preview}
    </p>
    {#if key.description}
      <div class="entry-extras">
        <p class="truncate text-xs text-faint @max-[6rem]/extras:hidden">{key.preview}</p>
      </div>
    {/if}
  </div>

  <div class="entry-parts text-sm">
    <div class="flex min-w-0 items-center gap-1 text-soft">
      {#if key.tags.length}
        <TagList tags={key.tags} />
      {:else if key.owner}
        <PersonButton person={key.owner} {kind} />
      {/if}
    </div>

    <div class="flex shrink-0 gap-1">
      {#each badges as badge (badge)}<Badge label={badge} />{/each}
    </div>

    <div class="entry-end">
      {#if key.state !== "active"}
        <Status tone="off">{STATES[key.state]}</Status>
      {:else}
        <p class="text-soft">
          {#if key.expires}
            Expires <RelativeTime timestamp={key.expires} />
          {:else}
            Never expires
          {/if}
        </p>
      {/if}
    </div>
  </div>

  {#if canWrite}
    <div class="entry-menu w-8 pointer-coarse:w-11">
      {#if tasks.length}
        <RowMenu label="Actions for {key.description || key.preview}">
          {#each tasks as task (task.name)}
            <li>
              <button type="button" class="text-error" onclick={() => ontask(task.name, key)}>
                {task.label}
              </button>
            </li>
          {/each}
        </RowMenu>
      {/if}
    </div>
  {/if}
</li>
