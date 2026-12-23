<script lang="ts">
import Unplug from "@lucide/svelte/icons/unplug"
import { page } from "$app/state"

const HINTS: Record<NonNullable<App.Error["kind"]>, string> = {
  unauthorized: "The key was refused. It may have expired or been revoked.",
  unreachable: "Nothing answered. Check the address and that the server is up.",
  missing: "It may have been removed since this page was opened.",
  invalid: "The server refused the request.",
  server: "The server answered with an error.",
  internal: "This is a bug in PaneScale. The server log has the details."
}
</script>

<svelte:head><title>{page.error?.status} | PaneScale</title></svelte:head>

  <section class="flex items-start gap-3 rounded-box border border-warning/50 bg-base-100 p-6">
    <Unplug class="mt-0.5 size-5 shrink-0 text-warning" />
    <div class="flex min-w-0 flex-col gap-2">
      <h1 class="text-base font-semibold break-words">{page.error?.message}</h1>
      {#if page.error?.kind}
        <p class="text-sm text-base-content/70">{HINTS[page.error.kind]}</p>
      {/if}
      <a class="btn btn-sm mt-2 self-start" href={page.url.pathname}>Try again</a>
    </div>
  </section>
