<script lang="ts">
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_LABELS } from "#lib/planes.ts"

let { data } = $props()

const SETUPS = [
  {
    kind: "headscale",
    place: "HEADSCALE_URL=https://headscale.example.com",
    key: "HEADSCALE_API_KEY=hskey-api-...",
    hint: "headscale apikeys create"
  },
  {
    kind: "tailscale",
    place: "TAILSCALE_TAILNET=T1234CNTRL",
    key: "TAILSCALE_API_KEY=tskey-api-...",
    hint: "Admin console, the Tailnet ID under General and a token under Keys"
  }
] as const

// people without a key of their own go through the one of the server
const needsKey = $derived(data.user.via !== "local")
</script>

<svelte:head><title>PaneScale</title></svelte:head>

<div class="flex flex-col gap-2.5">
  <header class="panel px-5 py-4">
    <h1 class="text-xl font-semibold tracking-tight">Connect a control plane</h1>
    <p class="mt-1 text-sm text-soft">
      {#if needsKey}
        Set the variables for one or both, then restart PaneScale.
      {:else}
        Set one or both, restart PaneScale and sign in with the API key.
      {/if}
    </p>
  </header>

  <div class="grid gap-2.5 md:grid-cols-2">
    {#each SETUPS as { kind, place, key, hint } (kind)}
      <section
        data-plane={kind}
        class="flex flex-col gap-3 panel p-5"
      >
        <div class="flex items-center gap-3">
          <PlaneMark {kind} class="size-7 text-accent" />
          <h2 class="text-sm font-semibold">{PLANE_LABELS[kind]}</h2>
        </div>
        <pre class="tile overflow-x-auto p-3 text-xs leading-5">{needsKey ? `${place}\n${key}` : place}</pre>
        <p class="text-sm text-soft">{hint}</p>
      </section>
    {/each}
  </div>

</div>
