<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import Status from "#lib/components/ui/Status.svelte"
import { personCard } from "#lib/personCard.svelte.ts"
import { plural } from "#lib/tailnet/format.ts"
import { writeMachineQuery } from "#lib/tailnet/machineQuery.ts"
import { ROLES, STATUSES, type UserView } from "#lib/tailnet/users.ts"
import Avatar from "./Avatar.svelte"
import { isBreaking, TASK_LABELS, type UserTask, userTasks } from "./tasks.ts"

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

const tasks = $derived(canWrite ? userTasks(user, kind) : [])

const status = $derived(STATUSES[user.status] ?? user.status)
const isHeldBack = $derived(
  user.status === "needs-approval" || user.status === "suspended"
)

const standing = $derived.by(() => {
  if (kind === "headscale") return user.provider?.toUpperCase() || "Local"

  return user.shared ? "Shared with only" : (ROLES[user.role] ?? user.role)
})

// the login, unless it is the name already shown
const login = $derived(
  [user.name, user.email].find(text => text && text !== user.label) ?? ""
)
</script>

<li
  class="entry tile transition-colors hover:bg-base-300/70"
  style:--columns="8rem 6rem 7rem"
  style:--columns-roomy="minmax(11rem, 0.9fr) minmax(7rem, 0.6fr) minmax(8rem, 0.5fr)"
>
  <div class="entry-name">
    <Avatar person={user} size="sm" />
    <!-- the button covers the row, so anywhere that is not a control opens it -->
    <button
      type="button"
      class="min-w-0 truncate text-left text-sm font-medium after:absolute after:inset-0"
      aria-haspopup="dialog"
      onclick={() => personCard.open(kind, user)}
    >
      {user.label}
    </button>
    {#if login}
      <div class="entry-extras">
        <p class="truncate text-xs text-faint @max-[7rem]/extras:hidden" title={login}>
          {login}
        </p>
      </div>
    {/if}
  </div>

  <div class="entry-parts text-sm">
    <div class="min-w-0">
      {#if isHeldBack}
        <Status tone="warning">{status}</Status>
      {:else}
        <p class="truncate text-soft">{standing}</p>
      {/if}
    </div>

    <div class="relative z-1 min-w-0 shrink-0 justify-self-start">
      {#if user.machineCount}
        <a
          class="link text-soft"
          href="/{kind}/machines{writeMachineQuery({ owner: user.name })}"
        >
          {plural(user.machineCount, "machine")}
        </a>
      {:else}
        <!-- a card would have a hole here, a column does not -->
        <p class="hidden text-faint @min-[0rem]/cards:block">No machines</p>
      {/if}
    </div>

    <div class="entry-end truncate text-faint">
      {#if kind === "headscale"}
        Added <RelativeTime timestamp={user.createdAt} fallback="at some point" />
      {:else if user.connected}
        Connected
      {:else}
        <RelativeTime timestamp={user.lastSeen} />
      {/if}
    </div>
  </div>

  {#if canWrite}
    <div class="entry-menu relative z-1 w-8 pointer-coarse:w-11">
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
  {/if}
</li>
