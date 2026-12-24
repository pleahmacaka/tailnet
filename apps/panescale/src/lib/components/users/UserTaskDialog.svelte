<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import { untrack } from "svelte"
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { plural } from "#lib/tailnet/format.ts"
import { writeMachineQuery } from "#lib/tailnet/machineQuery.ts"
import { ASSIGNABLE_ROLES, ROLES, type UserView } from "#lib/tailnet/users.ts"
import { isBreaking, type UserTask } from "./tasks.ts"
import UserNameField from "./UserNameField.svelte"

let {
  task,
  user,
  kind,
  onclose,
  onsuccess
}: {
  task: UserTask
  user: UserView
  kind: ControlPlaneKind
  onclose: () => void
  onsuccess?: (task: UserTask) => void
} = $props()

// closing takes the task away, and what comes after still has to know it
const done = untrack(() => task)

const saving = new Submission({
  onsuccess: () => {
    onclose()
    onsuccess?.(done)
  }
})

// the card of a person opens on every page, and only this one has the actions
const actionFor = (name: string) => `/${kind}/users?/${name}`

const machinesHref = $derived(
  `/${kind}/machines${writeMachineQuery({ owner: user.name })}`
)

const confirmations = $derived({
  approve: {
    title: `Approve ${user.label}`,
    consequence: `${user.label} can add machines and reach whatever the policy allows.`,
    confirmLabel: "Approve"
  },
  suspend: {
    title: `Suspend ${user.label}`,
    consequence: `The machines of ${user.label} lose access to the tailnet until you restore them.`,
    confirmLabel: "Suspend"
  },
  restore: {
    title: `Restore ${user.label}`,
    consequence: `${user.label} and their machines get their access back.`,
    confirmLabel: "Restore"
  },
  delete: {
    title: `Delete ${user.label}`,
    consequence:
      kind === "headscale"
        ? `${user.label} and every auth key made for them are gone. Rules that name ${user.name}@ stop matching anyone.`
        : `${user.label} (${user.name}) is removed from the tailnet${user.machineCount ? `, together with ${plural(user.machineCount, "machine")}` : ""}.`,
    confirmLabel: "Delete"
  }
})
</script>

{#if task === "rename"}
  <Dialog open {onclose} title="Rename {user.label}">
    <form
      id="rename-user"
      method="POST"
      action={actionFor("rename")}
      class="flex flex-col gap-4"
      {@attach saving.attach}
    >
      <input type="hidden" name="id" value={user.id} />
      <UserNameField value={user.name} />
      <p class="text-sm">
        Rules that name {user.name}@ stop matching, so change the
        <a class="link" href="/{kind}/access">policy</a> along with it.
      </p>
    </form>

    {#snippet footer()}
      <span class="flex-1"></span>
      <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Cancel</button>
      <button form="rename-user" class="btn btn-primary btn-sm" disabled={saving.busy}>
        Rename
      </button>
    {/snippet}
  </Dialog>
{:else if task === "role"}
  <Dialog open {onclose} title="Change the role of {user.label}">
    <form
      id="user-role"
      method="POST"
      action={actionFor("setRole")}
      class="flex flex-col gap-4"
      {@attach saving.attach}
    >
      <input type="hidden" name="id" value={user.id} />
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">Role</span>
        <select name="role" class="select w-full" value={user.role}>
          {#each ASSIGNABLE_ROLES as role (role)}
            <option value={role}>{ROLES[role]}</option>
          {/each}
        </select>
        <span class="text-base-content/70">
          Decides what they can change in the tailnet, not which machines they
          reach. An admin can change everything except the owner.
        </span>
      </label>
    </form>

    {#snippet footer()}
      <span class="flex-1"></span>
      <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Cancel</button>
      <button form="user-role" class="btn btn-primary btn-sm" disabled={saving.busy}>
        Save role
      </button>
    {/snippet}
  </Dialog>
{:else if task === "delete" && kind === "headscale" && user.machineCount}
  <Dialog open {onclose} title="{user.label} still owns machines">
    <p class="text-sm">
      Headscale only deletes a user without machines. Delete the
      {plural(user.machineCount, "machine")} of {user.label} first, or tag them so
      they belong to their tags.
    </p>

    {#snippet footer()}
      <span class="flex-1"></span>
      <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Close</button>
      <a class="btn btn-primary btn-sm" href={machinesHref}>Show their machines</a>
    {/snippet}
  </Dialog>
{:else}
  {const text = $derived(confirmations[task])}
  <ConfirmDialog
    open
    {onclose}
    onsuccess={() => onsuccess?.(done)}
    tone={isBreaking(task) ? "breaking" : "plain"}
    action={actionFor(task)}
    title={text.title}
    consequence={text.consequence}
    confirmLabel={text.confirmLabel}
    fields={{ id: user.id }}
  />
{/if}
