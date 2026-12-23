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
  description="A user owns machines and can be named in access rules."
>
  <form
    id="add-user"
    method="POST"
    action="?/create"
    class="flex flex-col gap-4"
    {@attach saving.attach}
  >
    <UserNameField />
    {#each extras as field (field.name)}
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">
          {field.label}
          <span class="font-normal text-base-content/70">(optional)</span>
        </span>
        <input name={field.name} type={field.type} class="input w-full" />
      </label>
    {/each}
    <p class="text-sm text-base-content/70">
      Headscale has no way to change these three later, only the name.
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
