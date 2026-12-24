<script lang="ts">
import X from "@lucide/svelte/icons/x"
import type { Snippet } from "svelte"

let {
  open = false,
  title,
  description = "",
  tone = "plain",
  size = "md",
  onclose,
  lead,
  children,
  footer
}: {
  open?: boolean
  title: string
  description?: string
  tone?: "plain" | "breaking"
  size?: "md" | "lg"
  onclose?: () => void
  /** Goes in front of the title, such as a picture. */
  lead?: Snippet
  children: Snippet
  footer?: Snippet
} = $props()

let dialog = $state<HTMLDialogElement>()

$effect(() => {
  if (!dialog) return
  if (open && !dialog.open) dialog.showModal()
  if (!open && dialog.open) dialog.close()
})
</script>

<dialog bind:this={dialog} class="modal" onclose={onclose} aria-label={title}>
  <div
    class={["modal-box bg-base-100 p-0", size === "lg" ? "max-w-2xl" : "max-w-xl"]}
  >
    <header class="flex items-start justify-between gap-4 px-5 pt-5">
      {@render lead?.()}
      <div class="min-w-0 flex-1 self-center">
        <h2
          class={[
            "truncate text-base font-semibold tracking-tight",
            tone === "breaking" && "text-error"
          ]}
        >
          {title}
        </h2>
        {#if description}
          <p class="mt-1 text-sm break-words text-base-content/70">{description}</p>
        {/if}
      </div>
      <button
        type="button"
        class="btn btn-ghost btn-sm btn-square"
        onclick={onclose}
        aria-label="Close"
      >
        <X class="size-4" />
      </button>
    </header>

    <div class="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-5 py-4">
      {@render children()}
    </div>

    {#if footer}
      <footer class="flex flex-wrap items-center gap-2 px-5 pt-1 pb-5">
        {@render footer()}
      </footer>
    {/if}
  </div>

  <button
    type="button"
    class="modal-backdrop cursor-default"
    onclick={onclose}
    aria-label="Close"
  ></button>
</dialog>
