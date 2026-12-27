<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Badge from "#lib/components/ui/Badge.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import TagList from "#lib/components/ui/TagList.svelte"
import PersonButton from "#lib/components/users/PersonButton.svelte"
import { osName, shortVersion } from "#lib/tailnet/format.ts"
import type { Attention, MachineView } from "#lib/tailnet/machines.ts"
import Address from "./Address.svelte"
import AttentionList from "./AttentionList.svelte"
import type { MachineTask } from "./tasks.ts"

let {
  machine,
  kind,
  href,
  canWrite,
  showSystem,
  selecting,
  selected = $bindable(false),
  ontask
}: {
  machine: MachineView
  kind: ControlPlaneKind
  href: string
  canWrite: boolean
  /** Off when nothing on this control plane reports a system. */
  showSystem: boolean
  /** The row is there to be ticked instead of opened. */
  selecting: boolean
  selected?: boolean
  ontask: (task: MachineTask, machine: MachineView) => void
} = $props()

const id = $props.id()

const editable = $derived(canWrite && !machine.external)

/** What is offline steps back, down to its address and owner. */
const shade = $derived(machine.online ? "text-soft" : "text-faint")

const badges = $derived(
  [
    machine.isSelf && "This machine",
    machine.external && "Shared in",
    machine.ephemeral && "Ephemeral",
    machine.routes.some(route => route.isExit && route.approved) && "Exit node",
    machine.routes.some(route => !route.isExit && route.approved) &&
      "Subnet router"
  ].filter(badge => typeof badge === "string")
)

const has = (kind: Attention["kind"]) =>
  machine.attention.some(reason => reason.kind === kind)

const tasks = $derived<
  { name: MachineTask; label: string; isBreaking?: boolean }[]
>([
  ...(has("approval")
    ? [{ name: "authorize" as const, label: "Approve device" }]
    : []),
  ...(has("routes")
    ? [{ name: "routes" as const, label: "Approve waiting routes" }]
    : []),
  { name: "tag", label: "Add tags" },
  ...(has("expired")
    ? []
    : [{ name: "expire" as const, label: "Expire key", isBreaking: true }]),
  { name: "delete", label: "Delete", isBreaking: true }
])
</script>

<li
  class={[
    "entry tile transition-colors",
    selected ? "bg-accent/14" : (!selecting || editable) && "hover:bg-base-300/70"
  ]}
  style:--lead={selecting ? "2.75rem" : "1rem"}
  style:--columns={showSystem ? "8rem 9rem 6.5rem" : "8rem 9rem 5rem"}
  style:--columns-roomy="minmax(8.5rem, 0.7fr) minmax(11rem, 0.9fr) {showSystem
    ? "minmax(6.5rem, 0.5fr)"
    : ""} 5rem"
>
  <div class="entry-name">
    {#if selecting}
      <input
        {id}
        type="checkbox"
        class="checkbox checkbox-sm shrink-0 scroll-mb-32"
        bind:checked={selected}
        disabled={!editable}
        aria-label="Select {machine.name}"
        title={editable ? undefined : "Only its own tailnet can change it"}
      />
    {/if}
    <span
      class={[
        "size-2 shrink-0 rounded-full",
        machine.online ? "bg-success" : "bg-base-content/30"
      ]}
      role="img"
      aria-label={machine.online ? "Connected" : "Offline"}
    ></span>
    <!-- either covers the row, so anywhere that is not a control works -->
    {#if selecting}
      <label
        for={id}
        class={["name", !(machine.online && editable) && "text-soft"]}
        title={machine.name}
      >
        {machine.name}
      </label>
    {:else}
      <a {href} class={["name", !machine.online && "text-soft"]} title={machine.name}>
        {machine.name}
      </a>
    {/if}
    {#if machine.attention.length || badges.length}
      <!-- a long name leaves at least the icons their room -->
      <div
        class="entry-extras"
        style:min-width="{Math.max(machine.attention.length * 1.625 - 0.75, 0)}rem"
      >
        <AttentionList attention={machine.attention} compact />
        <div class="badges">
          {#each badges as badge (badge)}<Badge label={badge} />{/each}
        </div>
      </div>
    {/if}
  </div>

  <!-- a press on any of it ticks the row while selecting -->
  <div class={["entry-parts text-sm", selecting && "pointer-events-none"]}>
    <div class={["address relative z-1 flex min-w-0 shrink-0 justify-self-start", shade]}>
      {#if machine.addresses[0]}
        <Address address={machine.addresses[0]} />
      {/if}
    </div>

    <div
      class={[
        "relative z-1 flex max-w-full min-w-0 items-center gap-1 justify-self-start",
        shade
      ]}
    >
      {#if machine.owner}
        <PersonButton person={machine.owner} {kind} />
      {:else}
        <TagList tags={machine.tags} />
      {/if}
    </div>

    <!-- with little room, when it was last there matters more than its version -->
    {#if showSystem}
      <div
        class="entry-end flex min-w-0 items-center gap-1.5 text-faint"
        title={[osName(machine.os), machine.clientVersion].join(" ").trim()}
      >
        <span class={shade}><SystemIcon os={machine.os} label /></span>
        <span class={["truncate", !machine.online && "roomy"]}>
          {shortVersion(machine.clientVersion) || osName(machine.os)}
        </span>
        {#if !machine.online}
          <span class="tight">{@render seen()}</span>
        {/if}
      </div>
    {/if}
    <div class={["entry-end justify-self-end text-faint", showSystem && "roomy"]}>
      {#if !machine.online}{@render seen()}{/if}
    </div>
  </div>

  {#if canWrite}
    <div class="entry-menu relative z-1 w-8 pointer-coarse:w-11">
      {#if editable && !selecting}
        <RowMenu label="Actions for {machine.name}">
          {#each tasks as task (task.name)}
            <li>
              <button
                type="button"
                class={task.isBreaking ? "text-error" : ""}
                onclick={() => ontask(task.name, machine)}
              >
                {task.label}
              </button>
            </li>
          {/each}
        </RowMenu>
      {/if}
    </div>
  {/if}
</li>

{#snippet seen()}
  <RelativeTime timestamp={machine.lastSeen} fallback="Never seen" />
{/snippet}

<style>
.name {
  overflow: hidden;
  font-size: var(--text-sm);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;

  &::after {
    position: absolute;
    inset: 0;
    content: "";
  }
}

/*
 * A badge there is no room for goes to a second line, which is cut off. The empty
 * first item lets even the first badge do so.
 */
.badges {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  column-gap: 0.375rem;
  height: 1.25rem;
  overflow: hidden;

  &::before {
    height: 1.25rem;
    margin-right: -0.375rem;
    content: "";
  }
}

.roomy {
  display: none;
}

/* as wide as the longest address, so that what follows lines up */
@container entries (width >= 26rem) {
  .address {
    min-width: 8.5rem;
  }
}

@container entries (width >= 60rem) {
  .roomy {
    display: block;
  }

  .tight {
    display: none;
  }
}

@container cards (width > 0) {
  .roomy {
    display: block;
  }

  .tight {
    display: none;
  }
}
</style>
