<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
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

const STATES: Record<KeyState, { label: string; tone: string }> = {
  active: { label: "Active", tone: "text-success" },
  used: { label: "Used", tone: "text-base-content/70" },
  expired: { label: "Expired", tone: "text-base-content/70" },
  revoked: { label: "Revoked", tone: "text-base-content/70" }
}

const badges = $derived([
  key.reusable ? "Reusable" : "Single use",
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
  class="key grid items-center gap-x-4 gap-y-1 border-b border-base-300 px-4 py-3 last:border-b-0"
>
  <div class="which min-w-0">
    <p class="truncate text-sm font-medium" title={key.preview}>
      {key.description || key.preview}
    </p>
    {#if key.description}
      <p class="truncate text-sm text-base-content/70">{key.preview}</p>
    {/if}
  </div>

  <div class="for flex min-w-0 flex-wrap items-center gap-1 text-sm">
    {#if key.tags.length}
      {#each key.tags as tag (tag)}
        <Tag {tag} />
      {/each}
    {:else if key.owner}
      <span class="truncate">{key.owner.name}</span>
    {:else}
      <span class="text-base-content/70">Unknown owner</span>
    {/if}
  </div>

  <div class="traits text-sm text-base-content/70">{badges.join(", ")}</div>

  <div class="made text-sm text-base-content/70">
    Created <RelativeTime timestamp={key.createdAt} fallback="at some point" />
  </div>

  <div class="state text-sm">
    <p class={["font-medium", STATES[key.state].tone]}>{STATES[key.state].label}</p>
    {#if key.state === "active"}
      <p class="text-base-content/70">
        {#if key.expires}
          Expires <RelativeTime timestamp={key.expires} />
        {:else}
          Never expires
        {/if}
      </p>
    {/if}
  </div>

  <div class="menu-cell justify-self-end">
    {#if canWrite && tasks.length}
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
</li>

<style>
.key {
  grid-template:
    "which menu" auto
    "for state" auto
    "traits traits" auto
    "made made" auto
    / minmax(0, 1fr) auto;
}

.which {
  grid-area: which;
}

.for {
  grid-area: for;
}

.traits {
  grid-area: traits;
}

.made {
  grid-area: made;
}

.state {
  grid-area: state;
}

.menu-cell {
  grid-area: menu;
}

@media (width >= 64rem) {
  .key {
    grid-template:
      "which for traits made state menu" auto /
      minmax(0, 1fr) 11rem 10rem 11rem 8rem 2rem;
  }
}
</style>
