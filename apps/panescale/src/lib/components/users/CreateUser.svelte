<script lang="ts">
import Dialog from "#lib/components/ui/Dialog.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import UserNameField from "./UserNameField.svelte"

let { open, onclose }: { open: boolean; onclose: () => void } = $props()

const saving = new Submission({ onsuccess: () => onclose() })

const extras = [
  { name: "displayName", label: "Display name", type: "text" },
  { name: "email", label: "Email", type: "email" },
  { name: "pictureUrl", label: "Picture URL", type: "url" }
]
</script>

<Dialog
  {open}
  {onclose}
  title="Add user"
>
  <form
    id="add-user"
    method="POST"
    action="?/create"
    class="grid gap-4 sm:grid-cols-2"
    {@attach saving.attach}
  >
    <UserNameField />
    {#each extras as field (field.name)}
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">{field.label}</span>
        <input
          name={field.name}
          type={field.type}
          placeholder="Optional"
          class="input input-sm w-full"
        />
      </label>
    {/each}
    <p class="text-sm text-soft sm:col-span-2">
      Only the name can change later.
    </p>
  </form>

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>Cancel</button>
    <button form="add-user" class="btn btn-primary btn-sm" disabled={saving.busy}>
      Add user
    </button>
  {/snippet}
</Dialog>
