<script lang="ts">
import ArrowDown from "@lucide/svelte/icons/arrow-down"
import ArrowUp from "@lucide/svelte/icons/arrow-up"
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
  if (connection.kind === "offline") return `Seen ${connection.lastSeen}`
  if (connection.kind === "idle") return "No recent traffic"

  return connection.via
}
</script>

<ul class="-my-5 divide-y divide-base-300">
  {#each peers as peer (peer.id)}
    <li
      class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_7rem_4rem]"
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
            <a href={peer.href} class="link-hover truncate text-sm font-medium">{peer.name}</a>
          {:else}
            <span class="truncate text-sm font-medium">{peer.name}</span>
          {/if}
          {#each peer.tags as tag (tag)}<Tag {tag} />{/each}
          {#if peer.isExitNode}
            <span class="badge badge-primary badge-sm">Exit node in use</span>
          {/if}
        </p>
        <p class="mt-0.5 truncate text-xs text-base-content/70">
          {[peer.addresses[0], peer.owner, peer.os].filter(Boolean).join(", ")}
        </p>
      </div>

      <div class="min-w-0">
        <p class="text-sm">{LABELS[peer.connection.kind]}</p>
        <p class="truncate text-xs text-base-content/70">{detail(peer.connection)}</p>
      </div>

      <p class="flex gap-3 text-xs text-base-content/70 sm:flex-col sm:gap-0.5">
        <span class="flex items-center gap-1">
          <ArrowDown class="size-3" aria-label="Received" />{bytes(peer.rxBytes)}
        </span>
        <span class="flex items-center gap-1">
          <ArrowUp class="size-3" aria-label="Sent" />{bytes(peer.txBytes)}
        </span>
      </p>

      {#if canPing && peer.online && peer.addresses[0]}
        <div class="max-sm:col-start-2 max-sm:row-start-1">
          <PingButton name={peer.name} ip={peer.addresses[0]} />
        </div>
      {/if}
    </li>
  {/each}
</ul>
