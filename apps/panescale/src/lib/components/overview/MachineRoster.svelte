<script lang="ts">
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import SystemIcon from "#lib/components/ui/SystemIcon.svelte"
import type { RosterEntry } from "#lib/tailnet/overview.ts"

let { machines, base }: { machines: RosterEntry[]; base: string } = $props()
</script>

<ul class="@container flex flex-col gap-1">
  {#each machines as machine (machine.id)}
    <li>
      <a
        href="{base}/{machine.id}"
        class="tile grid min-h-10 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 px-3 text-sm transition-colors hover:bg-base-300/70 @md:grid-cols-[auto_calc(40%-1.125rem)_minmax(0,1fr)_auto_1rem] pointer-coarse:min-h-11"
      >
        <span
          class={[
            "size-2 rounded-full",
            machine.online ? "bg-success" : "bg-base-content/30"
          ]}
          role="img"
          aria-label={machine.online ? "Connected" : "Offline"}
        ></span>
        <span
          class={["truncate font-medium", !machine.online && "text-soft"]}
          title={machine.name}
        >
          {machine.name}
        </span>
        <span
          class={[
            "truncate",
            machine.online ? "text-soft" : "text-faint @max-md:hidden"
          ]}
        >
          {machine.address}
        </span>
        {#if !machine.online}
          <span class="text-xs text-faint">
            <RelativeTime timestamp={machine.lastSeen} fallback="Never seen" />
          </span>
        {/if}
        <span class="text-faint @md:col-start-5"><SystemIcon os={machine.os} label /></span>
      </a>
    </li>
  {/each}
</ul>
