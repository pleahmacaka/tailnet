<script lang="ts">
import { untrack } from "svelte"
import Palette from "#lib/components/layout/Palette.svelte"
import Rail from "#lib/components/layout/Rail.svelte"
import TopBar from "#lib/components/layout/TopBar.svelte"
import PersonDialog from "#lib/components/users/PersonDialog.svelte"
import { pageHref } from "#lib/pages.ts"
import { animatePages } from "#lib/pageTransition.ts"
import { personCard } from "#lib/personCard.svelte.ts"
import { isShortcut } from "#lib/shortcuts.ts"
import { setViewChoice, ViewChoice } from "#lib/view.svelte.ts"
import { afterNavigate, goto, refreshAll } from "$app/navigation"
import { page } from "$app/state"

let { data, children } = $props()

const REFRESH_EVERY = 15_000

setViewChoice(new ViewChoice(untrack(() => data.view)))

let searching = $state(false)
let main = $state<HTMLElement>()

animatePages(() => main)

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

afterNavigate(() => {
  searching = false
  personCard.close()
})

function onkeydown(event: KeyboardEvent) {
  const isSearch = isShortcut(event, "k")
  if (!isSearch && !isShortcut(event, ",")) return

  event.preventDefault()
  if (searching && isSearch) {
    searching = false

    return
  }
  // a dialog may hold half-finished input, so nothing leaves the page under it
  if (document.querySelector("dialog[open]")) return

  if (isSearch) {
    searching = true

    return
  }

  const kind = page.params.plane ?? data.planes[0]?.kind
  goto(kind ? pageHref(kind, "settings") : "/local")
}
</script>

<svelte:window {onkeydown} />

<div
  class="mx-auto min-h-dvh max-w-[100rem] bg-canvas px-2.5 pb-2.5 text-base-content"
  data-plane={page.params.plane ?? "local"}
>
  <TopBar
    planes={data.planes}
    addable={data.addable}
    {plane}
    user={data.user}
    canLogout={data.canLogout}
    onsearch={() => (searching = true)}
  />

  <div class="flex items-start gap-2.5 max-md:flex-col max-md:items-stretch">
    <Rail planes={data.planes} addable={data.addable} />

    <main bind:this={main} class="flex min-w-0 flex-1 flex-col gap-2.5 [view-transition-name:page]">
      {@render children()}
    </main>
  </div>

  {#if searching}
    <Palette planes={data.planes} onclose={() => (searching = false)} />
  {/if}

  {#if personCard.shown}
    {const { kind, person } = $derived(personCard.shown)}
    <PersonDialog {kind} {person} canWrite={data.canWrite} onclose={personCard.close} />
  {/if}
</div>
