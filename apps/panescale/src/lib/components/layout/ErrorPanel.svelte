<script lang="ts">
import Unplug from "@lucide/svelte/icons/unplug"
import { page } from "$app/state"

const HINTS: Record<NonNullable<App.Error["kind"]>, string> = {
  unauthorized: "The key may have expired or been revoked.",
  unreachable: "Check the address and that the server is up.",
  missing: "It may have been removed.",
  invalid: "The server refused the request.",
  server: "The server answered with an error.",
  internal: "The server log has the details."
}

// asking again does not bring back what is gone, but the list it was in is there
const isGone = $derived(page.error?.kind === "missing")
const parent = $derived(page.url.pathname.replace(/\/[^/]*$/, "") || "/")
</script>

<svelte:head><title>{page.error?.status} | PaneScale</title></svelte:head>

  <section class="flex items-start gap-3 panel p-6">
    <Unplug class="mt-0.5 size-5 shrink-0 text-warning" />
    <div class="flex min-w-0 flex-col gap-2">
      <h1 class="text-base font-semibold break-words">{page.error?.message}</h1>
      {#if page.error?.kind}
        <p class="text-sm text-soft">{HINTS[page.error.kind]}</p>
      {/if}
      <a class="btn btn-sm mt-2 self-start" href={isGone ? parent : page.url.pathname}>
        {isGone ? "Back" : "Try again"}
      </a>
    </div>
  </section>
