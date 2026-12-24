<script lang="ts">
import type { Snippet } from "svelte"

/** Cards two by two, once there is room for that. */
let { children }: { children: Snippet } = $props()
</script>

<div class="@container">
  <div class="grid grid-cols-1 gap-2.5 @3xl:grid-cols-2 *:only:col-span-full">
    {@render children()}
  </div>
</div>
