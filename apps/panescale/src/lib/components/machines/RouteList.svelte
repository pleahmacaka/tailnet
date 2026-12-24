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
      return route.isExit ? "Available as an exit node" : "Serving traffic"
    case "approved":
      return "Approved"
    case "waiting":
      return "Waiting for approval"
    case "withdrawn":
      return "Approved, but the machine no longer advertises it"
    case "standby":
      if (!machine.online) return "Approved, not serving while offline"

      return "On standby"
  }
}

/** Turning off what carries traffic cuts someone off, the rest does not. */
function askBefore({ approved, isExit, key }: RouteView) {
  if (!approved) return null

  return isExit
    ? {
        title: `Stop ${machine.name} as an exit node`,
        consequence: `Machines that send their internet traffic through ${machine.name} lose their connection until they pick another exit node.`,
        confirmLabel: "Stop using it"
      }
    : {
        title: `Withdraw ${key}`,
        consequence: `Machines that reach ${key} through ${machine.name} lose that connection.`,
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
          {#if route.isExit}
            <p class="text-sm text-faint">
              Lets others send all their internet traffic through it ({route.prefixes.join(
                " and "
              )})
            </p>
          {/if}
          <Status tone={TONES[route.state]}>
            <span class="flex flex-wrap gap-x-3">
              {describe(route)}
              {#if route.servedBy}
                <span>
                  Served by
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
  <p class="text-sm text-soft">
    It advertises none. That is set on the machine, for example with
    <code class="text-base-content">tailscale set --advertise-routes=192.168.1.0/24</code>
    or <code class="text-base-content">--advertise-exit-node</code>.
  </p>
{/if}
