<script lang="ts">
import ChevronDown from "@lucide/svelte/icons/chevron-down"
import MonitorDot from "@lucide/svelte/icons/monitor-dot"
import Plus from "@lucide/svelte/icons/plus"
import type { ControlPlaneKind } from "@tailnet/core"
import HealthDot from "#lib/components/plane/HealthDot.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import Menu from "#lib/components/ui/Menu.svelte"
import { addHref, pageHref, sectionOf } from "#lib/pages.ts"
import { PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import { page } from "$app/state"

/** Where the page belongs, and the way to elsewhere. For screens without the rail. */
let {
  planes,
  addable,
  plane
}: {
  planes: PlaneView[]
  addable: ControlPlaneKind[]
  plane?: PlaneView
} = $props()

// daisyUI would write the current entry in white, for a dark fill
const CHOSEN = "font-medium text-base-content shadow-none"

const section = $derived(sectionOf(page.route.id))
</script>

<Menu
  label="Switch server, now {plane?.label ?? 'This machine'}"
  class={[
    "flex h-11 min-w-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold",
    plane ? "bg-accent/14" : "bg-base-100"
  ]}
>
  {#snippet trigger()}
    {#if plane}
      <PlaneMark kind={plane.kind} class="size-4.5 text-accent" />
    {:else}
      <MonitorDot class="size-4 shrink-0 opacity-70" />
    {/if}
    <span class="truncate">{plane?.label ?? "This machine"}</span>
    {#if plane}<HealthDot health={plane.health} />{/if}
    <ChevronDown class="size-4 shrink-0 text-soft" />
  {/snippet}

  {#each planes as other (other.kind)}
    <li data-plane={other.kind}>
      <a
        href={pageHref(other.kind, section)}
        aria-current={other === plane ? "true" : undefined}
        class={["min-h-11 content-center", other === plane && ["bg-accent/14", CHOSEN]]}
      >
        <PlaneMark kind={other.kind} class="size-4.5 text-accent" />
        {other.label}
        <HealthDot health={other.health} />
      </a>
    </li>
  {/each}
  {#each addable as kind (kind)}
    <li>
      <a href={addHref(kind, section)} class="min-h-11 content-center text-soft">
        <Plus class="size-4.5" />
        Add {PLANE_LABELS[kind]}
      </a>
    </li>
  {/each}
  <li>
    <a
      href="/local"
      aria-current={plane ? undefined : "page"}
      class={["min-h-11 content-center", !plane && ["bg-base-200", CHOSEN]]}
    >
      <MonitorDot class="size-4.5 opacity-70" />
      This machine
    </a>
  </li>
</Menu>
