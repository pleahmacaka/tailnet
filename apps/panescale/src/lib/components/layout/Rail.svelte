<script lang="ts">
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Shortcut from "#lib/components/ui/Shortcut.svelte"
import { pageGroups, pageHref } from "#lib/pages.ts"
import type { PlaneView } from "#lib/planes.ts"
import { page } from "$app/state"

let { planes }: { planes: PlaneView[] } = $props()

// the overview is where every other address of a control plane starts
const isActive = (href: string) =>
  page.url.pathname === href ||
  (href !== `/${page.params.plane}` && page.url.pathname.startsWith(`${href}/`))

const current = $derived(planes.find(({ kind }) => kind === page.params.plane))
const section = $derived(page.route.id?.split("/")[3] ?? "")

/** Switching to another control plane keeps the page, if it has that one. */
function sameSection(plane: PlaneView) {
  const pages = pageGroups(plane).flatMap(group => group.pages)

  return pageHref(
    plane.kind,
    pages.some(({ path }) => path === section) ? section : ""
  )
}
</script>

{#snippet heading(title: string)}
  <h2 class="px-2.5 pb-1.5 text-xs font-medium text-faint max-md:hidden">{title}</h2>
{/snippet}

<!-- small screens have room for one of the two, and "always" keeps the icon -->
{#snippet link(href: string, label: string, Icon: typeof MonitorDot, always = false)}
  <a
    {href}
    aria-current={isActive(href) ? "page" : undefined}
    class={[
      "flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm whitespace-nowrap transition-colors max-md:min-h-11 max-md:justify-center max-md:px-1 max-md:text-[0.8125rem]",
      isActive(href)
        ? "bg-base-200 font-medium"
        : "text-soft hover:bg-base-200/60 hover:text-base-content"
    ]}
  >
    <Icon
      class={[
        "size-4",
        isActive(href) ? "text-accent" : "opacity-70",
        !always && "max-md:hidden"
      ]}
    />
    <span class={["flex-1 max-md:flex-none", always && "max-md:sr-only"]}>{label}</span>
    {#if label === "Settings"}
      <Shortcut key="," class="max-md:hidden" />
    {/if}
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
              href={sameSection(plane)}
              class={[
                "flex items-center gap-2.5 rounded-field px-2.5 py-2 transition-colors max-md:min-h-11",
                open ? "bg-accent/14" : "hover:bg-base-200/60"
              ]}
            >
              <PlaneMark kind={plane.kind} class="size-5 text-accent" />
              <span class="min-w-0 flex-1">
                <span class={["block text-sm font-medium", !open && "text-soft"]}>{plane.label}</span>
                <span
                  class={["block truncate text-xs max-md:hidden", open ? "text-soft" : "text-faint"]}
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

  {#if current}
    <div class="flex flex-col gap-1 max-md:order-last max-md:col-span-2 md:gap-5">
      {#each pageGroups(current) as group (group.title)}
        <div>
          {@render heading(group.title)}
          <ul class="flex gap-0.5 md:flex-col">
            {#each group.pages as item (item.path)}
              <li class="max-md:flex-auto">
                {@render link(pageHref(current.kind, item.path), item.label, item.icon)}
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
