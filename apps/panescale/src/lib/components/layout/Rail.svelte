<script lang="ts">
import Globe from "@lucide/svelte/icons/globe"
import KeyRound from "@lucide/svelte/icons/key-round"
import LogOut from "@lucide/svelte/icons/log-out"
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import PanelsTopLeft from "@lucide/svelte/icons/panels-top-left"
import Server from "@lucide/svelte/icons/server"
import Settings from "@lucide/svelte/icons/settings"
import Shield from "@lucide/svelte/icons/shield"
import Users from "@lucide/svelte/icons/users"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import type { PlaneView } from "#lib/planes.ts"
import { page } from "$app/state"

let {
  planes,
  user,
  canLogout
}: { planes: PlaneView[]; user: SessionUser; canLogout: boolean } = $props()

const links = [
  { path: "machines", label: "Machines", icon: Server },
  { path: "users", label: "Users", icon: Users },
  { path: "keys", label: "Keys", icon: KeyRound },
  { path: "access", label: "Access control", icon: Shield },
  { path: "dns", label: "DNS", icon: Globe },
  { path: "settings", label: "Settings", icon: Settings }
]

const isActive = (href: string) =>
  page.url.pathname === href || page.url.pathname.startsWith(`${href}/`)

// switching planes keeps the page, since both have the same ones
const section = $derived(page.route.id?.split("/")[3] ?? "machines")
</script>

{#snippet link(href: string, label: string, Icon: typeof Server)}
  <a
    {href}
    aria-current={isActive(href) ? "page" : undefined}
    class="flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm whitespace-nowrap transition-colors {isActive(
      href
    )
      ? 'bg-primary/12 font-medium text-base-content'
      : 'text-base-content/70 hover:bg-base-200 hover:text-base-content'}"
  >
    <Icon class="size-4 {isActive(href) ? 'text-primary' : 'opacity-70'}" />
    {label}
  </a>
{/snippet}

<aside
  class="flex shrink-0 flex-col border-base-300 bg-base-100 max-md:border-b md:sticky md:top-0 md:h-screen md:w-60 md:overflow-y-auto md:border-r"
>
  <a href="/" class="flex items-center gap-2.5 px-5 py-4 max-md:hidden">
    <PanelsTopLeft class="size-5 text-base-content/70" />
    <span class="text-[0.9375rem] font-semibold tracking-tight">PaneScale</span>
  </a>

  <nav class="flex flex-1 flex-col gap-1 p-3 md:pt-0" aria-label="Main">
    {#each planes as plane (plane.kind)}
      {const open = $derived(page.params.plane === plane.kind)}
      <div data-plane={plane.kind}>
        <a
          href="/{plane.kind}/{section}"
          class="flex items-center gap-2.5 rounded-box border px-2.5 py-2 transition-colors {open
            ? 'border-primary/40 bg-primary/8'
            : 'border-transparent hover:bg-base-200'}"
        >
          <PlaneMark kind={plane.kind} class="size-5 text-primary" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold">{plane.label}</span>
            <span class="block truncate text-xs text-base-content/60" title={plane.target}>
              {plane.target}
            </span>
          </span>
          <HealthDot health={plane.health} />
        </a>

        {#if open}
          <ul class="mt-1 mb-2 flex gap-0.5 max-md:overflow-x-auto md:flex-col">
            {#each links as item (item.path)}
              <li>{@render link(`/${plane.kind}/${item.path}`, item.label, item.icon)}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/each}

    <div class="md:mt-auto">
      {@render link("/local", "This machine", MonitorDot)}
    </div>
  </nav>

  {#if canLogout}
    <div class="flex items-center justify-between gap-2 border-t border-base-300 px-5 py-3 max-md:py-1">
      <div class="min-w-0 max-md:flex max-md:items-baseline max-md:gap-2">
        <p class="truncate text-sm font-medium" title={user.id}>{user.name}</p>
        <p class="text-xs whitespace-nowrap text-base-content/70">
          {user.role === "admin" ? "Full access" : "View only"}
        </p>
      </div>
      <form method="POST" action="/logout">
        <button class="btn btn-ghost btn-sm btn-square" aria-label="Sign out" title="Sign out">
          <LogOut class="size-4" />
        </button>
      </form>
    </div>
  {/if}
</aside>
