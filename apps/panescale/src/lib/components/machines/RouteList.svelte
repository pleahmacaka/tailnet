<script lang="ts">
import Status from "#lib/components/ui/Status.svelte"
import Switch from "#lib/components/ui/Switch.svelte"
import type { MachineView } from "#lib/tailnet/machines.ts"
import type { RouteState, RouteView } from "#lib/tailnet/routes.ts"

let {
  machine,
  base,
  editable
}: {
  machine: MachineView
  /** Where the machines of this control plane live, for links. */
  base: string
  editable: boolean
} = $props()

const TONES = {
  serving: "success",
  approved: "success",
  waiting: "warning",
  standby: "off",
  withdrawn: "off"
} as const satisfies Record<RouteState, string>

function describe(route: RouteView): string {
  switch (route.state) {
    case "serving":
      return "Serving"
    case "approved":
      return "Approved"
    case "waiting":
      return "Waiting"
    case "withdrawn":
      return "Approved, not advertised"
    case "standby":
      if (!machine.online) return "Approved, offline"

      return "Standby"
  }
}

/** Turning off what carries traffic cuts someone off, the rest does not. */
function askBefore({ approved, isExit, key }: RouteView) {
  if (!approved) return null

  return isExit
    ? {
        title: `Stop ${machine.name} as an exit node`,
        consequence:
          "Machines using it lose internet access until they pick another.",
        confirmLabel: "Stop using it"
      }
    : {
        title: `Withdraw ${key}`,
        consequence: `${key} can no longer be reached through ${machine.name}.`,
        confirmLabel: "Withdraw route"
      }
}
</script>

{#if machine.routes.length}
  <ul class="flex flex-col gap-1.5">
    {#each machine.routes as route (route.key)}
      <li class="tile flex items-center justify-between gap-4 px-4 py-3">
        <div class="min-w-0">
          <p class="text-sm font-medium break-all">
            {route.isExit ? "Exit node" : route.key}
          </p>
          <Status tone={TONES[route.state]}>
            <span class="flex flex-wrap gap-x-3">
              {describe(route)}
              {#if route.servedBy}
                <span>
                  by
                  <a class="link" href="{base}/{route.servedBy.id}">{route.servedBy.name}</a>
                </span>
              {/if}
            </span>
          </Status>
        </div>
        {#if editable}
          <Switch
            on={route.approved}
            label={route.isExit ? "Approve as exit node" : `Approve ${route.key}`}
            action="?/setRoutes"
            fields={{ route: route.prefixes, approve: String(!route.approved) }}
            confirm={askBefore(route)}
          />
        {/if}
      </li>
    {/each}
  </ul>
{:else}
  <p class="text-sm text-faint">None advertised</p>
{/if}
