<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Dialog from "#lib/components/ui/Dialog.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import Status from "#lib/components/ui/Status.svelte"
import { plural } from "#lib/tailnet/format.ts"
import { writeMachineQuery } from "#lib/tailnet/machineQuery.ts"
import type { Person } from "#lib/tailnet/people.ts"
import { type PersonCardData, ROLES, STATUSES } from "#lib/tailnet/users.ts"
import Avatar from "./Avatar.svelte"
import { isBreaking, TASK_LABELS, type UserTask, userTasks } from "./tasks.ts"
import UserTaskDialog from "./UserTaskDialog.svelte"

let {
  person,
  kind,
  canWrite,
  onclose
}: {
  person: Person
  kind: ControlPlaneKind
  canWrite: boolean
  onclose: () => void
} = $props()

let task = $state<UserTask | null>(null)
let card = $state.raw<PersonCardData | null>(null)
let problem = $state("")

const user = $derived(card?.user ?? null)
const tasks = $derived(user && canWrite ? userTasks(user, kind) : [])
const machinesHref = $derived(
  `/${kind}/machines${writeMachineQuery({ owner: person.name })}`
)

async function load() {
  problem = ""

  try {
    const answer = await fetch(
      `/${kind}/people/${encodeURIComponent(person.name)}`,
      { headers: { accept: "application/json" } }
    )
    const body = await answer.json()
    if (answer.ok) card = body
    else problem = body.message
  } catch {
    problem = "PaneScale did not answer"
  }
}

$effect(() => {
  load()
})

function finish(done: UserTask) {
  task = null
  // after these two there is nobody by this name anymore
  if (done === "delete" || done === "rename") onclose()
  else load()
}
</script>

{#snippet fact(label: string, value: string)}
  {#if value}
    <div class="min-w-0">
      <dt class="text-xs text-faint">{label}</dt>
      <dd class="text-sm break-words">{value}</dd>
    </div>
  {/if}
{/snippet}

{#if task && user}
  <UserTaskDialog
    {task}
    {user}
    {kind}
    onclose={() => (task = null)}
    onsuccess={finish}
  />
{:else}
  <Dialog open {onclose} title={person.label} description={person.name}>
    {#snippet lead()}
      <Avatar {person} size="lg" />
    {/snippet}

    {#if problem}
      <p class="text-sm text-error" role="alert">{problem}</p>
      <button type="button" class="btn btn-sm self-start" onclick={load}>Try again</button>
    {:else if !card}
      <div class="flex h-40 items-center justify-center" role="status">
        <span class="loading loading-sm loading-spinner text-faint"></span>
        <span class="sr-only">Loading</span>
      </div>
    {:else}
      {#if user}
        <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
          {#if kind === "tailscale"}
            {@render fact("Role", user.shared ? "Shared with only" : (ROLES[user.role] ?? user.role))}
            <div>
              <dt class="text-xs text-faint">Status</dt>
              <dd>
                <Status
                  tone={user.status === "active"
                    ? "success"
                    : user.status === "idle"
                      ? "off"
                      : "warning"}
                >
                  {STATUSES[user.status] ?? user.status}
                </Status>
              </dd>
            </div>
          {:else}
            {@render fact(
              "Signs in",
              user.provider ? `With ${user.provider.toUpperCase()}` : "Created here"
            )}
          {/if}
          {#if user.email !== person.name}
            {@render fact("Email", user.email)}
          {/if}
          <div>
            <dt class="text-xs text-faint">Added</dt>
            <dd class="text-sm">
              <RelativeTime timestamp={user.createdAt} fallback="Unknown" />
            </dd>
          </div>
          {#if kind === "tailscale"}
            <div>
              <dt class="text-xs text-faint">Last seen</dt>
              <dd class="text-sm">
                {#if user.connected}
                  Connected now
                {:else}
                  <RelativeTime timestamp={user.lastSeen} fallback="Never" />
                {/if}
              </dd>
            </div>
          {/if}
        </dl>
      {:else}
        <p class="text-sm text-soft">
          {card.isReadable
            ? "Not a member here. A machine of theirs is shared in from another tailnet."
            : "The key PaneScale uses may not read users, so this is all there is to show."}
        </p>
      {/if}

      <section class="flex flex-col gap-1.5">
        <h3 class="flex items-baseline justify-between gap-3 text-sm font-semibold">
          {card.machines.length ? plural(card.machines.length, "machine") : "No machines"}
          {#if card.machines.length}
            <a class="link text-xs font-normal" href={machinesHref}>Show in the list</a>
          {/if}
        </h3>
        {#if card.machines.length}
          <ul class="flex max-h-56 flex-col gap-1 overflow-y-auto">
            {#each card.machines as machine (machine.id)}
              <li>
                <a
                  href="/{kind}/machines/{machine.id}"
                  class="tile flex items-center gap-2.5 px-3.5 py-2.5 text-sm transition-colors hover:bg-base-300/70"
                >
                  <span
                    class={[
                      "size-2 shrink-0 rounded-full",
                      machine.online ? "bg-success" : "bg-base-content/30"
                    ]}
                  ></span>
                  <span
                    class={["min-w-0 flex-1 truncate font-medium", !machine.online && "text-soft"]}
                  >
                    {machine.name}
                  </span>
                  <span class="text-xs text-faint">
                    {#if machine.online}
                      Connected
                    {:else}
                      <RelativeTime timestamp={machine.lastSeen} fallback="Never seen" />
                    {/if}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}

    {#snippet footer()}
      {#each tasks as name (name)}
        <button
          type="button"
          class={["btn btn-sm", isBreaking(name) && "text-error"]}
          onclick={() => (task = name)}
        >
          {TASK_LABELS[name]}
        </button>
      {/each}
      <span class="flex-1"></span>
      <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Close</button>
    {/snippet}
  </Dialog>
{/if}
