<script lang="ts">
import type { Snippet } from "svelte"
import Logo from "./Logo.svelte"

/** A page without the menu, such as the sign-in. */
let { children }: { children: Snippet } = $props()
</script>

<main
  class="flex min-h-dvh items-center justify-center bg-canvas p-4 text-base-content"
>
  <div class="flex w-full max-w-md flex-col gap-5">
    <div class="flex items-center gap-3">
      <Logo class="size-8 text-accent" />
      <p class="text-lg font-semibold tracking-tight">PaneScale</p>
    </div>

    {@render children()}
  </div>
</main>
