<script lang="ts">
import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte"
import CopyField from "#lib/components/ui/CopyField.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { parseAuthId } from "#lib/tailnet/authId.ts"
import { type JoinTarget, joinCommand } from "#lib/tailnet/commands.ts"

let {
  actionFor,
  owners,
  join,
  canAnswer,
  onsuccess
}: {
  actionFor: (name: string) => string
  owners: { id: string; name: string }[]
  join: JoinTarget
  /** Whether the server can turn a login down and let an SSH session in. */
  canAnswer: boolean
  onsuccess: () => void
} = $props()

let pasted = $state("")
// only asked for when the id came without the URL that would say
let chosen = $state<"machine" | "ssh">("machine")
let refusing = $state(false)

const login = $derived(parseAuthId(pasted))
const kind = $derived(login && (login.kind ?? chosen))

const answering = new Submission({ onsuccess: finish })

function finish() {
  pasted = ""
  onsuccess()
}
</script>

<form method="POST" class="flex flex-col gap-4" {@attach answering.attach}>
  <CopyField label="Run this on the machine" value={joinCommand(join)} wrap />

  <label class="flex flex-col gap-1 text-sm">
    <span class="font-medium">Paste the URL it prints</span>
    <input
      name="login"
      class="input input-sm w-full"
      placeholder="{join.loginServer}/register/..."
      autocomplete="off"
      spellcheck="false"
      bind:value={pasted}
    />
    <span class="text-base-content/70">
      {canAnswer
        ? "The URL of an SSH check works here too, and so does the id alone."
        : "The id at the end of it is enough too."}
    </span>
  </label>

  {#if pasted.trim() && !login}
    <p class="text-sm text-error" role="alert">
      There is no login id in that. Paste the whole URL.
    </p>
  {/if}

  {#if login && !login.kind && canAnswer}
    <fieldset class="flex flex-col gap-2 text-sm">
      <legend class="mb-2 font-medium">What is waiting?</legend>
      <label class="flex items-center gap-2">
        <input type="radio" class="radio radio-sm" value="machine" bind:group={chosen} />
        A machine that wants to join
      </label>
      <label class="flex items-center gap-2">
        <input type="radio" class="radio radio-sm" value="ssh" bind:group={chosen} />
        An SSH session that needs a check
      </label>
    </fieldset>
  {/if}

  {#if kind === "machine"}
    <label class="flex flex-col gap-1 text-sm">
      <span class="font-medium">Belongs to</span>
      <select name="user" class="select select-sm w-full">
        {#each owners as user (user.id)}
          <option value={user.name}>{user.name}</option>
        {/each}
      </select>
    </label>
  {:else if kind === "ssh"}
    <p class="text-sm">
      Someone is waiting to open an SSH session that the policy wants checked.
      Approve it only if you know who it is.
    </p>
  {/if}

  {#if kind}
    <div class="flex gap-2">
      <button
        class="btn btn-primary btn-sm"
        formaction={actionFor(kind === "machine" ? "register" : "approve")}
        disabled={answering.busy || (kind === "machine" && !owners.length)}
      >
        {kind === "machine" ? "Add machine" : "Approve session"}
      </button>
      {#if canAnswer}
        <button
          type="button"
          class="btn btn-ghost btn-sm text-error"
          onclick={() => (refusing = true)}
          disabled={answering.busy}
        >
          Turn down
        </button>
      {/if}
    </div>
  {/if}
</form>

{#if refusing}
  <ConfirmDialog
    open
    onclose={() => (refusing = false)}
    onsuccess={finish}
    action={actionFor("reject")}
    title={kind === "ssh" ? "Turn down the SSH session" : "Turn down the machine"}
    consequence={kind === "ssh"
      ? "The session is refused. Whoever is waiting has to connect again to ask once more."
      : "The machine does not join. To ask once more, someone has to run tailscale up on it again."}
    confirmLabel="Turn down"
    fields={{ login: pasted }}
  />
{/if}
