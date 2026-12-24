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
    view === "grid" ? "py-3" : "in-list"
  ]}
>
  <div class="who flex min-w-0 items-center gap-3">
    <Avatar person={user} />
    <div class="min-w-0">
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
      <p class="truncate text-xs text-faint" title={login}>{login}</p>
    {/if}
    </div>
  </div>

  <div class="standing min-w-0 text-sm">
    {#if kind === "headscale"}
      <p class="truncate text-soft">
        {user.provider ? `Signs in with ${user.provider.toUpperCase()}` : "Created here"}
      </p>
    {:else}
      <p class="truncate text-soft">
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
        class="link text-soft"
        href="/{kind}/machines{writeMachineQuery({ owner: user.name })}"
      >
        {plural(user.machineCount, "machine")}
      </a>
    {:else}
      <span class="text-faint">No machines</span>
    {/if}
  </div>

  <div class="when text-sm text-faint">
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
.user {
  grid-template:
    "who who menu" 1fr
    "standing machines machines" auto
    "when when when" auto
    / minmax(0, 1fr) auto auto;
}

.who {
  grid-area: who;
}

.standing {
  grid-area: standing;
}

.machines {
  grid-area: machines;
  align-self: end;
}

.when {
  grid-area: when;
}

.menu-cell {
  grid-area: menu;
}

@media (width >= 80rem) {
  .in-list {
    grid-template:
      "who standing machines when menu" auto /
      minmax(0, 1fr) 11rem 7rem 10.5rem 2rem;
  }

  .in-list .machines {
    align-self: center;
  }
}
</style>
