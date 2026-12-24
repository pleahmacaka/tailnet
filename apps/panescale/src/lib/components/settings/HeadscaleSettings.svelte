<script lang="ts">
import type { Snippet } from "svelte"
import Section from "#lib/components/layout/Section.svelte"
import CardGrid from "#lib/components/ui/CardGrid.svelte"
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
import SelectField from "./SelectField.svelte"
import TextField from "./TextField.svelte"
import ToggleField from "./ToggleField.svelte"

interface Config {
  locked: string | null
  restart: RestartState
  facts: ConfigFacts
  ignored: { key: string; use: string }[]
  machines: MachineSettings
  signin: SignInSettings
  relays: RelaySettings
  logs: LogSettings
}

let {
  config,
  canWrite,
  children
}: {
  config: Config
  canWrite: boolean
  /** Further cards for the end. */
  children?: Snippet
} = $props()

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
const other = $derived(
  config.facts.signIn.length
    ? config.facts.other
    : [
        { label: "Sign-in provider", key: "oidc", value: "None" },
        ...config.facts.other
      ]
)
</script>

{#snippet storage()}
  <Section title="Storage">
    <Facts facts={config.facts.storage} />
  </Section>
{/snippet}

<CardGrid>
  <div class="flex flex-col gap-2.5">
    <Section title="Addresses">
      <Facts facts={config.facts.addresses} />
    </Section>

    <Section title="Machines">
      <ConfigForm
        section="machines"
        draft={machines}
        {locked}
        restart={config.restart}
      >
        <Facts facts={config.facts.machines} />
        <TextField
          bind:value={machines.value.nodeExpiry}
          short
          label="Sign in again after"
          hint="Such as 180d, or 0 for never"
          {disabled}
        />
        <TextField
          bind:value={machines.value.ephemeralTimeout}
          short
          label="Remove offline ephemeral machines after"
          hint="More than 65s"
          {disabled}
        />
        {#each config.ignored as { key, use } (key)}
          <p class="mt-2 text-sm text-warning">
            <code class="break-all">{key}</code> in the file is ignored. Use
            <code class="break-all">{use}</code>.
          </p>
        {/each}
      </ConfigForm>
    </Section>

    <Section title="Relays (DERP)">
      <ConfigForm section="relays" draft={relays} {locked} restart={config.restart}>
        <Facts facts={config.facts.relays} />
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

    <!-- the sign-in makes the other column the longer one -->
    {#if config.facts.signIn.length}{@render storage()}{/if}
  </div>

  <div class="flex flex-col gap-2.5">
    {#if config.facts.signIn.length}
      <Section title="Sign-in">
        <ConfigForm
          section="signin"
          draft={signin}
          {locked}
          restart={config.restart}
        >
          <Facts facts={config.facts.signIn} />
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
          <p class="mt-2 text-sm text-soft">
            People have to pass every list. Machines that joined stay.
          </p>
        </ConfigForm>
      </Section>
    {/if}

    {#if !config.facts.signIn.length}{@render storage()}{/if}

    <Section title="Other">
      <ConfigForm section="logs" draft={logs} {locked} restart={config.restart}>
        <Facts facts={other} />
        <SelectField
          bind:value={logs.value.level}
          label="Server log"
          options={levels.map(level => ({ value: level, label: level }))}
          {disabled}
        />
      </ConfigForm>
    </Section>

    {@render children?.()}
  </div>
</CardGrid>
