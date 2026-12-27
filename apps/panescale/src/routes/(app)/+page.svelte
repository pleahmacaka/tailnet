<script lang="ts">
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_LABELS } from "#lib/planes.ts"

const setups = [
  {
    kind: "headscale" as const,
    env: "HEADSCALE_URL=https://headscale.example.com\nHEADSCALE_API_KEY=hskey-api-...",
    hint: "headscale apikeys create"
  },
  {
    kind: "tailscale" as const,
    env: "TAILSCALE_API_KEY=tskey-api-...",
    hint: "Tailscale admin console, Settings, Keys"
  }
]
</script>

<svelte:head><title>PaneScale</title></svelte:head>

<div class="flex flex-col gap-2.5">
  <header class="panel px-5 py-4">
    <h1 class="text-xl font-semibold tracking-tight">Connect a control plane</h1>
    <p class="mt-1 text-sm text-soft">
      Set the variables for one or both, then restart PaneScale.
    </p>
  </header>

  <div class="grid gap-2.5 md:grid-cols-2">
    {#each setups as setup (setup.kind)}
      <section
        data-plane={setup.kind}
        class="flex flex-col gap-3 panel p-5"
      >
        <div class="flex items-center gap-3">
          <PlaneMark kind={setup.kind} class="size-7 text-accent" />
          <h2 class="text-sm font-semibold">{PLANE_LABELS[setup.kind]}</h2>
        </div>
        <pre class="tile overflow-x-auto p-3 text-xs leading-5">{setup.env}</pre>
        <p class="text-sm text-soft">{setup.hint}</p>
      </section>
    {/each}
  </div>

</div>
