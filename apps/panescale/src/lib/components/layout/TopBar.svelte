<script lang="ts">
import LogOut from "@lucide/svelte/icons/log-out"
import PanelsTopLeft from "@lucide/svelte/icons/panels-top-left"
import Search from "@lucide/svelte/icons/search"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Shortcut from "#lib/components/ui/Shortcut.svelte"
import type { PlaneView } from "#lib/planes.ts"

let {
  plane,
  user,
  canLogout,
  onsearch
}: {
  /** The control plane the page is about, if it is about one. */
  plane?: PlaneView
  user: SessionUser
  canLogout: boolean
  onsearch: () => void
} = $props()
</script>

<header class="sticky top-0 z-20 flex h-13 items-center gap-3 bg-canvas px-2 max-sm:gap-2">
  <a href="/" class="flex items-center gap-2.5" aria-label="PaneScale">
    <PanelsTopLeft class="size-5 text-base-content/70" />
    <span class="text-[0.9375rem] font-semibold tracking-tight max-sm:hidden">PaneScale</span>
  </a>

  <div class="flex min-w-0 flex-1 justify-center max-sm:min-w-11 max-sm:justify-start">
    <button
      type="button"
      class="flex h-9 w-full max-w-96 items-center gap-2.5 rounded-full bg-base-100 px-3.5 text-left text-sm text-base-content/70 transition-colors hover:text-base-content max-sm:size-11 max-sm:shrink-0 max-sm:justify-center max-sm:px-0"
      aria-label="Search"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K"
      onclick={onsearch}
    >
      <Search class="size-4 shrink-0" />
      <span class="min-w-0 flex-1 truncate max-sm:hidden">
        Jump to a page, machine or person
      </span>
      <Shortcut key="k" class="max-sm:hidden" />
    </button>
  </div>

  {#if plane}
    <p
      class="flex min-w-0 items-center gap-2 rounded-full bg-accent/14 px-3 py-1.5 text-xs"
      title={plane.target}
    >
      <PlaneMark kind={plane.kind} class="size-4 text-accent" />
      <span class="font-semibold">{plane.label}</span>
      {#if plane.health.version}
        <span class="text-base-content/70 max-sm:hidden">{plane.health.version}</span>
      {/if}
      <HealthDot health={plane.health} />
    </p>
  {/if}

  {#if canLogout}
    <p class="flex min-w-0 items-baseline gap-2 pl-1 text-sm">
      <span class="truncate font-medium max-sm:hidden" title={user.id}>{user.name}</span>
      <span class="text-xs whitespace-nowrap text-base-content/70">
        {user.role === "admin" ? "Full access" : "View only"}
      </span>
    </p>
    <form method="POST" action="/logout" class="-ml-1">
      <button class="btn btn-ghost btn-sm btn-square" aria-label="Sign out" title="Sign out">
        <LogOut class="size-4" />
      </button>
    </form>
  {/if}
</header>
