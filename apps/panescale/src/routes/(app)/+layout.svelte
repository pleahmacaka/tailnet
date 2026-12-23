<script lang="ts">
import Rail from "#lib/components/layout/Rail.svelte"
import TopBar from "#lib/components/layout/TopBar.svelte"
import { refreshAll } from "$app/navigation"
import { page } from "$app/state"

let { data, children } = $props()

const REFRESH_EVERY = 15_000

const plane = $derived(
  data.planes.find(({ kind }) => kind === page.params.plane)
)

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
  class="mx-auto min-h-dvh max-w-[100rem] bg-canvas px-2.5 pb-2.5 text-base-content"
  data-plane={page.params.plane ?? "local"}
>
  <TopBar {plane} user={data.user} canLogout={data.canLogout} />

  <div class="flex items-start gap-2.5 max-md:flex-col max-md:items-stretch">
    <Rail planes={data.planes} />

    <main class="flex min-w-0 flex-1 flex-col gap-2.5">
      {@render children()}
    </main>
  </div>
</div>
