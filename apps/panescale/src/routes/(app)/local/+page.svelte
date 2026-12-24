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
import Status from "#lib/components/ui/Status.svelte"
import Tag from "#lib/components/ui/Tag.svelte"
import { Submission } from "#lib/submit.svelte.ts"
import {
  LAN_SWITCH,
  PREF_SWITCHES,
  TAILSCALE_CONTROL_URL
} from "#lib/tailnet/prefs.ts"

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
  <PageHeader
    title="This machine"
    count="The Tailscale daemon next to PaneScale, asked directly"
  />

  {#if !data.reachable}
    <section class="flex items-start gap-3 panel p-5">
      <Unplug class="mt-0.5 size-5 shrink-0 text-base-content/70" />
      <div class="flex min-w-0 flex-col gap-3 text-sm">
        <h2 class="font-semibold">No Tailscale daemon here</h2>
        <p class="text-base-content/70">
          This page shows the machine PaneScale runs on, if that machine is on a
          tailnet itself. The rest of PaneScale works without it.
        </p>
        <p class="break-words">{data.reason}</p>
        <p class="text-base-content/70">To use this page:</p>
        <ul class="ml-4 flex list-disc flex-col gap-1 text-base-content/70">
          <li>
            Install Tailscale and start its service, usually with
            <code class="text-base-content">sudo systemctl start tailscaled</code>.
          </li>
          <li>
            If the socket is somewhere else, set
            <code class="break-all text-base-content">TAILSCALE_LOCALAPI_SOCKET</code> to its path.
          </li>
          <li>In a container, mount the host's socket at that path.</li>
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
            <p class="truncate text-sm text-base-content/70">{data.self.dnsName}</p>
          {/if}
          {#if data.self.tags.length}
            <p class="mt-2 flex flex-wrap gap-1">
              {#each data.self.tags as tag (tag)}<Tag {tag} />{/each}
            </p>
          {/if}
        </div>

        <dl class="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:flex sm:flex-wrap">
          <div>
            <dt class="text-xs text-base-content/70">State</dt>
            <dd class="flex items-center gap-2 font-medium">
              <span class={["size-2 rounded-full bg-current", state?.tone]}></span>
              {state?.label ?? data.backend.state}
            </dd>
          </div>
          {#if data.backend.tailnet}
            <div>
              <dt class="text-xs text-base-content/70">Tailnet</dt>
              <dd>{data.backend.tailnet}</dd>
            </div>
          {/if}
          {#if data.backend.magicDnsSuffix}
            <div>
              <dt class="text-xs text-base-content/70">MagicDNS suffix</dt>
              <dd>{data.backend.magicDnsSuffix}</dd>
            </div>
          {/if}
          {#if data.self.relay}
            <div>
              <dt class="text-xs text-base-content/70">Nearest relay</dt>
              <dd>{data.self.relay}</dd>
            </div>
          {/if}
          <div>
            <dt class="text-xs text-base-content/70">Tailscale</dt>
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
            <span class="text-base-content/70">{data.control.url}</span>
          </p>
          <p class="text-base-content/70">
            {#if data.control.membership === "member"}
              Managed by the {data.control.label} in this dashboard.
            {:else if data.control.membership === "stranger"}
              Not one of the machines on the {data.control.label} in this dashboard,
              {data.control.target}.
            {:else if data.control.membership === "unknown"}
              The {data.control.label} in this dashboard is not answering, so it is
              unclear whether this machine belongs to it.
            {:else}
              PaneScale has no key for {data.control.label}, so only this machine shows.
            {/if}
          </p>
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
          <p class="text-base-content/70">
            The daemon takes changes only from root and from one other account, its
            operator. PaneScale runs as {data.operator.account}.
            {#if data.operator.command}
              To allow it, run this on the machine:
            {:else}
              To allow it, give that id a name on the machine and pass the name to
              <code class="text-base-content">sudo tailscale set --operator</code>.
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
        <p class="text-sm">This machine is logged in but not connected.</p>
        <button class="btn btn-primary btn-sm" disabled={connecting.busy}>Connect</button>
      </form>
    {/if}

    {#if data.backend.state === "NeedsLogin" && editable}
      <section
        class="flex flex-wrap items-center justify-between gap-3 panel p-5"
      >
        {#if data.backend.authUrl}
          <p class="min-w-0 text-sm">
            Open the link and approve this machine. The page follows on its own.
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
            <p id="control-url-hint" class="text-sm text-base-content/70">
              The address this machine can reach, a Headscale server or
              {TAILSCALE_CONTROL_URL}
            </p>
            <div class="mt-2 flex flex-wrap gap-2">
              <input
                id="control-url"
                name="controlUrl"
                type="url"
                required
                class="input input-sm min-w-0 flex-1 basis-60"
                aria-describedby="control-url-hint"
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
      <Section title="Health" hint="Problems the daemon reports about itself.">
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
      <Section title="Preferences" hint="Each switch takes effect right away.">
        <div class="flex flex-col gap-1.5">
        {#each PREF_SWITCHES as entry (entry.field)}
          <PrefSwitch
            action="?/setSwitch"
            field={entry.field}
            label={entry.label}
            hint={entry.hint}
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
        <Section title="Exit node" hint="Send this machine's internet traffic through another one.">
          {#if exitNodes.length}
            {#if exitNode && !exitNode.online}
              <p class="flex gap-2 text-sm" role="status">
                <TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" />
                {exitNode.name} is offline, so this machine has no internet access.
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
                <option value="">None, connect directly</option>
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
              hint={LAN_SWITCH.hint}
              checked={data.switches.exitNodeAllowLanAccess}
              disabled={!editable}
            />
          {:else}
            <p class="text-sm text-base-content/70">
              No machine on this tailnet is an approved exit node.
            </p>
          {/if}
        </Section>

        <Section
          title="Shared from here"
          hint="Offers need approval on the control plane before anyone can use them."
        >
          {#if data.self.href && (data.offer.routes.some(({ granted }) => !granted) || (data.offer.exitNode && !data.offer.exitNodeGranted))}
            <p class="flex flex-wrap items-center justify-between gap-2 text-sm">
              Something here is waiting for approval.
              <a href={data.self.href} class="link link-accent">Review it in {data.control.label}</a>
            </p>
          {/if}

          <PrefSwitch
            action="?/offerExitNode"
            label="Exit node"
            hint={data.offer.exitNode
              ? data.offer.exitNodeGranted
                ? "Approved, others can send their traffic through here"
                : "Waiting for approval"
              : "Let others send their internet traffic through this machine"}
            checked={data.offer.exitNode}
            confirm={data.offer.exitNodeGranted
              ? {
                  title: "Stop being an exit node",
                  consequence: "Machines that send their internet traffic through this one lose their connection until they pick another exit node.",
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
                          consequence="Machines that reach {route} through this one lose that connection."
                          fields={{ route }}
                        />
                      {/if}
                    </span>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="text-sm text-base-content/70">This machine routes no subnets.</p>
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
      <Section
        title="Peers"
        hint="{data.peers.filter(peer => peer.online)
          .length} of {data.peers.length} online. Direct connections are fastest, relayed ones go through a DERP server."
      >
        <PeerList peers={data.peers} canPing={data.canWrite} />
      </Section>
    {/if}

    {#if data.profiles.length}
      <Section title="Profiles" hint="Logins saved on this machine. One is active at a time.">
        <ul class="flex flex-col gap-1.5">
          {#each data.profiles as profile (profile.id)}
            <li class="tile flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{profile.name || "Not logged in"}</p>
                <p class="truncate text-xs text-base-content/70">
                  {[profile.tailnet, profile.controlUrl].filter(Boolean).join(", ")}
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
                  consequence="This machine leaves {data.backend.tailnet || 'its current tailnet'} and joins the tailnet of {profile.name}. Connections over the current one drop."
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
        hint="If you reach this machine over the tailnet, each of these locks you out."
      >
        <div class="flex flex-wrap gap-3">
          {#if data.backend.state === "Running"}
            <ConfirmButton
              variant="button"
              action="?/disconnect"
              label="Disconnect"
              confirmLabel="Disconnect"
              consequence="{data.self.name} goes offline until someone connects it again here or with tailscale up. It stays logged in."
            />
          {/if}
          {#if data.backend.state !== "NeedsLogin"}
            <ConfirmButton
              variant="button"
              action="?/logout"
              label="Log out"
              confirmLabel="Log out"
              consequence="{data.self.name} leaves {data.backend.tailnet || 'the tailnet'} and its key stops working. Someone has to log in on it again before it can reach any peer."
            />
          {/if}
          <ConfirmButton
            variant="button"
            action="?/reset"
            label="Remove every profile"
            confirmLabel="Remove every profile"
            consequence="This machine is logged out everywhere: all {data.profiles.length} saved logins are deleted and every preference on this page returns to its default."
          />
        </div>
      </Section>
    {/if}
  {/if}
</div>
