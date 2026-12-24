<script lang="ts">
import UserPlus from "@lucide/svelte/icons/user-plus"
import Users from "@lucide/svelte/icons/users"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import EmptyState from "#lib/components/ui/EmptyState.svelte"
import ViewToggle from "#lib/components/ui/ViewToggle.svelte"
import CreateUser from "#lib/components/users/CreateUser.svelte"
import type { UserTask } from "#lib/components/users/tasks.ts"
import UserRow from "#lib/components/users/UserRow.svelte"
import UserTaskDialog from "#lib/components/users/UserTaskDialog.svelte"
import { nounFor } from "#lib/tailnet/format.ts"
import type { UserView } from "#lib/tailnet/users.ts"
import { getViewChoice } from "#lib/view.svelte.ts"

let { data } = $props()

const view = getViewChoice()

const kind = $derived(data.plane.kind)
const canCreate = $derived(data.canWrite && kind === "headscale")

let adding = $state(false)
let task = $state<{ name: UserTask; user: UserView } | null>(null)

const waiting = $derived(
  data.users.filter(user => user.status === "needs-approval").length
)
</script>

<svelte:head><title>Users | {data.plane.label} | PaneScale</title></svelte:head>

<PageHeader
  title="Users"
  facts={[
    { count: data.users.length, text: nounFor(data.users.length, "user") },
    ...(waiting
      ? [{ count: waiting, text: "waiting for approval", tone: "warning" as const }]
      : [])
  ]}
  hint={kind === "tailscale"
    ? "People join through your identity provider or an invitation from Tailscale's own console. Here you decide what they may do."
    : ""}
>
  {#snippet action()}
    <ViewToggle />
    {#if canCreate}
      <button class="btn btn-primary btn-sm gap-1.5" onclick={() => (adding = true)}>
        <UserPlus class="size-4" />
        Add user
      </button>
    {/if}
  {/snippet}
</PageHeader>

{#if data.users.length}
  <ul class={["panel entries p-2", view.current === "grid" && "entries-grid"]}>
    {#each data.users as user (user.id)}
      <UserRow
        {user}
        {kind}
        view={view.current}
        canWrite={data.canWrite}
        ontask={(name, target) => (task = { name, user: target })}
      />
    {/each}
  </ul>
{:else}
  <EmptyState
    icon={Users}
    title="No users yet"
    hint="A user owns machines and can be named in access rules."
  >
    {#snippet action()}
      {#if canCreate}
        <button class="btn btn-primary btn-sm" onclick={() => (adding = true)}>
          Add the first user
        </button>
      {/if}
    {/snippet}
  </EmptyState>
{/if}

{#if canCreate}
  <CreateUser open={adding} onclose={() => (adding = false)} />
{/if}

{#if task}
  <UserTaskDialog task={task.name} user={task.user} {kind} onclose={() => (task = null)} />
{/if}
