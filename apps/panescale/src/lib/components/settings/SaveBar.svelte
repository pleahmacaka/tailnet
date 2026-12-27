<script lang="ts">
let {
  dirty,
  stale = false,
  busy,
  reason = "",
  label,
  form,
  ondiscard
}: {
  dirty: boolean
  /** The values changed on the server while they were edited here. */
  stale?: boolean
  busy: boolean
  reason?: string
  label: string
  /** The form it saves when it is a panel of its own, below several others. */
  form?: string
  ondiscard: () => void
} = $props()
</script>

<!-- only there once something changed, and then within sight on a long page -->
{#if dirty || reason}
<div
  class={[
    "flex flex-wrap items-center justify-end gap-3",
    form
      ? "panel sticky bottom-2.5 z-10 px-5 py-3.5 shadow-lg ring ring-base-300"
      : "mt-2.5"
  ]}
>
  <p class="min-w-0 flex-1 basis-56 text-sm">
    {#if stale}
      <span class="text-warning">
        These settings changed on the server. Discard yours to see them.
      </span>
    {:else if reason}
      <span class="break-words whitespace-pre-line text-error" role="alert">{reason}</span>
    {:else if dirty}
      <span class="text-soft">Unsaved changes</span>
    {/if}
  </p>
  {#if dirty}
    <button type="button" class="btn btn-ghost btn-sm" onclick={ondiscard}>
      Discard
    </button>
  {/if}
  <button {form} class="btn btn-primary btn-sm" disabled={busy || !dirty || stale}>
    {label}
  </button>
</div>
{/if}
