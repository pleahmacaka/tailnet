<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import Badge from "#lib/components/ui/Badge.svelte"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import RowMenu from "#lib/components/ui/RowMenu.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
import PersonButton from "#lib/components/users/PersonButton.svelte"
import { osName, shortVersion } from "#lib/tailnet/format.ts"
import type { Attention, MachineView } from "#lib/tailnet/machines.ts"
import type { ListView } from "#lib/view.svelte.ts"
import Address from "./Address.svelte"
import AttentionList from "./AttentionList.svelte"
import type { MachineTask } from "./tasks.ts"

/** More of either would need a second line. */
const SHOWN_TAGS = 1
const SHOWN_BADGES = 2

let {
  machine,
  kind,
  view,
  href,
  canWrite,
  showSystem,
  selected = $bindable(false),
  ontask
}: {
  machine: MachineView
  kind: ControlPlaneKind
  view: ListView
  href: string
  canWrite: boolean
  /** Off when nothing on this control plane reports a system. */
  showSystem: boolean
  selected?: boolean
  ontask: (task: MachineTask, machine: MachineView) => void
} = $props()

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
    "machine tile relative grid items-center gap-x-4 gap-y-1 px-4 py-2 transition-colors hover:bg-base-300/70",
    view === "grid" ? "in-grid py-3" : "in-list",
    selected && "bg-accent/14",
    showSystem && "with-system"
  ]}
>
  <div class="pick relative z-1 flex">
    {#if canWrite}
      <input
        type="checkbox"
        class="checkbox checkbox-sm"
        bind:checked={selected}
        disabled={!editable}
        aria-label="Select {machine.name}"
        title={editable ? undefined : "Only its own tailnet can change it"}
      />
    {/if}
  </div>

  <div class="name min-w-0">
    <div class="flex min-w-0 items-center gap-x-2">
      <span
        class={[
          "size-2 shrink-0 rounded-full",
          machine.online ? "bg-success" : "bg-base-content/30"
        ]}
        role="img"
        aria-label={machine.online ? "Connected" : "Offline"}
      ></span>
      <!-- the link covers the row, so anywhere that is not a control opens it -->
      <a
        {href}
        class={[
          "min-w-0 truncate text-sm font-medium after:absolute after:inset-0",
          !machine.online && "text-soft"
        ]}
        title={machine.name}
      >
        {machine.name}
      </a>
      {#each badges.slice(0, SHOWN_BADGES) as badge (badge)}
        <Badge label={badge} />
      {/each}
      {#if badges.length > SHOWN_BADGES}
        <span
          class="relative z-1 shrink-0 text-xs text-faint"
          title={badges.slice(SHOWN_BADGES).join("\n")}
        >
          +{badges.length - SHOWN_BADGES}
        </span>
      {/if}
    </div>
    <AttentionList attention={machine.attention} compact />
  </div>

  <div
    class={["address relative z-1 min-w-0 justify-self-start", shade]}
  >
    {#if machine.addresses[0]}
      <Address address={machine.addresses[0]} />
    {/if}
  </div>

  <div
    class={[
      "identity relative z-1 flex max-w-full min-w-0 items-center gap-1.5 justify-self-start",
      shade
    ]}
  >
    {#if machine.owner}
      <PersonButton person={machine.owner} {kind} />
    {:else}
      {#each machine.tags.slice(0, SHOWN_TAGS) as tag (tag)}
        <Tag {tag} />
      {/each}
      {#if machine.tags.length > SHOWN_TAGS}
        <span class="shrink-0 text-xs text-faint" title={machine.tags.join("\n")}>
          +{machine.tags.length - SHOWN_TAGS}
        </span>
      {/if}
    {/if}
  </div>

  {#if showSystem}
    <div
      class="system flex min-w-0 items-center gap-1.5 text-sm text-faint"
      title={[osName(machine.os), machine.clientVersion].join(" ").trim()}
    >
      <span class={shade}><SystemIcon os={machine.os} label /></span>
      <span class="truncate">
        {shortVersion(machine.clientVersion) || osName(machine.os)}
      </span>
    </div>
  {/if}

  <div class={["seen min-h-5 text-sm", shade]}>
    {#if !machine.online}
      <RelativeTime timestamp={machine.lastSeen} fallback="Never seen" />
    {/if}
  </div>

  <div class="menu-cell relative z-1 justify-self-end">
    {#if editable}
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
</li>

<style>
/*
 * Narrow screens stack a row, wide ones line the same parts up in columns. In
 * a stack the name takes what is left, so the lines below it match across rows.
 */
.in-list {
  grid-template:
    "pick name name menu" 1fr
    ". address system system" auto
    ". identity seen seen" auto
    / auto minmax(0, 1fr) auto auto;
}

.in-grid {
  grid-template:
    "pick name name menu" 1fr
    "address address system system" auto
    "identity identity seen seen" auto
    / auto minmax(0, 1fr) auto auto;
}

.pick {
  grid-area: pick;
}

.name {
  grid-area: name;
}

.address {
  grid-area: address;
}

.identity {
  grid-area: identity;
}

.system {
  grid-area: system;
}

.seen {
  grid-area: seen;
}

.system {
  justify-self: end;
}

.seen {
  text-align: right;
}

.menu-cell {
  grid-area: menu;
  align-self: start;
  margin-block: -0.375rem;
}

.pick,
.name {
  align-self: start;
}

.in-grid .name {
  min-height: 2.5rem;
}

@media (width >= 80rem) {
  .in-list {
    grid-template:
      "pick name address identity seen menu" auto /
      auto minmax(0, 1fr) 8rem 11rem 7rem 2rem;
  }

  .in-list.with-system {
    grid-template:
      "pick name address identity system seen menu" auto /
      auto minmax(0, 1fr) 8rem 10rem 9.5rem 6.5rem 2rem;
  }

  .in-list .pick,
  .in-list .name,
  .in-list .menu-cell {
    align-self: center;
  }

  .in-list .system {
    justify-self: start;
  }

  .in-list .seen {
    text-align: left;
  }
}
</style>
