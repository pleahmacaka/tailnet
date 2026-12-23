<script lang="ts">
import { page } from "$app/state"

// signed in at the provider, but that account is on neither list
const isRefused = $derived(
  page.status === 403 && page.route.id === "/(auth)/login/callback"
)
</script>

<svelte:head><title>Sign-in failed | PaneScale</title></svelte:head>

<section
  class="flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-6"
>
  <h1 class="text-base font-semibold break-words">{page.error?.message}</h1>
  <p class="text-sm text-base-content/70">
    {#if isRefused}
      Ask whoever runs PaneScale to add this account to OIDC_ADMINS or
      OIDC_VIEWERS, or use another one.
    {:else}
      You are not signed in. If this keeps happening, the PaneScale log has the
      details.
    {/if}
  </p>
  <div class="flex flex-wrap gap-2">
    {#if isRefused}
      <a class="btn btn-primary btn-sm" href="/login/oidc?again" data-sveltekit-reload>
        Use another account
      </a>
    {/if}
    <a class={["btn btn-sm", !isRefused && "btn-primary"]} href="/login">Back to sign in</a>
  </div>
</section>
