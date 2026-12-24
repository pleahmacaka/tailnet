<script lang="ts">
import CircleArrowUp from "@lucide/svelte/icons/circle-arrow-up"
import Lock from "@lucide/svelte/icons/lock"
import TriangleAlert from "@lucide/svelte/icons/triangle-alert"
import Unplug from "@lucide/svelte/icons/unplug"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import Section from "#lib/components/layout/Section.svelte"
import PeerList from "#lib/components/local/PeerList.svelte"
import PrefSwitch from "#lib/components/local/PrefSwitch.svelte"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import ConfirmButton from "#lib/components/ui/ConfirmButton.svelte"
import CopyField from "#lib/components/ui/CopyField.svelte"
import Meta from "#lib/components/ui/Meta.svelte"
import Status from "#lib/components/ui/Status.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import { LAN_SWITCH, PREF_SWITCHES } from "#lib/tailnet/prefs.ts"

let { data } = $props()

const STATES: Record<string, { label: string; tone: string }> = {
  Running: { label: "Connected", tone: "text-success" },
  Starting: { label: "Connecting", tone: "text-info" },
  NoState: { label: "Starting up", tone: "text-info" },
  Stopped: { label: "Disconnected", tone: "text-warning" },
  NeedsLogin: { label: "Logged out", tone: "text-warning" },
  NeedsMachineAuth: { label: "Waiting for approval", tone: "text-warning" }
}

const connecting = new Submission()
const loggingIn = new Submission({ keepValues: true })
const choosing = new Submission({ onsuccess: () => (choice = null) })
const adding = new Submission()

/** What was picked but not saved yet, so a refresh does not undo it. */
let choice = $state<string | null>(null)
</script>

<svelte:head><title>This machine | PaneScale</title></svelte:head>

