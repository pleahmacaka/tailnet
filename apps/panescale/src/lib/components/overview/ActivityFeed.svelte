<script lang="ts">
import KeyRound from "@lucide/svelte/icons/key-round"
import LogIn from "@lucide/svelte/icons/log-in"
import Power from "@lucide/svelte/icons/power"
import Shield from "@lucide/svelte/icons/shield"
import UserPlus from "@lucide/svelte/icons/user-plus"
import RelativeTime from "#lib/components/ui/RelativeTime.svelte"
import type { Activity } from "#lib/tailnet/overview.ts"

let { activity }: { activity: Activity[] } = $props()

/** As many as fit below the other lists when there is only one column. */
const SHOWN_BELOW = 8

const ICONS: Record<Activity["kind"], typeof LogIn> = {
  joined: LogIn,
  offline: Power,
  person: UserPlus,
  key: KeyRound,
  policy: Shield
}
</script>

<ol class="-mx-2 flex flex-col">
  {#each activity as item, index (item.id)}
    {const Icon = $derived(ICONS[item.kind])}
    <li class={["relative", index >= SHOWN_BELOW && "@max-4xl/page:hidden"]}>
      {#if index > 0}
        <!-- ties it to the one above, from icon to icon -->
        <span
          class="absolute bottom-[calc(50%+0.75rem)] left-5 h-[calc(100%-1.5rem)] w-px bg-base-300"
          aria-hidden="true"
        ></span>
      {/if}
      <a
        href={item.href}
        class="group flex min-h-10 items-center gap-3 rounded-field px-2 text-sm transition-colors hover:bg-base-200 pointer-coarse:min-h-11"
      >
        <span
          class="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-base-200 text-soft transition-colors group-hover:bg-base-300"
        >
          <Icon class="size-3.5" />
        </span>
        <!-- a long name gives way first, so what happened to it stays readable -->
        <span class="flex min-w-0 flex-1 gap-1" title="{item.subject} {item.event}">
          <span class="min-w-0 truncate font-medium">{item.subject}</span>
          <span class="max-w-3/4 shrink-0 truncate text-soft">{item.event}</span>
        </span>
        <span class="shrink-0 text-xs text-faint">
          <RelativeTime timestamp={item.at} />
        </span>
      </a>
    </li>
  {/each}
</ol>
