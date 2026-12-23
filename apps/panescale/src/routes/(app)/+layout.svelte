<script lang="ts">
import Rail from "#lib/components/layout/Rail.svelte"
import { refreshAll } from "$app/navigation"
import { page } from "$app/state"

let { data, children } = $props()

const REFRESH_EVERY = 15_000

// open dialogs hold half-finished input, so leave the page alone under them
$effect(() => {
  const timer = setInterval(() => {
    if (document.hidden || document.querySelector("dialog[open]")) return

    refreshAll()
  }, REFRESH_EVERY)

  return () => clearInterval(timer)
})
</script>

<div
  class="flex min-h-screen bg-base-200 text-base-content max-md:flex-col"
  data-plane={page.params.plane ?? "local"}
>
  <Rail planes={data.planes} user={data.user} canLogout={data.canLogout} />

  <main class="min-w-0 flex-1">
    {@render children()}
  </main>
</div>
