<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import Status from "#lib/components/ui/Status.svelte"
import { personCard } from "#lib/personCard.svelte.ts"
import { plural } from "#lib/tailnet/format.ts"
import { writeMachineQuery } from "#lib/tailnet/machineQuery.ts"
import { ROLES, STATUSES, type UserView } from "#lib/tailnet/users.ts"
import type { ListView } from "#lib/view.svelte.ts"
import Avatar from "./Avatar.svelte"
import { isBreaking, TASK_LABELS, type UserTask, userTasks } from "./tasks.ts"

let {
  user,
  kind,
  view,
  canWrite,
  ontask
}: {
  user: UserView
  kind: ControlPlaneKind
  view: ListView
  canWrite: boolean
  ontask: (task: UserTask, user: UserView) => void
} = $props()

const tasks = $derived(canWrite ? userTasks(user, kind) : [])

const status = $derived(STATUSES[user.status] ?? user.status)
const isHeldBack = $derived(
  user.status === "needs-approval" || user.status === "suspended"
)

// the login, unless it is the name already shown
const login = $derived(
  [user.name, user.email].find(text => text && text !== user.label) ?? ""
)
</script>

<li
  class={[
    "user tile relative grid items-center gap-x-4 gap-y-1 px-4 py-2 transition-colors hover:bg-base-300/70",
    view === "grid" ? "in-grid py-3" : "in-list"
  ]}
>
  <div class="avatar-cell"><Avatar person={user} /></div>

  <div class="who min-w-0">
    <!-- the button covers the row, so anywhere that is not a control opens it -->
    <button
      type="button"
      class="block max-w-full truncate text-left text-sm font-medium after:absolute after:inset-0"
      aria-haspopup="dialog"
      onclick={() => personCard.open(kind, user)}
    >
      {user.label}
    </button>
    {#if login}
      <p class="truncate text-xs text-base-content/70" title={login}>{login}</p>
    {/if}
  </div>

  <div class="standing min-w-0 text-sm">
    {#if kind === "headscale"}
      <p class="truncate text-base-content/70">
        {user.provider ? `Signs in with ${user.provider.toUpperCase()}` : "Created here"}
      </p>
    {:else}
      <p class="truncate">
        {user.shared ? "Shared with only" : (ROLES[user.role] ?? user.role)}
      </p>
      <Status tone={isHeldBack ? "warning" : user.status === "active" ? "success" : "off"}>
        {status}
      </Status>
    {/if}
  </div>

  <div class="machines relative z-1 text-sm">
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

  <div class="menu-cell relative z-1 justify-self-end">
    {#if tasks.length}
      <RowMenu label="Actions for {user.label}">
        {#each tasks as task (task)}
          <li>
            <button
              type="button"
              class={isBreaking(task) ? "text-error" : ""}
              onclick={() => ontask(task, user)}
            >
              {TASK_LABELS[task]}
            </button>
          </li>
        {/each}
      </RowMenu>
    {/if}
  </div>
</li>

<style>
.in-list {
  grid-template:
    "avatar who menu" auto
    ". standing machines" auto
    ". when when" auto
    / auto minmax(0, 1fr) auto;
}

.in-grid {
  grid-template:
    "avatar who menu" 1fr
    "standing standing machines" auto
    "when when when" auto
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

.in-grid .machines {
  align-self: end;
}

@media (width >= 80rem) {
  .in-list {
    grid-template:
      "avatar who standing machines when menu" auto /
      auto minmax(0, 1fr) 11rem 7rem 10.5rem 2rem;
  }
}
</style>
