<script lang="ts">
import Ellipsis from "@lucide/svelte/icons/ellipsis"
import type { Snippet } from "svelte"
import Menu from "./Menu.svelte"

let {
  children,
  label = "More actions"
}: { children: Snippet; label?: string } = $props()
</script>

<Menu {label} {children} class="btn btn-ghost btn-sm btn-square">
  {#snippet trigger()}
    <Ellipsis class="size-4" />
  {/snippet}
</Menu>
