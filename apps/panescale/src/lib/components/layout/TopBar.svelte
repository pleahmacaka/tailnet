<script lang="ts">
import LogOut from "@lucide/svelte/icons/log-out"
import PanelsTopLeft from "@lucide/svelte/icons/panels-top-left"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_SUMMARIES, type PlaneView } from "#lib/planes.ts"

let {
  plane,
  user,
  canLogout
}: {
  /** The control plane the page is about, if it is about one. */
  plane?: PlaneView
  user: SessionUser
  canLogout: boolean
} = $props()
</script>

<header class="sticky top-0 z-20 flex h-13 items-center gap-3 bg-canvas px-2">
  <a href="/" class="flex items-center gap-2.5" aria-label="PaneScale">
    <PanelsTopLeft class="size-5 text-base-content/70" />
    <span class="text-[0.9375rem] font-semibold tracking-tight max-sm:hidden">PaneScale</span>
  </a>

  <span class="flex-1"></span>

  {#if plane}
    <p
      class="flex min-w-0 items-center gap-2 rounded-full bg-accent/14 px-3 py-1.5 text-xs"
      title={plane.target}
    >
      <PlaneMark kind={plane.kind} class="size-4 text-accent" />
      <span class="font-semibold">{plane.label}</span>
      <span class="truncate text-base-content/70 max-lg:hidden">
        {PLANE_SUMMARIES[plane.kind]}
      </span>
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
