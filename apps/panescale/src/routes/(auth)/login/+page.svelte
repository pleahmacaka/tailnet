<script lang="ts">
import Eye from "@lucide/svelte/icons/eye"
import EyeOff from "@lucide/svelte/icons/eye-off"
import LogIn from "@lucide/svelte/icons/log-in"
import { enhance, type SubmitFunction } from "$app/forms"
import SetupNotice from "./SetupNotice.svelte"

let { data, form } = $props()

let busy = $state(false)
let shown = $state(false)
let field = $state<HTMLInputElement>()

// kept in the address, so it survives a wrong password
const next = $derived(
  data.next === "/" ? "" : `next=${encodeURIComponent(data.next)}`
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

<svelte:head><title>Sign in | PaneScale</title></svelte:head>

{#if data.refusal}
  <SetupNotice refusal={data.refusal} />
{:else}
  <section
    class="flex flex-col gap-5 rounded-box border border-base-300 bg-base-100 p-6"
  >
    <h1 class="text-base font-semibold">Sign in</h1>

    {#if data.hasPassword}
      <form
        method="POST"
        action="?/password&{next}"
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
          <label class="text-sm font-medium" for="password">Password</label>
          <div class="relative">
            <!-- svelte-ignore a11y_autofocus -->
            <input
              bind:this={field}
              id="password"
              class={["input w-full pr-10", form?.reason && "input-error"]}
              type={shown ? "text" : "password"}
              name="password"
              autocomplete="current-password"
              autofocus={!data.provider}
              required
              aria-invalid={form?.reason ? "true" : undefined}
              aria-describedby={form?.reason ? "password-problem" : undefined}
            />
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-square absolute top-1 right-1 z-1"
              onclick={() => (shown = !shown)}
              aria-label={shown ? "Hide password" : "Show password"}
            >
              {#if shown}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
            </button>
          </div>
          {#if form?.reason}
            <p id="password-problem" class="text-sm text-error" role="alert">
              {form.reason}
            </p>
          {/if}
        </div>

        <button class="btn btn-primary" disabled={busy}>
          {#if busy}<span class="loading loading-spinner loading-xs"></span>{/if}
          Sign in
        </button>
      </form>
    {/if}

    {#if data.hasPassword && data.provider}
      <div class="flex items-center gap-3 text-xs text-base-content/70">
        <span class="h-px flex-1 bg-base-300"></span>
        or
        <span class="h-px flex-1 bg-base-300"></span>
      </div>
    {/if}

    {#if data.provider}
      <a
        class={["btn", !data.hasPassword && "btn-primary"]}
        href="/login/oidc?{next}"
        data-sveltekit-reload
      >
        <LogIn class="size-4 shrink-0" />
        <span class="truncate">Continue with {data.provider}</span>
      </a>
    {/if}
  </section>
{/if}
