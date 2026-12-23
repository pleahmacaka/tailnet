<script lang="ts">
let {
  dirty,
  stale = false,
  busy,
  reason = "",
  label,
  standalone = false,
  ondiscard
}: {
  dirty: boolean
  /** The values changed on the server while they were edited here. */
  stale?: boolean
  busy: boolean
  reason?: string
  label: string
  /** It covers several panels, so it is one itself instead of part of one. */
  standalone?: boolean
  ondiscard: () => void
} = $props()
</script>

<div
  class={[
    "flex flex-wrap items-center justify-end gap-3",
    standalone && "panel px-5 py-3.5"
  ]}
>
  <p class="min-w-0 flex-1 basis-56 text-sm">
    {#if stale}
      <span class="text-warning">
        These settings were changed on the server while you were editing. Discard
        your changes to see the current ones.
      </span>
    {:else if reason}
      <span class="break-words whitespace-pre-line text-error" role="alert">{reason}</span>
    {:else if dirty}
      <span class="text-base-content/70">Unsaved changes</span>
    {:else if standalone}
      <span class="text-base-content/70">No changes</span>
    {/if}
  </p>
  {#if dirty}
    <button type="button" class="btn btn-ghost btn-sm" onclick={ondiscard}>
      Discard
    </button>
  {/if}
  <button class="btn btn-primary btn-sm" disabled={busy || !dirty || stale}>
    {label}
  </button>
</div>
