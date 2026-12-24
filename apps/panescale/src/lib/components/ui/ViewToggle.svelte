<script lang="ts">
import LayoutGrid from "@lucide/svelte/icons/layout-grid"
import List from "@lucide/svelte/icons/list"
import { getViewChoice } from "#lib/view.svelte.ts"

const view = getViewChoice()

const VIEWS = [
  { key: "list", label: "List", icon: List },
  { key: "grid", label: "Grid", icon: LayoutGrid }
] as const
</script>

<div class="flex shrink-0 rounded-full bg-base-200 p-0.5" role="group" aria-label="View">
  {#each VIEWS as { key, label, icon: Icon } (key)}
    <button
      type="button"
      class={[
        "flex size-7 items-center justify-center rounded-full transition-colors pointer-coarse:size-10",
        view.current === key
          ? "bg-base-300 text-base-content"
          : "text-base-content/70 hover:text-base-content"
      ]}
      aria-pressed={view.current === key}
      aria-label={label}
      title={label}
      onclick={() => (view.current = key)}
    >
      <Icon class="size-4" />
    </button>
  {/each}
</div>
