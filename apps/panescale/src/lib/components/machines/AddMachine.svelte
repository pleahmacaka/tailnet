<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import AuthKeyForm from "#lib/components/keys/AuthKeyForm.svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import type { JoinTarget } from "#lib/tailnet/commands.ts"
import LoginApproval from "./LoginApproval.svelte"

let {
  kind,
  open,
  onclose,
  owners,
  tags,
  join,
  canAnswer,
  actionFor
}: {
  kind: ControlPlaneKind
  open: boolean
  onclose: () => void
  owners: { id: string; name: string }[]
  tags: string[]
  join: JoinTarget
  /** Whether the server can turn a login down and let an SSH session in. */
  canAnswer: boolean
  actionFor: (name: string) => string
} = $props()

let way = $state<"key" | "login">("key")

const ways = [
  { key: "key" as const, label: "With an auth key" },
  { key: "login" as const, label: "Approve a login" }
]
</script>

<Dialog {open} {onclose} title="Add a machine" size="lg">
  {#if open}
    {#if kind === "headscale"}
      <div role="tablist" class="tabs tabs-border -mt-3" aria-label="How it joins">
        {#each ways as option (option.key)}
          <button
            type="button"
            role="tab"
            class={["tab", way === option.key && "tab-active"]}
            aria-selected={way === option.key}
            onclick={() => (way = option.key)}
          >
            {option.label}
          </button>
        {/each}
      </div>
    {/if}

    {#if way === "key"}
      <p class="text-sm text-base-content/70">
        A key lets a machine join without anyone signing in on it.
        {#if kind === "tailscale"}
          To sign in instead, run <code class="text-base-content">tailscale up</code>
          on the machine and open the URL it prints.
        {/if}
      </p>
      <AuthKeyForm {kind} action={actionFor("createKey")} {owners} {tags} {join} />
    {:else}
      <LoginApproval {actionFor} {owners} {join} {canAnswer} onsuccess={onclose} />
    {/if}
  {/if}
</Dialog>
