<script lang="ts">
import FileLock2 from "@lucide/svelte/icons/file-lock-2"
import ShieldOff from "@lucide/svelte/icons/shield-off"
import PageHeader from "#lib/components/layout/PageHeader.svelte"
import PolicyWorkspace from "#lib/components/policy/PolicyWorkspace.svelte"
import { TEMPLATES } from "#lib/policy/templates.ts"

let { data } = $props()

const current = $derived(data.state)

let template = $state<string | null>(null)
</script>

<svelte:head>
  <title>Access control | {data.plane.label} | PaneScale</title>
</svelte:head>

<PageHeader title="Access control" />

{#snippet switchMode(first: string)}
  <ol class="mt-3 list-decimal space-y-1 pl-5 text-sm text-soft">
    <li>{first}</li>
    <li>
      Set <code>policy.mode</code> to <code>database</code> and restart Headscale.
    </li>
    <li>
      Save the policy here right away. Until then everything is open.
    </li>
  </ol>
{/snippet}

{#if current.kind === "stored"}
  {#if data.external}
    <p class="flex items-start gap-3 panel px-5 py-4 text-sm">
      <FileLock2 class="mt-0.5 size-4 shrink-0 text-warning" />
      <span>
        Managed elsewhere, so a change made here can be overwritten.
        {#if URL.parse(data.external.link)?.protocol === "https:"}
          <a class="link" href={data.external.link} rel="noreferrer" target="_blank">
            Open
          </a>
        {/if}
      </span>
    </p>
  {/if}

  <PolicyWorkspace
    stored={{ policy: current.policy, version: current.version }}
    updatedAt={current.updatedAt}
    readOnly={!data.canWrite}
    people={data.people}
  />
{:else if current.kind === "file"}
  <section class="flex items-start gap-3 panel p-5">
    <FileLock2 class="mt-0.5 size-5 shrink-0 text-soft" />
    <div class="min-w-0">
      <h2 class="text-sm font-semibold">
        This policy comes from a file, so it is read-only here
      </h2>
      <p class="mt-1 text-sm text-soft">
        To edit it here:
      </p>
      {@render switchMode("Copy the policy below.")}
    </div>
  </section>

  <PolicyWorkspace
    stored={{ policy: current.policy, version: null }}
    readOnly
    people={data.people}
  />
{:else if current.kind === "no-file"}
  <section class="flex items-start gap-3 panel p-5">
    <ShieldOff class="mt-0.5 size-5 shrink-0 text-warning" />
    <div class="min-w-0">
      <h2 class="text-sm font-semibold">
        No policy, so every machine can reach every other one
      </h2>
      <p class="mt-1 text-sm text-soft">
        <code>policy.path</code> is not set or the file is empty. To write one here:
      </p>
      {@render switchMode("Decide what the policy should allow.")}
    </div>
  </section>
{:else if template !== null}
  <PolicyWorkspace
    stored={{ policy: null, version: null }}
    start={template}
    readOnly={!data.canWrite}
    people={data.people}
  />
{:else}
  <section class="panel">
    <div class="flex items-start gap-3 p-5">
      <ShieldOff class="mt-0.5 size-5 shrink-0 text-warning" />
      <div>
        <h2 class="text-sm font-semibold">
          No policy yet, so every machine can reach every other one
        </h2>
        <p class="mt-1 text-sm text-soft">
          {data.canWrite
            ? "Pick a start. Nothing applies until you save."
            : "An administrator can add one here."}
        </p>
      </div>
    </div>
    {#if data.canWrite}
      <ul class="grid gap-1.5 px-2 pb-2 sm:grid-cols-2">
        {#each TEMPLATES as option (option.title)}
          <li class="tile flex flex-col gap-3 p-4">
            <div class="flex-1">
              <h3 class="text-sm font-semibold">{option.title}</h3>
              <p class="mt-1 text-sm text-faint">{option.summary}</p>
            </div>
            <button
              type="button"
              class="btn btn-sm self-start"
              onclick={() => (template = option.policy)}
            >
              Start from this
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}
