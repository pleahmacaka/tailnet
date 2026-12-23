<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import Status from "#lib/components/ui/Status.svelte"
import { plural } from "#lib/tailnet/format.ts"
import { writeMachineQuery } from "#lib/tailnet/machineQuery.ts"
import { ROLES, STATUSES, type UserView } from "#lib/tailnet/users.ts"
import Avatar from "./Avatar.svelte"
import type { UserTask } from "./tasks.ts"

let {
  user,
  kind,
  canWrite,
  ontask
}: {
  user: UserView
  kind: ControlPlaneKind
  canWrite: boolean
  ontask: (task: UserTask, user: UserView) => void
} = $props()

const TASKS: Record<UserTask, string> = {
  approve: "Approve",
  role: "Change role",
  restore: "Restore",
  suspend: "Suspend",
  rename: "Rename",
  delete: "Delete"
}

const tasks = $derived.by<UserTask[]>(() => {
  if (!canWrite) return []

  if (kind === "headscale") {
    // the identity provider owns the name of anyone who came from one
    return user.provider ? ["delete"] : ["rename", "delete"]
  }

  if (user.role === "owner" || user.shared) return []
  if (user.status === "needs-approval") return ["approve", "delete"]

  return ["role", user.status === "suspended" ? "restore" : "suspend", "delete"]
})

const needsAction = $derived(user.status === "needs-approval")

// people from an identity provider often have the same text in every field
const secondary = $derived(
  [...new Set([user.displayName, user.email])].filter(
    text => text && text !== user.name
  )
)
</script>

<li
  class="user grid items-center gap-x-4 gap-y-1 border-b border-base-300 px-4 py-3 last:border-b-0"
>
  <div class="avatar-cell"><Avatar {user} /></div>

  <div class="who min-w-0">
    <p class="truncate text-sm font-medium">{user.name}</p>
    {#if secondary.length}
      <p class="truncate text-sm text-base-content/70">{secondary.join(", ")}</p>
    {/if}
  </div>

  <div class="standing text-sm">
    {#if kind === "headscale"}
      <span class="text-base-content/70">
        {user.provider ? `Signs in with ${user.provider.toUpperCase()}` : "Created here"}
      </span>
    {:else}
      <p>{user.shared ? "Shared with only" : (ROLES[user.role] ?? user.role)}</p>
      {const status = $derived(STATUSES[user.status] ?? user.status)}
      {#if needsAction || user.status === "suspended"}
        <Status tone="warning">{status}</Status>
      {:else}
        <p class="text-base-content/70">{status}</p>
      {/if}
    {/if}
  </div>

  <div class="machines text-sm">
    {#if user.machineCount}
      <a
        class="link"
        href="/{kind}/machines{writeMachineQuery({ owner: user.name })}"
      >
        {plural(user.machineCount, "machine")}
      </a>
    {:else}
      <span class="text-base-content/70">No machines</span>
    {/if}
  </div>

  <div class="when text-sm text-base-content/70">
    {#if kind === "headscale"}
      Added <RelativeTime timestamp={user.createdAt} fallback="at some point" />
    {:else if user.connected}
      Connected
    {:else}
      Seen <RelativeTime timestamp={user.lastSeen} />
    {/if}
  </div>

  <div class="menu-cell justify-self-end">
    {#if tasks.length}
      <RowMenu label="Actions for {user.name}">
        {#each tasks as task (task)}
          <li>
            <button
              type="button"
              class={task === "delete" || task === "suspend" ? "text-error" : ""}
              onclick={() => ontask(task, user)}
            >
              {TASKS[task]}
            </button>
          </li>
        {/each}
      </RowMenu>
    {/if}
  </div>
</li>

<style>
.user {
  grid-template:
    "avatar who menu" auto
    ". standing machines" auto
    ". when when" auto
    / auto minmax(0, 1fr) auto;
}

.avatar-cell {
  grid-area: avatar;
}

.who {
  grid-area: who;
}

.standing {
  grid-area: standing;
}

.machines {
  grid-area: machines;
}

.when {
  grid-area: when;
}

.menu-cell {
  grid-area: menu;
}

@media (width >= 64rem) {
  .user {
    grid-template:
      "avatar who standing machines when menu" auto /
      auto minmax(0, 1fr) 11rem 7rem 9rem 2rem;
  }
}
</style>
