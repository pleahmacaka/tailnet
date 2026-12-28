<script lang="ts">
import Eye from "@lucide/svelte/icons/eye"
import LogOut from "@lucide/svelte/icons/log-out"
import Search from "@lucide/svelte/icons/search"
import type { ControlPlaneKind } from "@tailnet/core"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Badge from "#lib/components/ui/Badge.svelte"
import Logo from "#lib/components/ui/Logo.svelte"
import Shortcut from "#lib/components/ui/Shortcut.svelte"
import type { PlaneView } from "#lib/planes.ts"
import PlaneSwitch from "./PlaneSwitch.svelte"

let {
  planes,
  addable,
  plane,
  user,
  canLogout,
  onsearch
}: {
  planes: PlaneView[]
  addable: ControlPlaneKind[]
  /** The control plane the page is about, if it is about one. */
  plane?: PlaneView
  user: SessionUser
  canLogout: boolean
  onsearch: () => void
} = $props()
</script>

<header class="sticky top-0 z-20 flex h-13 items-center gap-3 bg-canvas px-2 [view-transition-name:bar] max-sm:gap-2">
  <a href="/" class="flex items-center gap-2.5" aria-label="PaneScale">
    <Logo />
    <span class="text-[0.9375rem] font-semibold tracking-tight max-sm:hidden">PaneScale</span>
  </a>

  <div class="flex min-w-0 flex-1 justify-center max-sm:min-w-11 max-sm:justify-start">
    <button
      type="button"
      class="flex h-9 w-full max-w-96 items-center gap-2.5 rounded-full bg-base-100 px-3.5 text-left text-sm text-faint transition-colors hover:text-base-content max-sm:size-11 max-sm:shrink-0 max-sm:justify-center max-sm:px-0"
      aria-label="Search"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K"
      onclick={onsearch}
    >
      <Search class="size-4 shrink-0" />
      <span class="min-w-0 flex-1 truncate max-sm:hidden">
        Search
      </span>
      <Shortcut key="k" class="max-sm:hidden" />
    </button>
  </div>

  {#if planes.length}
    <div class="flex min-w-0 md:hidden"><PlaneSwitch {planes} {addable} {plane} /></div>
  {/if}
  {#if plane}
    <p
      class="flex min-w-0 items-center gap-2 rounded-full bg-accent/14 px-3 py-1.5 text-xs max-md:hidden"
      title={[plane.target, plane.health.version].filter(Boolean).join("\n")}
    >
      <PlaneMark kind={plane.kind} class="size-4 text-accent" />
      <span class="font-semibold">{plane.label}</span>
      <HealthDot health={plane.health} />
    </p>
  {/if}

  {#if user.role === "viewer"}
    <span class="flex min-w-0 max-sm:hidden"><Badge label="View only" /></span>
    <Eye class="size-4 shrink-0 text-soft sm:hidden" role="img" aria-label="View only" />
  {/if}
  {#if canLogout}
    {const who = $derived(user.via === "oidc" ? `Sign out ${user.id}` : "Sign out")}
    <form method="POST" action="/logout">
      <button class="btn btn-ghost btn-sm btn-square" aria-label="Sign out" title={who}>
        <LogOut class="size-4" />
      </button>
    </form>
  {/if}
</header>
