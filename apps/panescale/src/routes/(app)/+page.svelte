<script lang="ts">
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_LABELS, PLANE_SUMMARIES } from "#lib/planes.ts"

const setups = [
  {
    kind: "headscale" as const,
    env: "HEADSCALE_URL=https://headscale.example.com\nHEADSCALE_API_KEY=hskey-api-...",
    hint: "Create the key on the server with headscale apikeys create."
  },
  {
    kind: "tailscale" as const,
    env: "TAILSCALE_API_KEY=tskey-api-...",
    hint: "Create the key in the Tailscale admin console under Settings, Keys. It expires. An OAuth client does not: set TAILSCALE_OAUTH_CLIENT_ID and TAILSCALE_OAUTH_CLIENT_SECRET instead to use one."
  }
]
</script>

<svelte:head><title>PaneScale</title></svelte:head>

<div class="flex flex-col gap-2.5">
  <header class="panel px-5 py-4">
    <h1 class="text-xl font-semibold tracking-tight">Connect a control plane</h1>
    <p class="mt-1 text-sm text-base-content/70">
      Set the variables for one or both, then restart PaneScale. With both set,
      each gets its own section.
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
          <div>
            <h2 class="text-sm font-semibold">{PLANE_LABELS[setup.kind]}</h2>
            <p class="text-xs text-base-content/70">{PLANE_SUMMARIES[setup.kind]}</p>
          </div>
        </div>
        <pre class="tile overflow-x-auto p-3 text-xs leading-5">{setup.env}</pre>
        <p class="text-sm text-base-content/70">{setup.hint}</p>
      </section>
    {/each}
  </div>

  <p class="panel px-5 py-4 text-sm text-base-content/70">
    <a class="link link-accent" href="/local">This machine</a> needs neither. It
    talks to the Tailscale daemon next to PaneScale.
  </p>
</div>
