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

<PageHeader
  title="Access control"
  count="One policy decides who can reach what across the whole tailnet"
/>

{#snippet switchMode(first: string)}
  <ol class="mt-3 list-decimal space-y-1 pl-5 text-sm text-base-content/70">
    <li>{first}</li>
    <li>
      Set <code>policy.mode</code> to <code>database</code> in Headscale's config
      file and restart the server.
    </li>
    <li>
      Save the policy here. Until then Headscale has none and lets every machine
      reach every other one, so do this right after the restart.
    </li>
  </ol>
{/snippet}

{#if current.kind === "stored"}
  {#if data.external}
    <p class="flex items-start gap-3 rounded-box border border-warning/50 bg-base-100 p-4 text-sm">
      <FileLock2 class="mt-0.5 size-4 shrink-0 text-warning" />
      <span>
        This tailnet is set to manage its policy somewhere else, so a change made
        here can be overwritten.
        {#if URL.parse(data.external.link)?.protocol === "https:"}
          <a class="link" href={data.external.link} rel="noreferrer" target="_blank">
            Open where it is managed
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
  <section class="flex items-start gap-3 rounded-box border border-base-300 bg-base-100 p-5">
    <FileLock2 class="mt-0.5 size-5 shrink-0 text-base-content/70" />
    <div class="min-w-0">
      <h2 class="text-sm font-semibold">
        Headscale reads this policy from a file, so it is read-only here
      </h2>
      <p class="mt-1 text-sm text-base-content/70">
        Edit the file on the server and restart Headscale, or send it a HUP signal
        to load the file again. To edit the policy here instead:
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
  <section class="flex items-start gap-3 rounded-box border border-warning/50 bg-base-100 p-5">
    <ShieldOff class="mt-0.5 size-5 shrink-0 text-warning" />
    <div class="min-w-0">
      <h2 class="text-sm font-semibold">
        There is no policy, so every machine can reach every other one
      </h2>
      <p class="mt-1 text-sm text-base-content/70">
        Headscale is set to read its policy from a file, but
        <code>policy.path</code> names none or the file is empty. To write a policy
        here:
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
  <section class="rounded-box border border-warning/50 bg-base-100">
    <div class="flex items-start gap-3 p-5">
      <ShieldOff class="mt-0.5 size-5 shrink-0 text-warning" />
      <div>
        <h2 class="text-sm font-semibold">
          There is no policy yet, so every machine can reach every other one
        </h2>
        <p class="mt-1 text-sm text-base-content/70">
          {data.canWrite
            ? "Start from one of these and change it before you save. Nothing applies until then."
            : "An administrator can add one here."}
        </p>
      </div>
    </div>
    {#if data.canWrite}
      <ul class="grid gap-px border-t border-base-300 bg-base-300 sm:grid-cols-2">
        {#each TEMPLATES as option (option.title)}
          <li class="flex flex-col gap-3 bg-base-100 p-5">
            <div class="flex-1">
              <h3 class="text-sm font-semibold">{option.title}</h3>
              <p class="mt-1 text-sm text-base-content/70">{option.summary}</p>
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
