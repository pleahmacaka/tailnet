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
  <p class="panel px-5 py-4 text-sm text-soft">
    Not in the plan, or not readable with this key:
    {new Intl.ListFormat("en").format(hidden)}.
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
        {disabled}
      />
    {/if}
    {#if draft.value.devicesAutoUpdatesOn !== null}
      <ToggleField
        bind:checked={draft.value.devicesAutoUpdatesOn}
        label="Automatic updates"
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
        {disabled}
      />
    {/if}
    {#if draft.value.postureIdentityCollectionOn !== null}
      <ToggleField
        bind:checked={draft.value.postureIdentityCollectionOn}
        label="Collect device identity"
        {disabled}
      />
    {/if}
  </Section>

  <Section title="People">
    {#if draft.value.usersApprovalOn !== null}
      <ToggleField
        bind:checked={draft.value.usersApprovalOn}
        label="Approve new users"
        {disabled}
      />
    {/if}
    {#if draft.value.usersRoleAllowedToJoinExternalTailnets !== null}
      <label class="flex flex-col gap-1">
        <span class="text-sm font-medium">May join other tailnets</span>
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
        label="Console sign-out after"
        suffix="minutes"
        hint="0 is never"
        {disabled}
      />
    {/if}
  </Section>

  <Section title="Network">
    {#if draft.value.httpsEnabled !== null}
      <ToggleField
        bind:checked={draft.value.httpsEnabled}
        label="HTTPS certificates"
        hint="Machine names become public"
        {disabled}
      />
    {/if}
    {#if draft.value.networkFlowLoggingOn !== null}
      <ToggleField
        bind:checked={draft.value.networkFlowLoggingOn}
        label="Network flow logs"
        {disabled}
      />
    {/if}
    {#if policyElsewhere}
      <p class="text-sm text-soft">The access policy is managed elsewhere.</p>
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
