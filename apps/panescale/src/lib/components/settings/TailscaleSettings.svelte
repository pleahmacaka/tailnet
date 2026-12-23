<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"
import {
  KEY_DAYS,
  SESSION_MINUTES,
  type TailnetForm
} from "#lib/settings/tailnet.ts"
import { Submission } from "#lib/submit.svelte.ts"
import { Draft } from "./draft.svelte.ts"
import SaveBar from "./SaveBar.svelte"
import TextField from "./TextField.svelte"
import ToggleField from "./ToggleField.svelte"

let {
  settings,
  policyElsewhere,
  canWrite
}: {
  settings: TailnetForm
  policyElsewhere: boolean | null
  canWrite: boolean
} = $props()

const NAMES: Record<keyof TailnetForm, string> = {
  devicesApprovalOn: "machine approval",
  devicesKeyDurationDays: "key lifetime",
  devicesAutoUpdatesOn: "automatic updates",
  usersApprovalOn: "user approval",
  usersRoleAllowedToJoinExternalTailnets: "joining other tailnets",
  adminConsoleSessionTimeoutMinutes: "console timeout",
  httpsEnabled: "HTTPS certificates",
  networkFlowLoggingOn: "network flow logs",
  postureIdentityCollectionOn: "device identity collection"
}

const draft = new Draft(() => settings)

const saving = new Submission({
  keepValues: true,
  onsuccess: () => draft.reset()
})

const hidden = $derived(
  (Object.keys(NAMES) as (keyof TailnetForm)[])
    .filter(name => settings[name] === null)
    .map(name => NAMES[name])
)
const disabled = $derived(!canWrite)
</script>

{#if hidden.length}
  <p class="panel px-5 py-4 text-sm text-base-content/70">
    Tailscale did not return {new Intl.ListFormat("en").format(hidden)}. The plan
    may not include them, or the credential may not be allowed to see them.
  </p>
{/if}

<form
  method="POST"
  action="?/save"
  class="flex flex-col gap-2.5"
  {@attach saving.attach}
>
  <input type="hidden" name="base" value={JSON.stringify(draft.base)} />
  <input type="hidden" name="draft" value={JSON.stringify(draft.value)} />

  <Section title="Machines">
    {#if draft.value.devicesApprovalOn !== null}
      <ToggleField
        bind:checked={draft.value.devicesApprovalOn}
        label="Approve new machines"
        hint="A new machine waits for an administrator before it can reach anything."
        {disabled}
      />
    {/if}
    {#if draft.value.devicesAutoUpdatesOn !== null}
      <ToggleField
        bind:checked={draft.value.devicesAutoUpdatesOn}
        label="Update clients automatically"
        hint="For machines that support it and have not decided for themselves."
        {disabled}
      />
    {/if}
    {#if draft.value.devicesKeyDurationDays !== null}
      <TextField
        bind:value={draft.value.devicesKeyDurationDays}
        type="number"
        min={KEY_DAYS.min}
        max={KEY_DAYS.max}
        label="Sign in again after"
        suffix="days"
        hint="How long a machine's key lasts, from 1 to 180 days."
        {disabled}
      />
    {/if}
    {#if draft.value.postureIdentityCollectionOn !== null}
      <ToggleField
        bind:checked={draft.value.postureIdentityCollectionOn}
        label="Collect device identity"
        hint="Serial numbers and similar, for posture rules."
        {disabled}
      />
    {/if}
  </Section>

  <Section title="People">
    {#if draft.value.usersApprovalOn !== null}
      <ToggleField
        bind:checked={draft.value.usersApprovalOn}
        label="Approve new users"
        hint="Someone who signs in for the first time waits for an administrator."
        {disabled}
      />
    {/if}
    {#if draft.value.usersRoleAllowedToJoinExternalTailnets !== null}
      <label class="flex flex-col gap-1">
        <span class="text-sm font-medium">Who may join other tailnets</span>
        <select
          bind:value={draft.value.usersRoleAllowedToJoinExternalTailnets}
          {disabled}
          class="select select-sm w-full max-w-48"
        >
          <option value="none">Nobody</option>
          <option value="admin">Administrators</option>
          <option value="member">Everyone</option>
        </select>
      </label>
    {/if}
    {#if draft.value.adminConsoleSessionTimeoutMinutes !== null}
      <TextField
        bind:value={draft.value.adminConsoleSessionTimeoutMinutes}
        type="number"
        min={SESSION_MINUTES.min}
        max={SESSION_MINUTES.max}
        label="Sign out of Tailscale's console after"
        suffix="minutes"
        hint="0 never signs anyone out. This is not about PaneScale."
        {disabled}
      />
    {/if}
  </Section>

  <Section title="Network">
    {#if draft.value.httpsEnabled !== null}
      <ToggleField
        bind:checked={draft.value.httpsEnabled}
        label="HTTPS certificates"
        hint="Machines can get a certificate for their name. The names then appear in public certificate logs."
        {disabled}
      />
    {/if}
    {#if draft.value.networkFlowLoggingOn !== null}
      <ToggleField
        bind:checked={draft.value.networkFlowLoggingOn}
        label="Network flow logs"
        hint="Keeps a record of which machines talked to each other."
        {disabled}
      />
    {/if}
    {#if policyElsewhere !== null}
      <p class="text-sm">
        <span class="block font-medium">Access control policy</span>
        <span class="text-base-content/70">
          {policyElsewhere
            ? "Managed somewhere else, such as a Git repository. The access control page has the link."
            : "Managed in Tailscale and here."}
        </span>
      </p>
    {/if}
  </Section>

  {#if canWrite}
    <SaveBar
      standalone
      dirty={draft.dirty}
      stale={draft.stale}
      busy={saving.busy}
      reason={saving.reason}
      label="Save settings"
      ondiscard={() => draft.reset()}
    />
  {/if}
</form>
