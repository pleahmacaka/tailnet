<script lang="ts">
import { readTab, type Tabs, tabHref } from "#lib/tabs.ts"
import { navigating, page } from "$app/state"

/** Links between the tabs of a page. */
let { tabs, label }: { tabs: Tabs; label: string } = $props()

const current = $derived(readTab(tabs, page.url.searchParams))

// like the menu, the tabs answer a click while the next one may still be loading
const next = $derived(
  navigating.to?.url.pathname === page.url.pathname ? navigating.to.url : null
)
const shown = $derived(next ? readTab(tabs, next.searchParams) : current)
</script>

<nav class="tabs relative isolate flex gap-1" aria-label={label}>
  <span class="marker"></span>
  {#each tabs as { key, label } (key)}
    <a
      href={tabHref(tabs, key)}
      data-sveltekit-noscroll
      aria-current={key === current ? "page" : undefined}
      class={[
        "flex h-8 items-center rounded-field px-3 text-sm transition-colors pointer-coarse:h-11",
        key === shown
          ? "here font-medium"
          : "text-soft hover:bg-base-200/60 hover:text-base-content"
      ]}
    >
      {label}
    </a>
  {/each}
</nav>

<style>
.tabs {
  anchor-scope: --tab-here;
}

.here {
  anchor-name: --tab-here;
}

/* One element for whichever tab is open, so it can slide to the next. */
.marker {
  position: absolute;
  position-anchor: --tab-here;
  inset: anchor(top) anchor(right) anchor(bottom) anchor(left);
  z-index: -1;
  border-radius: var(--radius-field);
  background-color: var(--color-base-200);
  transition:
    left 260ms cubic-bezier(0.3, 1.1, 0.4, 1),
    right 260ms cubic-bezier(0.3, 1.1, 0.4, 1);
}

@supports not (top: anchor(top)) {
  .marker {
    display: none;
  }

  .here {
    background-color: var(--color-base-200);
  }
}
</style>
