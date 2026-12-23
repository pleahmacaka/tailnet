<script lang="ts">
import Globe from "@lucide/svelte/icons/globe"
import KeyRound from "@lucide/svelte/icons/key-round"
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import Server from "@lucide/svelte/icons/server"
import Settings from "@lucide/svelte/icons/settings"
import Shield from "@lucide/svelte/icons/shield"
import Users from "@lucide/svelte/icons/users"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import type { PlaneView } from "#lib/planes.ts"
import { page } from "$app/state"

let { planes }: { planes: PlaneView[] } = $props()

const GROUPS = [
  {
    title: "Network",
    links: [
      { path: "machines", label: "Machines", icon: Server },
      { path: "users", label: "Users", icon: Users },
      { path: "keys", label: "Keys", icon: KeyRound }
    ]
  },
  {
    title: "Configuration",
    links: [
      { path: "access", label: "Access control", icon: Shield },
      { path: "dns", label: "DNS", icon: Globe },
      { path: "settings", label: "Settings", icon: Settings }
    ]
  }
]

const isActive = (href: string) =>
  page.url.pathname === href || page.url.pathname.startsWith(`${href}/`)

// switching planes keeps the page, since both have the same ones
const section = $derived(page.route.id?.split("/")[3] ?? "machines")
</script>

{#snippet heading(title: string)}
  <h2 class="px-2.5 pb-1.5 text-xs font-semibold max-md:hidden">{title}</h2>
{/snippet}

<!-- small screens have room for one of the two, and "always" keeps the icon -->
{#snippet link(href: string, label: string, Icon: typeof Server, always = false)}
  <a
    {href}
    aria-current={isActive(href) ? "page" : undefined}
    class={[
      "flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm whitespace-nowrap transition-colors max-md:min-h-11 max-md:justify-center max-md:text-[0.8125rem]",
      isActive(href)
        ? "bg-base-200 font-medium"
        : "text-base-content/70 hover:bg-base-200/60 hover:text-base-content"
    ]}
  >
    <Icon
      class={[
        "size-4",
        isActive(href) ? "text-accent" : "opacity-70",
        !always && "max-md:hidden"
      ]}
    />
    <span class={[always && "max-md:sr-only"]}>{label}</span>
  </a>
{/snippet}

<nav
  class="panel grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-1 p-2 md:sticky md:top-13 md:flex md:h-[calc(100dvh-3.875rem)] md:w-58 md:flex-col md:gap-5 md:overflow-y-auto md:pt-3.5"
  aria-label="Main"
>
  {#if planes.length}
    <div>
      {@render heading("Servers")}
      <ul class="flex gap-1 md:flex-col">
        {#each planes as plane (plane.kind)}
          {const open = $derived(page.params.plane === plane.kind)}
          <li data-plane={plane.kind} class="min-w-0 max-md:flex-1">
            <a
              href="/{plane.kind}/{section}"
              class={[
                "flex items-center gap-2.5 rounded-field px-2.5 py-2 transition-colors max-md:min-h-11",
                open ? "bg-accent/14" : "hover:bg-base-200/60"
              ]}
            >
              <PlaneMark kind={plane.kind} class="size-5 text-accent" />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-medium">{plane.label}</span>
                <span
                  class="block truncate text-xs text-base-content/70 max-md:hidden"
                  title={plane.target}
                >
                  {plane.target}
                </span>
              </span>
              <HealthDot health={plane.health} />
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if page.params.plane}
    <div class="flex flex-col gap-1 max-md:order-last max-md:col-span-2 md:gap-5">
      {#each GROUPS as group (group.title)}
        <div>
          {@render heading(group.title)}
          <ul class="grid gap-0.5 max-md:grid-cols-3">
            {#each group.links as item (item.path)}
              <li>
                {@render link(`/${page.params.plane}/${item.path}`, item.label, item.icon)}
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    </div>
  {/if}

  <div class="md:mt-auto">
    {@render link("/local", "This machine", MonitorDot, planes.length > 0)}
  </div>
</nav>
