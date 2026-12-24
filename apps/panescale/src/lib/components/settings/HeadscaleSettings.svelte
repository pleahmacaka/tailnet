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

const locked = $derived(canWrite ? config.locked : "View only")
const disabled = $derived(locked !== null)
const levels = $derived(
  LEVELS.includes(config.logs.level) ? LEVELS : [config.logs.level, ...LEVELS]
)
</script>

<RestartNotice restart={config.restart} path={config.path} {canWrite} />

<p class="panel px-5 py-4 text-sm text-soft">
  <code class="block break-all text-base-content">{config.path}</code>
  {#if canWrite}{locked}{/if}
  <code>HEADSCALE_</code> variables on the server override it.
</p>

<Section title="Addresses">
  <Facts facts={config.facts.addresses} />
</Section>

<Section title="Machines">
  <Facts facts={config.facts.machines} />
  <ConfigForm
    section="machines"
    draft={machines}
    {locked}
    restart={config.restart}
  >
    <TextField
      bind:value={machines.value.nodeExpiry}
      label="Sign in again after"
      hint="Such as 180d, or 0 for never"
      {disabled}
    />
    <TextField
      bind:value={machines.value.ephemeralTimeout}
      label="Remove offline ephemeral machines after"
      hint="More than 65s"
      {disabled}
    />
    {#each config.ignored as { key, use } (key)}
      <p class="text-sm text-warning">
        <code class="break-all">{key}</code> in the file is ignored. Use
        <code class="break-all">{use}</code>.
      </p>
    {/each}
  </ConfigForm>
</Section>

<Section title="Sign-in">
  {#if config.facts.signIn.length}
    <Facts facts={config.facts.signIn} />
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
        none="Any group"
        entry="group"
        placeholder="/headscale"
        {disabled}
      />
      <p class="text-sm text-soft">
        People have to pass every list. Machines that joined stay.
      </p>
    </ConfigForm>
  {:else}
    <p class="text-sm text-soft">No <code>oidc</code> in the config file</p>
  {/if}
</Section>

<Section title="Relays (DERP)">
  <Facts facts={config.facts.relays} />
  <ConfigForm section="relays" draft={relays} {locked} restart={config.restart}>
    <ListField
      bind:values={relays.value.urls}
      label="Relay lists"
      none="None"
      entry="address"
      placeholder="https://controlplane.tailscale.com/derpmap/default"
      {disabled}
    />
    <ToggleField
      bind:checked={relays.value.autoUpdate}
      label="Update lists automatically"
      {disabled}
    />
  </ConfigForm>
</Section>

<Section title="Server log">
  <ConfigForm section="logs" draft={logs} {locked} restart={config.restart}>
    <label class="flex flex-col gap-1">
      <span class="text-sm font-medium">Level</span>
      <select
        bind:value={logs.value.level}
        {disabled}
        class="select select-sm w-full max-w-48"
      >
        {#each levels as level (level)}
          <option value={level}>{level}</option>
        {/each}
      </select>
    </label>
  </ConfigForm>
</Section>

<Section title="Storage">
  <Facts facts={config.facts.storage} />
</Section>

<Section title="Other">
  <Facts facts={config.facts.other} />
</Section>
