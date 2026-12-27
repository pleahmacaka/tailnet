<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left"
import Pencil from "@lucide/svelte/icons/pencil"
import ShieldCheck from "@lucide/svelte/icons/shield-check"
import type { ControlPlaneKind } from "@tailnet/core"
import Tabs from "#lib/components/layout/Tabs.svelte"
import Badge from "#lib/components/ui/Badge.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
import PersonButton from "#lib/components/users/PersonButton.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { type Tabs as TabList, tabHref } from "#lib/tabs.ts"
import { osName } from "#lib/tailnet/format.ts"
import type { MachineView } from "#lib/tailnet/machines.ts"
import type { MachineTab } from "#lib/tailnet/machineTabs.ts"
import { SOLVED_ON } from "#lib/tailnet/machineTabs.ts"
import Address from "./Address.svelte"
import AttentionList from "./AttentionList.svelte"
import RenameMachine from "./RenameMachine.svelte"

/** Which machine this is and how it is doing, above every tab. */
let {
  machine,
  kind,
  tabs,
  tab,
  editable
}: {
  machine: MachineView
  kind: ControlPlaneKind
  tabs: TabList<MachineTab>
  tab: MachineTab
  editable: boolean
} = $props()

const SHOWN_TAGS = 2

let renaming = $state(false)

const approving = new Submission()

const badges = $derived(
  [
    machine.isSelf && "This machine",
    machine.ephemeral && "Ephemeral",
    machine.external && "Shared in"
  ].filter(badge => typeof badge === "string")
)
</script>

<header class="panel flex flex-col gap-3 p-2">
  <div class="flex flex-col gap-1 pt-1.5">
    <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-1">
      <div class="flex min-w-0 flex-1 items-start gap-1.5">
        <a
          href="/{kind}/machines"
          class="btn btn-ghost btn-sm btn-square"
          aria-label="All machines"
          title="All machines"
        >
          <ArrowLeft class="size-4" />
        </a>
        <div class="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 class="text-xl font-semibold tracking-tight wrap-anywhere">{machine.name}</h1>
          {#each badges as badge (badge)}
            <Badge label={badge} />
          {/each}
        </div>
      </div>

      {#if editable}
        <div class="flex flex-wrap gap-2 px-1">
          {#if !machine.authorized}
            <form method="POST" action="?/setAuthorized" {@attach approving.attach}>
              <input type="hidden" name="authorized" value="true" />
              <button class="btn btn-primary btn-sm gap-1.5" disabled={approving.busy}>
                <ShieldCheck class="size-4" />
                Approve device
              </button>
            </form>
          {/if}
          <button
            type="button"
            class="btn btn-sm gap-1.5"
            onclick={() => (renaming = true)}
          >
            <Pencil class="size-3.5" />
            Rename
          </button>
        </div>
      {/if}
    </div>

    <div class="flex flex-col gap-1 px-3 sm:pl-10.5">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-soft">
        <p class="flex items-center gap-2">
          <span
            class={[
              "size-2 rounded-full",
              machine.online ? "bg-success" : "bg-base-content/30"
            ]}
          ></span>
          {#if machine.online}
            Connected
          {:else if machine.lastSeen}
            Offline
            <span class="text-faint"><RelativeTime timestamp={machine.lastSeen} /></span>
          {:else}
            Never seen
          {/if}
        </p>
        {#if machine.addresses[0]}
          <Address address={machine.addresses[0]} />
        {/if}
        {#if machine.owner}
          <PersonButton person={machine.owner} {kind} />
        {:else}
          <span class="flex items-center gap-1.5">
            {#each machine.tags.slice(0, SHOWN_TAGS) as tag (tag)}
              <Tag {tag} />
            {/each}
            {#if machine.tags.length > SHOWN_TAGS}
              <span class="text-xs text-faint" title={machine.tags.join("\n")}>
                +{machine.tags.length - SHOWN_TAGS}
              </span>
            {/if}
          </span>
        {/if}
        {#if machine.os}
          <p class="flex items-center gap-1.5">
            <SystemIcon os={machine.os} />
            {osName(machine.os)}
          </p>
        {/if}
      </div>

      {#if machine.attention.length}
        <div class="flex flex-wrap gap-x-5 gap-y-1">
          {#each machine.attention as reason (reason.kind)}
            {const solvedOn = $derived(SOLVED_ON[reason.kind])}
            {#if solvedOn && solvedOn !== tab}
              <a
                href={tabHref(tabs, solvedOn)}
                data-sveltekit-noscroll
                class="underline decoration-base-content/30 underline-offset-3 hover:decoration-base-content"
              >
                <AttentionList attention={[reason]} />
              </a>
            {:else}
              <AttentionList attention={[reason]} />
            {/if}
          {/each}
        </div>
      {/if}
      {#if machine.external}
        <p class="text-xs text-faint">Only its own tailnet can change it</p>
      {/if}
    </div>
  </div>

  <Tabs {tabs} label={machine.name} />
</header>

{#if renaming}
  <RenameMachine {machine} onclose={() => (renaming = false)} />
{/if}
