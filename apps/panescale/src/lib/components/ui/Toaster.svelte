<script lang="ts">
import CircleCheck from "@lucide/svelte/icons/circle-check"
import CircleX from "@lucide/svelte/icons/circle-x"
import X from "@lucide/svelte/icons/x"
import { dismiss, toasts } from "#lib/toasts.svelte.ts"

let host = $state<HTMLDivElement>()

// a popover sits in the top layer, so toasts stay visible above open dialogs
$effect(() => {
  if (!host) return
  if (host.matches(":popover-open")) host.hidePopover()
  if (toasts.length) host.showPopover()
})
</script>

<div
  bind:this={host}
  popover="manual"
  role="status"
  aria-live="polite"
  class="fixed inset-auto right-4 bottom-4 m-0 w-80 max-w-[calc(100vw-2rem)] bg-transparent p-0"
>
  <ul class="flex flex-col gap-2">
    {#each toasts as toast (toast.id)}
      <li
        class={[
          "flex items-start gap-2.5 rounded-box border bg-base-100 p-3 text-sm text-base-content shadow-lg",
          toast.tone === "success" ? "border-success" : "border-error"
        ]}
      >
        {#if toast.tone === "success"}
          <CircleCheck class="mt-0.5 size-4 shrink-0 text-success" />
        {:else}
          <CircleX class="mt-0.5 size-4 shrink-0 text-error" />
        {/if}
        <span class="min-w-0 flex-1 break-words whitespace-pre-line">{toast.message}</span>
        <button
          type="button"
          class="btn btn-ghost btn-xs btn-square"
          onclick={() => dismiss(toast.id)}
          aria-label="Dismiss"
        >
          <X class="size-3.5" />
        </button>
      </li>
    {/each}
  </ul>
</div>
