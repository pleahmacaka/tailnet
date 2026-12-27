<script lang="ts">
import ArrowDown from "@lucide/svelte/icons/arrow-down"
import ArrowUp from "@lucide/svelte/icons/arrow-up"
import Meta from "#lib/components/ui/Meta.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
import type { Connection, PeerView } from "#lib/tailnet/devices.ts"
import { bytes } from "#lib/tailnet/format.ts"
import PingButton from "./PingButton.svelte"

let {
  peers,
  canPing
}: { peers: (PeerView & { href: string | null })[]; canPing: boolean } =
  $props()

const LABELS: Record<Connection["kind"], string> = {
  direct: "Direct",
  relayed: "Relayed",
  idle: "Idle",
  offline: "Offline"
}

const detail = (connection: Connection) => {
  if (connection.kind === "offline") {
    return connection.lastSeen === "never" ? "" : connection.lastSeen
  }
  if (connection.kind === "idle") return ""

  return connection.via
}
</script>

<ul class="@container flex flex-col gap-1.5">
  {#each peers as peer (peer.id)}
    <li
      class="tile grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 @lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_6rem_auto]"
    >
      <div class="min-w-0">
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            class={[
              "size-2 shrink-0 rounded-full",
              peer.online ? "bg-success" : "bg-base-content/30"
            ]}
          ></span>
          {#if peer.href}
            <a
              href={peer.href}
              class={["link-hover truncate text-sm font-medium", !peer.online && "text-soft"]}
            >
              {peer.name}
            </a>
          {:else}
            <span class={["truncate text-sm font-medium", !peer.online && "text-soft"]}>
              {peer.name}
            </span>
          {/if}
          <span class="text-faint"><SystemIcon os={peer.os} label /></span>
          {#each peer.tags as tag (tag)}<Tag {tag} />{/each}
          {#if peer.isExitNode}
            <span class="badge badge-accent badge-sm">Exit node in use</span>
          {/if}
        </p>
        <p class="mt-0.5 truncate text-xs text-soft">
          <Meta items={[peer.addresses[0], peer.owner]} />
        </p>
      </div>

      <div class="min-w-0">
        <p class={["text-sm", peer.online ? "text-soft" : "text-faint"]}>{LABELS[peer.connection.kind]}</p>
        <p class="truncate text-xs text-faint">{detail(peer.connection)}</p>
      </div>

      <p class="flex justify-end gap-3 text-xs text-faint @lg:flex-col @lg:gap-0.5">
        <span class="flex items-center gap-1">
          <ArrowDown class="size-3" aria-label="Received" />{bytes(peer.rxBytes)}
        </span>
        <span class="flex items-center gap-1">
          <ArrowUp class="size-3" aria-label="Sent" />{bytes(peer.txBytes)}
        </span>
      </p>

      <!-- there without a button as well, so the columns stay where they are -->
      {#if canPing}
        <div class="flex min-w-14 justify-end @max-lg:col-start-2 @max-lg:row-start-1">
          {#if peer.online && peer.addresses[0]}
            <PingButton name={peer.name} ip={peer.addresses[0]} />
          {/if}
        </div>
      {/if}
    </li>
  {/each}
</ul>
