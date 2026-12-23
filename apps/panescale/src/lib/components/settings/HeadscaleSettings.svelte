<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import type { ConfigFacts } from "#lib/server/headscale-config/facts.ts"
import type { RestartState } from "#lib/server/headscale-config/index.ts"
import type {
  LogSettings,
  MachineSettings,
  RelaySettings,
  SignInSettings
} from "#lib/server/headscale-config/sections.ts"
import ConfigForm from "./ConfigForm.svelte"
import { Draft } from "./draft.svelte.ts"
import Facts from "./Facts.svelte"
import ListField from "./ListField.svelte"
import RestartNotice from "./RestartNotice.svelte"
import TextField from "./TextField.svelte"
import ToggleField from "./ToggleField.svelte"

interface Config {
  path: string
  locked: string | null
  restart: RestartState
  facts: ConfigFacts
  ignored: { key: string; use: string }[]
  machines: MachineSettings
  signin: SignInSettings
  relays: RelaySettings
  logs: LogSettings
}

let { config, canWrite }: { config: Config; canWrite: boolean } = $props()

// Headscale's own names, from quiet to loud, without the two that hide errors
const LEVELS = ["error", "warn", "info", "debug", "trace"]

const machines = new Draft(() => config.machines)
const signin = new Draft(() => config.signin)
const relays = new Draft(() => config.relays)
const logs = new Draft(() => config.logs)

const locked = $derived(
  canWrite
    ? config.locked
    : "Your account can look at these settings but not change them."
)
const disabled = $derived(locked !== null)
const levels = $derived(
  LEVELS.includes(config.logs.level) ? LEVELS : [config.logs.level, ...LEVELS]
)
</script>

<RestartNotice restart={config.restart} path={config.path} {canWrite} />

<p class="text-sm text-base-content/70">
  Read from <code class="break-all">{config.path}</code>.
  {locked ?? "Settings without a field have to be changed in that file."}
  Environment variables on the server that start with <code>HEADSCALE_</code> win
  over the file, and PaneScale cannot see them.
</p>

<Section title="Addresses" hint="How the server is reached.">
  <Facts facts={config.facts.addresses} />
</Section>

<Section
  title="Machines"
  hint="Which addresses they get, and how long they stay."
>
  <Facts facts={config.facts.machines} />
  <div class="border-t border-base-300"></div>
  <ConfigForm
    section="machines"
    draft={machines}
    {locked}
    restart={config.restart}
  >
    <TextField
      bind:value={machines.value.nodeExpiry}
      label="Sign in again after"
      hint="Such as 180d or 26w. 0 means never. Counts from when a machine signs in, and does not apply to tagged machines."
      {disabled}
    />
    <TextField
      bind:value={machines.value.ephemeralTimeout}
      label="Remove ephemeral machines after"
      hint="How long a machine that joined with an ephemeral key may be offline, such as 30m. More than 65 seconds."
      {disabled}
    />
    {#each config.ignored as { key, use } (key)}
      <p class="text-sm text-warning">
        The file also sets <code class="break-all">{key}</code>, which this version
        of Headscale does not use. Only
        <code class="break-all">{use}</code> counts, and that is what is shown here.
      </p>
    {/each}
  </ConfigForm>
</Section>

<Section
  title="Sign-in"
  hint={config.facts.signIn.length
    ? "Who may join by signing in with the identity provider. An empty list does not restrict anything."
    : "Headscale has no identity provider (OIDC), so machines join with an auth key or after an administrator approves them."}
>
  {#if config.facts.signIn.length}
    <Facts facts={config.facts.signIn} />
    <div class="border-t border-base-300"></div>
    <ConfigForm
      section="signin"
      draft={signin}
      {locked}
      restart={config.restart}
    >
      <ListField
        bind:values={signin.value.allowedDomains}
        label="Allowed email domains"
        none="Any domain"
        entry="domain"
        placeholder="example.com"
        {disabled}
      />
      <ListField
        bind:values={signin.value.allowedUsers}
        label="Allowed people"
        none="Anyone"
        entry="email"
        placeholder="alice@example.com"
        {disabled}
      />
      <ListField
        bind:values={signin.value.allowedGroups}
        label="Allowed groups"
        hint="As the provider names them in its groups claim."
        none="Any group"
        entry="group"
        placeholder="/headscale"
        {disabled}
      />
      <p class="text-sm text-base-content/70">
        Someone has to pass every list that is not empty. This applies the next time
        they sign in and does not remove machines that already joined.
      </p>
    </ConfigForm>
  {:else}
    <p class="text-sm text-base-content/70">
      To use one, add an <code>oidc</code> section to the config file.
    </p>
  {/if}
</Section>

<Section
  title="Relays (DERP)"
  hint="Carry traffic between machines that cannot connect directly."
>
  <Facts facts={config.facts.relays} />
  <div class="border-t border-base-300"></div>
  <ConfigForm section="relays" draft={relays} {locked} restart={config.restart}>
    <ListField
      bind:values={relays.value.urls}
      label="Relay lists"
      hint="Addresses of relay maps. Tailscale's own is https://controlplane.tailscale.com/derpmap/default."
      none="None. Only the relays above are used."
      entry="address"
      placeholder="https://controlplane.tailscale.com/derpmap/default"
      {disabled}
    />
    <ToggleField
      bind:checked={relays.value.autoUpdate}
      label="Keep the lists up to date"
      hint="Loads them again now and then instead of only when the server starts."
      {disabled}
    />
  </ConfigForm>
</Section>

<Section title="Server log">
  <ConfigForm section="logs" draft={logs} {locked} restart={config.restart}>
    <label class="flex flex-col gap-1">
      <span class="text-sm font-medium">Detail</span>
      <select
        bind:value={logs.value.level}
        {disabled}
        class="select select-sm w-full max-w-48"
      >
        {#each levels as level (level)}
          <option value={level}>{level}</option>
        {/each}
      </select>
      <span class="text-sm text-base-content/70">
        Info is right for normal use. Debug and trace write a lot.
      </span>
    </label>
  </ConfigForm>
</Section>

<Section title="Storage">
  <Facts facts={config.facts.storage} />
</Section>

<Section title="Other">
  <Facts facts={config.facts.other} />
</Section>
