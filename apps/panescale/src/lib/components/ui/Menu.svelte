<script lang="ts">
import type { Snippet } from "svelte"
import type { ClassValue } from "svelte/elements"

/** A button that opens a menu. The entries are the children, as list items. */
let {
  trigger,
  children,
  label,
  class: className
}: {
  /** What the button shows. */
  trigger: Snippet
  children: Snippet
  label: string
  class?: ClassValue
} = $props()

const id = $props.id()

let menu = $state<HTMLUListElement>()
</script>

<!-- a popover, so lists that clip their overflow cannot cut the menu off -->
<button
  type="button"
  class={className}
  style:anchor-name="--{id}"
  popovertarget={id}
  aria-label={label}
>
  {@render trigger()}
</button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<ul
  bind:this={menu}
  {id}
  popover
  class="dropdown dropdown-end menu my-1 w-52 rounded-box border border-base-300 bg-base-100 p-1.5 text-sm shadow-lg"
  style:position-anchor="--{id}"
  style:position-try-fallbacks="flip-block"
  onclick={() => menu?.hidePopover()}
>
  {@render children()}
</ul>