<div class="flex flex-col gap-2.5">
  <PageHeader title="This machine" />

  {#if !data.reachable}
    <section class="flex items-start gap-3 panel p-5">
      <Unplug class="mt-0.5 size-5 shrink-0 text-soft" />
      <div class="flex min-w-0 flex-col gap-3 text-sm">
        <h2 class="font-semibold">No Tailscale daemon here</h2>
        <p class="break-words">{data.reason}</p>
        <p class="text-soft">Only this page needs one. To use it:</p>
        <ul class="ml-4 flex list-disc flex-col gap-1 text-soft">
          <li>
            Start it with
            <code class="text-base-content">sudo systemctl start tailscaled</code>
          </li>
          <li>
            Set <code class="break-all text-base-content">TAILSCALE_LOCALAPI_SOCKET</code>
            if its socket is elsewhere
          </li>
          <li>In a container, mount the host's socket</li>
        </ul>
      </div>
    </section>
  {:else}
    {const state = $derived(STATES[data.backend.state])}
    {const editable = $derived(data.canWrite && data.canChange)}
    {const exitNodes = $derived(data.peers.filter(peer => peer.offersExitNode || peer.id === data.exitNodeId))}
    {const exitNode = $derived(exitNodes.find(peer => peer.id === data.exitNodeId))}

    <section class="panel">
      <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 p-5">
        <div class="min-w-0">
          <h2 class="truncate text-base font-semibold">{data.self.name || "Not on a tailnet"}</h2>
          {#if data.self.dnsName}
            <p class="truncate text-sm text-faint">{data.self.dnsName}</p>
          {/if}
          {#if data.self.tags.length}
            <p class="mt-2 flex flex-wrap gap-1">
              {#each data.self.tags as tag (tag)}<Tag {tag} />{/each}
            </p>
          {/if}
        </div>

        <dl class="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:flex sm:flex-wrap">
          <div>
            <dt class="text-xs text-faint">State</dt>
            <dd class="flex items-center gap-2 font-medium">
              <span class={["size-2 rounded-full bg-current", state?.tone]}></span>
              {state?.label ?? data.backend.state}
            </dd>
          </div>
          {#if data.backend.tailnet}
            <div>
              <dt class="text-xs text-faint">Tailnet</dt>
              <dd>{data.backend.tailnet}</dd>
            </div>
          {/if}
          {#if data.self.relay}
            <div>
              <dt class="text-xs text-faint">Relay</dt>
              <dd>{data.self.relay}</dd>
            </div>
          {/if}
          <div>
            <dt class="text-xs text-faint">Tailscale</dt>
            <dd>{data.backend.version}</dd>
          </div>
        </dl>
      </div>

      {#if data.self.addresses.length}
        <div class="grid gap-2 px-5 pb-5 sm:grid-cols-2">
          {#each data.self.addresses as address (address)}<CopyField value={address} />{/each}
        </div>
      {/if}

      {#if data.backend.state !== "NeedsLogin"}
      <div
        data-plane={data.control.kind}
        class="flex flex-wrap items-center tile gap-x-3 gap-y-2 mx-2 mb-2 px-4 py-3 text-sm"
      >
        <PlaneMark kind={data.control.kind} class="size-5 text-accent" />
        <div class="min-w-0 flex-1 basis-60">
          <p class="break-words">
            <span class="font-medium">{data.control.label}</span>
            <span class="text-faint">{data.control.url}</span>
          </p>
          {#if data.control.membership !== "member"}
            <p class="text-soft">
              {#if data.control.membership === "stranger"}
                Not on {data.control.target}
              {:else if data.control.membership === "unknown"}
                {data.control.label} is not answering
              {:else}
                PaneScale has no key for it
              {/if}
            </p>
          {/if}
        </div>
        {#if data.self.href}
          <a href={data.self.href} class="btn btn-sm">Open in {data.control.label}</a>
        {/if}
      </div>
      {/if}
    </section>

    {#if data.canWrite && !data.canChange}
      <section class="flex items-start gap-3 panel p-5">
        <Lock class="mt-0.5 size-5 shrink-0 text-warning" />
        <div class="flex min-w-0 flex-1 flex-col gap-2 text-sm">
          <h2 class="font-semibold">Read only</h2>
          <p class="text-soft">
            {#if data.operator.command}
              To let {data.operator.account} make changes, run this:
            {:else}
              To allow changes, give {data.operator.account} a name on the machine and
              pass it to <code class="text-base-content">sudo tailscale set --operator</code>.
            {/if}
          </p>
          {#if data.operator.command}<CopyField value={data.operator.command} />{/if}
        </div>
      </section>
    {/if}

    {#if data.backend.state === "Stopped" && editable}
      <form
        method="POST"
        action="?/connect"
        class="flex flex-wrap items-center justify-between gap-3 panel p-5"
        {@attach connecting.attach}
      >
        <p class="text-sm">Not connected</p>
        <button class="btn btn-primary btn-sm" disabled={connecting.busy}>Connect</button>
      </form>
    {/if}

    {#if data.backend.state === "NeedsLogin" && editable}
      <section
        class="flex flex-wrap items-center justify-between gap-3 panel p-5"
      >
        {#if data.backend.authUrl}
          <p class="min-w-0 text-sm">
            Open the link and approve this machine.
          </p>
          <a
            href={data.backend.authUrl}
            target="_blank"
            rel="noreferrer"
            class="btn btn-primary btn-sm">Open the login link</a
          >
        {:else}
          <form method="POST" action="?/login" class="w-full" {@attach loggingIn.attach}>
            <label for="control-url" class="text-sm font-medium">Control server</label>
            <div class="mt-2 flex flex-wrap gap-2">
              <input
                id="control-url"
                name="controlUrl"
                type="url"
                required
                class="input input-sm min-w-0 flex-1 basis-60"
                value={data.loginUrl}
              />
              <button class="btn btn-primary btn-sm" disabled={loggingIn.busy}>
                {loggingIn.busy ? "Asking the server" : "Get a login link"}
              </button>
            </div>
            {#if loggingIn.reason}
              <p class="mt-2 text-sm text-error" role="alert">{loggingIn.reason}</p>
            {/if}
          </form>
        {/if}
      </section>
    {/if}

    {#if data.backend.health.length || data.backend.update}
      <Section title="Health">
        <ul class="flex flex-col gap-2 text-sm">
          {#each data.backend.health as warning (warning)}
            <li class="flex gap-2">
              <TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" />
              <span class="min-w-0 break-words">{warning}</span>
            </li>
          {/each}
          {#if data.backend.update}
            <li class="flex gap-2">
              <CircleArrowUp class="mt-0.5 size-4 shrink-0 text-info" />
              <span>Tailscale {data.backend.update} is out.</span>
            </li>
          {/if}
        </ul>
      </Section>
    {/if}

    <div class="grid items-start gap-2.5 lg:grid-cols-2">
      <Section title="Preferences">
        <div class="flex flex-col gap-1.5">
        {#each PREF_SWITCHES as entry (entry.field)}
          <PrefSwitch
            action="?/setSwitch"
            field={entry.field}
            label={entry.label}
            checked={data.switches[entry.field]}
            confirm={entry.breaks && !data.switches[entry.field]
              ? {
                  title: entry.label,
                  consequence: entry.breaks,
                  confirmLabel: "Block connections"
                }
              : null}
            disabled={!editable}
          />
        {/each}
        </div>
      </Section>

      <div class="flex flex-col gap-2.5">
        <Section title="Exit node">
          {#if exitNodes.length}
            {#if exitNode && !exitNode.online}
              <p class="flex gap-2 text-sm" role="status">
                <TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" />
                {exitNode.name} is offline, so there is no internet here.
              </p>
            {/if}
            <form
              method="POST"
              action="?/setExitNode"
              class="flex flex-wrap gap-2"
              {@attach choosing.attach}
            >
              <select
                name="exitNodeId"
                class="select select-sm min-w-0 flex-1 basis-48"
                aria-label="Exit node"
                disabled={!editable}
                bind:value={() => choice ?? data.exitNodeId, picked => (choice = picked)}
              >
                <option value="">None</option>
                {#each exitNodes as peer (peer.id)}
                  <option value={peer.id}>{peer.name}{peer.online ? "" : " (offline)"}</option>
                {/each}
              </select>
              <button
                class="btn btn-primary btn-sm"
                disabled={!editable ||
                  choosing.busy ||
                  (choice ?? data.exitNodeId) === data.exitNodeId}
              >
                Save
              </button>
            </form>
            <PrefSwitch
              action="?/setSwitch"
              field={LAN_SWITCH.field}
              label={LAN_SWITCH.label}
              checked={data.switches.exitNodeAllowLanAccess}
              disabled={!editable}
            />
          {:else}
            <p class="text-sm text-faint">None available</p>
          {/if}
        </Section>

        <Section title="Shared from here">
          {#if data.self.href && (data.offer.routes.some(({ granted }) => !granted) || (data.offer.exitNode && !data.offer.exitNodeGranted))}
            <p class="flex flex-wrap items-center justify-between gap-2 text-sm">
              Needs approval
              <a href={data.self.href} class="link link-accent">Review</a>
            </p>
          {/if}

          <PrefSwitch
            action="?/offerExitNode"
            label="Exit node"
            hint={data.offer.exitNode
              ? data.offer.exitNodeGranted
                ? "Approved"
                : "Waiting for approval"
              : ""}
            checked={data.offer.exitNode}
            confirm={data.offer.exitNodeGranted
              ? {
                  title: "Stop being an exit node",
                  consequence: "Machines using it lose internet access until they pick another.",
                  confirmLabel: "Stop offering it"
                }
              : null}
            disabled={!editable}
          />

          <div class="flex flex-col gap-2">
            <h3 class="text-sm font-medium">Subnets</h3>
            {#if data.offer.routes.length}
              <ul class="flex flex-col gap-1.5">
                {#each data.offer.routes as { route, granted } (route)}
                  <li class="tile flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 text-sm">
                    <span class="break-all">{route}</span>
                    <span class="flex shrink-0 items-center gap-3">
                      <Status tone={granted ? "success" : "warning"}>
                        {granted ? "Approved" : "Waiting for approval"}
                      </Status>
                      {#if editable}
                        <ConfirmButton
                          variant="button"
                          action="?/removeRoute"
                          label="Stop"
                          confirmLabel="Stop advertising"
                          consequence="{route} can no longer be reached through this machine."
                          fields={{ route }}
                        />
                      {/if}
                    </span>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="text-sm text-faint">None</p>
            {/if}
            {#if editable}
              <form
                method="POST"
                action="?/addRoute"
                class="flex flex-wrap gap-2"
                {@attach adding.attach}
              >
                <input
                  name="route"
                  required
                  class="input input-sm min-w-0 flex-1 basis-40"
                  placeholder="192.168.1.0/24"
                  aria-label="Subnet to advertise"
                  autocomplete="off"
                />
                <button class="btn btn-sm" disabled={adding.busy}>Add subnet</button>
              </form>
              {#if adding.reason}
                <p class="text-sm text-error" role="alert">{adding.reason}</p>
              {/if}
            {/if}
          </div>
        </Section>
      </div>
    </div>

    {#if data.peers.length}
      <Section title="Peers">
        <PeerList peers={data.peers} canPing={data.canWrite} />
      </Section>
    {/if}

    {#if data.profiles.length}
      <Section title="Profiles">
        <ul class="flex flex-col gap-1.5">
          {#each data.profiles as profile (profile.id)}
            <li class="tile flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{profile.name || "Not logged in"}</p>
                <p class="truncate text-xs text-soft">
                  <Meta items={[profile.tailnet, profile.controlUrl]} />
                </p>
              </div>
              {#if profile.current}
                <Status tone="success">Active</Status>
              {:else if editable}
                <ConfirmButton
                  variant="button"
                  action="?/switchProfile"
                  label="Switch"
                  confirmLabel="Switch profile"
                  consequence="Connections over {data.backend.tailnet || 'the current tailnet'} drop."
                  fields={{ id: profile.id, name: profile.name }}
                />
              {/if}
            </li>
          {/each}
        </ul>
      </Section>
    {/if}

    {#if editable}
      <Section
        tone="breaking"
        title="Danger zone"
        hint="Locks you out if you came in over the tailnet"
      >
        <div class="flex flex-wrap gap-3">
          {#if data.backend.state === "Running"}
            <ConfirmButton
              variant="button"
              action="?/disconnect"
              label="Disconnect"
              confirmLabel="Disconnect"
              consequence="{data.self.name} is offline until someone connects it again."
            />
          {/if}
          {#if data.backend.state !== "NeedsLogin"}
            <ConfirmButton
              variant="button"
              action="?/logout"
              label="Log out"
              confirmLabel="Log out"
              consequence="{data.self.name} leaves {data.backend.tailnet || 'the tailnet'} until someone logs in on it again."
            />
          {/if}
          <ConfirmButton
            variant="button"
            action="?/reset"
            label="Remove all profiles"
            confirmLabel="Remove all profiles"
            consequence="All {data.profiles.length} logins are deleted and every preference goes back to its default."
          />
        </div>
      </Section>
    {/if}
  {/if}
</div>
