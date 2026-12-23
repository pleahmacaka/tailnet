<script lang="ts">
import PanelsTopLeft from "@lucide/svelte/icons/panels-top-left"

let { children } = $props()
</script>

<main
  class="flex min-h-dvh items-center justify-center bg-base-200 p-4 text-base-content"
>
  <div class="flex w-full max-w-md flex-col gap-5">
    <div class="flex items-center gap-3">
      <PanelsTopLeft class="size-9 text-primary" />
      <div>
        <p class="text-lg leading-tight font-semibold tracking-tight">PaneScale</p>
        <p class="text-sm text-base-content/70">
          Dashboard for Headscale and Tailscale
        </p>
      </div>
    </div>

    {@render children()}
  </div>
</main>
