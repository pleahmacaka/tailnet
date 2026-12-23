<script lang="ts">
import Ellipsis from "@lucide/svelte/icons/ellipsis"
import type { Snippet } from "svelte"

let {
  children,
  label = "More actions"
}: { children: Snippet; label?: string } = $props()

const id = $props.id()

let menu = $state<HTMLUListElement>()
</script>

<!-- a popover, so lists that clip their overflow cannot cut the menu off -->
<button
  type="button"
  class="btn btn-ghost btn-sm btn-square"
  style:anchor-name="--{id}"
  popovertarget={id}
  aria-label={label}
>
  <Ellipsis class="size-4" />
</button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<ul
  bind:this={menu}
  {id}
  popover
  class="dropdown dropdown-end menu w-52 rounded-box border border-base-300 bg-base-100 p-1.5 text-sm shadow-lg"
  style:position-anchor="--{id}"
  style:position-try-fallbacks="flip-block"
  onclick={() => menu?.hidePopover()}
>
  {@render children()}
</ul>
