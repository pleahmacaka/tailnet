<script lang="ts">
import ExternalLink from "@lucide/svelte/icons/external-link"
import Eye from "@lucide/svelte/icons/eye"
import EyeOff from "@lucide/svelte/icons/eye-off"
import LogIn from "@lucide/svelte/icons/log-in"
import PlaneMark from "#lib/components/plane/PlaneMark.svelte"
import { PLANE_LABELS } from "#lib/planes.ts"
import { enhance, type SubmitFunction } from "$app/forms"
import SetupNotice from "./SetupNotice.svelte"

let { data, form } = $props()

let busy = $state(false)
let shown = $state(false)
let field = $state<HTMLInputElement>()

const title = $derived(data.add ? `Add ${PLANE_LABELS[data.add]}` : "Sign in")
const label = $derived(
  [data.keys.length && "API key", data.hasPassword && "password"]
    .filter(Boolean)
    .join(" or ")
    .replace(/^p/, "P")
)
const problem = $derived(
  form?.reason ?? (data.hasExpired ? "That key no longer works." : "")
)
// kept in the address, so it survives a wrong key
const query = $derived(
  new URLSearchParams({
    ...(data.add && { add: data.add }),
    ...(data.next !== "/" && { next: data.next })
  }).toString()
)

const submit: SubmitFunction = () => {
  busy = true

  return async ({ update }) => {
    await update({ reset: false })
    busy = false
    field?.select()
  }
}
</script>

<svelte:head><title>{title} | PaneScale</title></svelte:head>

{#if data.refusal}
  <SetupNotice refusal={data.refusal} />
{:else}
  <section
    class="flex flex-col gap-5 panel p-6"
  >
    <h1 class="text-base font-semibold">{title}</h1>

    {#if label}
      <form
        method="POST"
        action="?{query}"
        class="flex flex-col gap-4"
        {@attach enhance(submit)}
      >
        <!-- password managers file the entry under this -->
        <input
          class="hidden"
          type="text"
          name="username"
          autocomplete="username"
          value="panescale"
          readonly
          tabindex="-1"
        />

        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-medium" for="secret">{label}</label>
          <div class="relative">
            <!-- svelte-ignore a11y_autofocus -->
            <input
              bind:this={field}
              id="secret"
              class={["input w-full pr-10", problem && "input-error"]}
              type={shown ? "text" : "password"}
              name="secret"
              autocomplete="current-password"
              autofocus={!data.provider}
              required
              aria-invalid={problem ? "true" : undefined}
              aria-describedby={problem ? "problem" : undefined}
            />
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-square absolute inset-y-0 right-1 z-1 my-auto"
              onclick={() => (shown = !shown)}
              aria-label={shown ? "Hide what is typed" : "Show what is typed"}
            >
              {#if shown}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
            </button>
          </div>
          {#if problem}
            <p id="problem" class="text-sm text-error" role="alert">{problem}</p>
          {/if}
        </div>

        <button class="btn btn-primary" disabled={busy}>
          {#if busy}<span class="loading loading-spinner loading-xs"></span>{/if}
          {title}
        </button>
      </form>
    {/if}

    {#if label && data.provider}
      <div class="flex items-center gap-3 text-xs text-faint">
        <span class="h-px flex-1 bg-base-300"></span>
        or
        <span class="h-px flex-1 bg-base-300"></span>
      </div>
    {/if}

    {#if data.provider}
      <a
        class={["btn", !label && "btn-primary"]}
        href="/login/oidc?{query}"
        data-sveltekit-reload
      >
        <LogIn class="size-4 shrink-0" />
        <span class="truncate">Continue with {data.provider}</span>
      </a>
    {/if}

    {#if data.keys.length}
      <!-- where a key comes from -->
      <ul class="flex flex-col gap-2 text-xs text-soft">
        {#each data.keys as kind (kind)}
          <li class="flex items-center gap-2" data-plane={kind}>
            <PlaneMark {kind} class="size-4 shrink-0 text-accent" />
            {#if kind === "headscale"}
              <code>headscale apikeys create</code>
            {:else}
              <a
                class="link link-hover inline-flex items-center gap-1"
                href="https://console.tailscale.com/admin/settings/keys"
                target="_blank"
                rel="noreferrer"
              >
                Tailscale admin console
                <ExternalLink class="size-3 text-faint" />
              </a>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  {#if data.add}
    <a class="btn btn-ghost btn-sm self-start" href="/">Back</a>
  {/if}
{/if}
