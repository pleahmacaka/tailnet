<script lang="ts">
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import Plus from "@lucide/svelte/icons/plus"
import type { ControlPlaneKind } from "@tailnet/core"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Shortcut from "#lib/components/ui/Shortcut.svelte"
import {
  addHref,
  goesDown,
  PAGE_GROUPS,
  pageHref,
  sectionOf
} from "#lib/pages.ts"
import { PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import { navigating, page } from "$app/state"

let {
  planes,
  addable
}: {
  planes: PlaneView[]
  /** Servers that open once their key is given too. */
  addable: ControlPlaneKind[]
} = $props()

// the menu answers a click right away, while the page may still be loading
const next = $derived(
  navigating.to?.route?.id?.startsWith("/(app)/") ? navigating.to : null
)
const shown = $derived(next ?? page)
const down = $derived(goesDown(page.url.pathname, shown.url.pathname))

const current = $derived(
  planes.find(({ kind }) => kind === shown.params?.plane)
)
// switching to another control plane keeps the page
const section = $derived(sectionOf(shown.route.id))

let pages = $state<HTMLElement>()
let hasScrolled = false

// on a small screen the open page may be out of sight, sideways
$effect(() => {
  void shown.url.pathname
  const here = pages?.querySelector<HTMLElement>(".page-here")
  if (!(pages && here)) return

  const left = here.offsetLeft - (pages.clientWidth - here.offsetWidth) / 2
  pages.scrollTo({ left, behavior: hasScrolled ? "smooth" : "instant" })
  hasScrolled = true
})

// the overview is where every other address of a control plane starts
const covers = (href: string, pathname: string) =>
  pathname === href ||
  (href.lastIndexOf("/") > 0 && pathname.startsWith(`${href}/`))
</script>

{#snippet link(href: string, label: string, Icon: typeof MonitorDot)}
  {const here = $derived(covers(href, shown.url.pathname))}
  <a
    {href}
    aria-current={covers(href, page.url.pathname) ? "page" : undefined}
    class={[
      "flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm whitespace-nowrap transition-colors max-md:min-h-11 max-md:px-3",
      here
        ? "page-here font-medium"
        : "text-soft hover:bg-base-200/60 hover:text-base-content"
    ]}
  >
    <Icon
      class={[
        "size-4 max-md:hidden",
        here ? "text-accent" : "opacity-70"
      ]}
    />
    <span class="flex-1">{label}</span>
    {#if label === "Settings"}
      <Shortcut key="," class="max-md:hidden" />
    {/if}
  </a>
{/snippet}

<!--
  Small screens have the pages alone, on one line that scrolls sideways. The top bar
  switches between servers there.
-->
<nav
  class={[
    "panel relative isolate flex shrink-0 p-1 md:sticky md:top-13 md:h-[calc(100dvh-3.875rem)] md:w-58 md:flex-col md:gap-5 md:overflow-y-auto md:p-2 md:pt-3.5",
    !current && "max-md:hidden"
  ]}
  aria-label="Main"
>
  {#if current}
    <span class={["marker plane-marker max-md:hidden", down && "down"]} data-plane={current.kind}></span>
  {/if}

  {#if planes.length}
      <ul class="flex flex-col gap-1 max-md:hidden" aria-label="Servers">
        {#each planes as plane (plane.kind)}
          {const open = $derived(plane === current)}
          <li data-plane={plane.kind} class="min-w-0">
            <a
              href={pageHref(plane.kind, section)}
              title={plane.target}
              class={[
                "flex items-center gap-2.5 rounded-field px-2.5 py-2 transition-colors",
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
        {#each addable as kind (kind)}
          <li class="min-w-0">
            <a
              href={addHref(kind, section)}
              class="flex items-center gap-2.5 rounded-field px-2.5 py-2 text-sm text-soft transition-colors hover:bg-base-200/60 hover:text-base-content"
            >
              <Plus class="size-5 p-0.5 opacity-70" />
              Add {PLANE_LABELS[kind]}
            </a>
          </li>
        {/each}
      </ul>
  {/if}

  <!-- the marker slides on to This machine, so on wide screens it is the rail's -->
  <div
    bind:this={pages}
    class="pages flex gap-0.5 max-md:relative max-md:overflow-x-auto max-md:rounded-field md:flex-col md:gap-5"
  >
    <span class={["marker page-marker", down && "down"]}></span>
    {#if current}
      {#each PAGE_GROUPS as group (group.title)}
          <ul class="flex gap-0.5 md:flex-col" aria-label={group.title}>
            {#each group.pages as item (item.path)}
              <li>
                {@render link(pageHref(current.kind, item.path), item.label, item.icon)}
              </li>
            {/each}
          </ul>
      {/each}
    {/if}
  </div>

  <div class="mt-auto max-md:hidden">
    {@render link("/local", "This machine", MonitorDot)}
  </div>
</nav>

<style>
/* What goes on beyond an edge fades out there. */
@media (width < 48rem) {
  .pages {
    scrollbar-width: none;
  }

  @supports (animation-timeline: scroll()) {
    .pages {
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 var(--before),
        #000 calc(100% - var(--after)),
        transparent
      );
      animation: edges linear both;
      animation-timeline: scroll(self inline);
    }
  }
}

@property --before {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

@property --after {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

@keyframes edges {
  0% {
    --before: 0px;
    --after: 2.5rem;
  }

  15%,
  85% {
    --before: 2.5rem;
    --after: 2.5rem;
  }

  100% {
    --before: 2.5rem;
    --after: 0px;
  }
}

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
