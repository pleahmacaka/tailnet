<script lang="ts">
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Shortcut from "#lib/components/ui/Shortcut.svelte"
import { goesDown, pageGroups, pageHref } from "#lib/pages.ts"
import type { PlaneView } from "#lib/planes.ts"
import { navigating, page } from "$app/state"

let { planes }: { planes: PlaneView[] } = $props()

// the menu answers a click right away, while the page may still be loading
const next = $derived(
  navigating.to?.route?.id?.startsWith("/(app)/") ? navigating.to : null
)
const shown = $derived(next ?? page)
const down = $derived(goesDown(page.url.pathname, shown.url.pathname))

const current = $derived(
  planes.find(({ kind }) => kind === shown.params?.plane)
)
const section = $derived(shown.route.id?.split("/")[3] ?? "")

// the overview is where every other address of a control plane starts
const covers = (href: string, pathname: string) =>
  pathname === href ||
  (href.lastIndexOf("/") > 0 && pathname.startsWith(`${href}/`))

/** Switching to another control plane keeps the page, if it has that one. */
function sameSection(plane: PlaneView) {
  const pages = pageGroups(plane).flatMap(group => group.pages)

  return pageHref(
    plane.kind,
    pages.some(({ path }) => path === section) ? section : ""
  )
}
</script>

<!-- small screens have room for one of the two, and "always" keeps the icon -->
{#snippet link(href: string, label: string, Icon: typeof MonitorDot, always = false)}
  {const here = $derived(covers(href, shown.url.pathname))}
  <a
    {href}
    aria-current={covers(href, page.url.pathname) ? "page" : undefined}
    class={[
      "flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm whitespace-nowrap transition-colors max-md:min-h-11 max-md:justify-center max-md:px-1 max-md:text-[0.8125rem]",
      here
        ? "page-here font-medium"
        : "text-soft hover:bg-base-200/60 hover:text-base-content"
    ]}
  >
    <Icon
      class={[
        "size-4",
        here ? "text-accent" : "opacity-70",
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
  class="panel relative isolate grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-1 p-2 md:sticky md:top-13 md:flex md:h-[calc(100dvh-3.875rem)] md:w-58 md:flex-col md:gap-5 md:overflow-y-auto md:pt-3.5"
  aria-label="Main"
>
  {#if current}
    <span class={["marker plane-marker", down && "down"]} data-plane={current.kind}></span>
  {/if}
  <span class={["marker page-marker", down && "down"]}></span>

  {#if planes.length}
      <ul class="flex gap-1 md:flex-col" aria-label="Servers">
        {#each planes as plane (plane.kind)}
          {const open = $derived(plane === current)}
          <li data-plane={plane.kind} class="min-w-0 max-md:flex-1">
            <a
              href={sameSection(plane)}
              title={plane.target}
              class={[
                "flex items-center gap-2.5 rounded-field px-2.5 py-2 transition-colors max-md:min-h-11",
                open ? "plane-here" : "hover:bg-base-200/60"
              ]}
            >
              <PlaneMark kind={plane.kind} class="size-5 text-accent" />
              <span class={["min-w-0 flex-1 text-sm font-medium", !open && "text-soft"]}>
                {plane.label}
              </span>
              <HealthDot health={plane.health} />
            </a>
          </li>
        {/each}
      </ul>
  {/if}

  {#if current}
    <div class="flex flex-col gap-1 max-md:order-last max-md:col-span-2 md:gap-5">
      {#each pageGroups(current) as group (group.title)}
          <ul class="flex gap-0.5 md:flex-col" aria-label={group.title}>
            {#each group.pages as item (item.path)}
              <li class="max-md:flex-auto">
                {@render link(pageHref(current.kind, item.path), item.label, item.icon)}
              </li>
            {/each}
          </ul>
      {/each}
    </div>
  {/if}

  <div class="md:mt-auto">
    {@render link("/local", "This machine", MonitorDot, planes.length > 0)}
  </div>
</nav>

<style>
.plane-here {
  anchor-name: --plane-here;
}

.page-here {
  anchor-name: --page-here;
}

/* The fill of the chosen entry. It is one element, so it can slide to the next. */
.marker {
  position: absolute;
  inset: anchor(top) anchor(right) anchor(bottom) anchor(left);
  z-index: -1;
  border-radius: var(--radius-field);
  transition:
    top var(--top, 220ms) var(--glide),
    bottom var(--bottom, 340ms) var(--glide),
    left 280ms var(--glide),
    right 280ms var(--glide),
    background-color 280ms;
  --glide: cubic-bezier(0.3, 1.1, 0.4, 1);
}

/* the edge in front leaves first */
.down {
  --top: 340ms;
  --bottom: 220ms;
}

.plane-marker {
  position-anchor: --plane-here;
  background-color: color-mix(in oklab, var(--color-accent) 14%, transparent);
}

.page-marker {
  position-anchor: --page-here;
  background-color: var(--color-base-200);
}

@supports not (top: anchor(top)) {
  .marker {
    display: none;
  }

  .plane-here {
    background-color: color-mix(in oklab, var(--color-accent) 14%, transparent);
  }

  .page-here {
    background-color: var(--color-base-200);
  }
}
</style>
