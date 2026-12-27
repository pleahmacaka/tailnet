<script lang="ts" generics="T">
import type { Snippet } from "svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import type {
  ConfigReview,
  RestartState
} from "#lib/server/headscale-config/index.ts"
import type { SectionName } from "#lib/server/headscale-config/sections.ts"
import { Submission } from "#lib/submit.svelte.ts"
import CardForm from "./CardForm.svelte"
import type { Draft } from "./draft.svelte.ts"
import SaveBar from "./SaveBar.svelte"

let {
  section,
  draft,
  payload,
  locked,
  restart,
  cards = false,
  children,
  beside
}: {
  section: SectionName
  draft: Draft<T>
  /** What to send, when it is not the draft itself. */
  payload?: unknown
  /** Why nothing here can be changed, or null when it can. */
  locked: string | null
  restart: RestartState
  /** What it holds are whole cards, not fields inside one. */
  cards?: boolean
  children: Snippet
  /** Cards next to those, which are not part of this form. */
  beside?: Snippet
} = $props()

const LABEL = "Review and save"

let review = $state<ConfigReview | null>(null)

const checking = new Submission({
  keepValues: true,
  onsuccess: data => (review = data.review as ConfigReview)
})

const applying = new Submission({
  keepValues: true,
  onsuccess() {
    review = null
    draft.reset()
  }
})
</script>

{#snippet fields()}
  <input type="hidden" name="section" value={section} />
  <input type="hidden" name="base" value={JSON.stringify(draft.base)} />
  <input
    type="hidden"
    name="draft"
    value={JSON.stringify(payload ?? draft.value)}
  />
{/snippet}

{#if cards}
  <CardForm
    action="?/review"
    submission={checking}
    {draft}
    label={LABEL}
    canSave={locked === null}
    {fields}
    {children}
    {beside}
  />
{:else}
  <form
    method="POST"
    action="?/review"
    class="flex flex-col gap-1.5"
    {@attach checking.attach}
  >
    {@render fields()}
    {@render children()}

    {#if locked === null}
      <SaveBar
        dirty={draft.dirty}
        stale={draft.stale}
        busy={checking.busy}
        reason={checking.reason}
        label={LABEL}
        ondiscard={() => draft.reset()}
      />
    {/if}
  </form>
{/if}

<Dialog
  open={review !== null}
  size="lg"
  title="Change Headscale's config file"
  onclose={() => !applying.busy && (review = null)}
>
  <p class="text-sm">
    {#if restart.command}
      Saving restarts Headscale with
      <strong class="font-medium break-words">{restart.command}</strong>. If it does not
      come back, the old file is restored.
    {:else}
      Takes effect once you restart Headscale.
    {/if}
  </p>

  {#if review}
    <ol
      class="overflow-hidden rounded-field text-xs"
      aria-label="Lines that change in the config file"
    >
      {#each review.lines as line, index (index)}
        <li
          class={[
            "grid grid-cols-[2.5rem_1.25rem_1fr] py-0.5",
            line.kind === "added" ? "bg-success/12" : "bg-error/10"
          ]}
        >
          <span class="pr-2 text-right text-faint">{line.line}</span>
          <span
            class={[
              "text-center font-semibold",
              line.kind === "added" ? "text-success" : "text-error"
            ]}
          >
            <span aria-hidden="true">{line.kind === "added" ? "+" : "-"}</span>
            <span class="sr-only">{line.kind}</span>
          </span>
          <code class="pr-2 font-mono break-all whitespace-pre-wrap">{line.text}</code>
        </li>
      {/each}
    </ol>
  {/if}

  {#if applying.reason}
    <p class="text-sm break-words whitespace-pre-line text-error" role="alert">
      {applying.reason}
    </p>
  {/if}

  {#snippet footer()}
    <span class="flex-1 text-sm text-soft" role="status">
      {applying.busy && restart.command
        ? "Restarting Headscale"
        : ""}
    </span>
    <button
      type="button"
      class="btn btn-ghost btn-sm"
      disabled={applying.busy}
      onclick={() => (review = null)}
    >
      Cancel
    </button>
    <form method="POST" action="?/apply" {@attach applying.attach}>
      {@render fields()}
      <button class="btn btn-primary btn-sm" disabled={applying.busy}>
        {#if applying.busy}
          <span class="loading loading-spinner loading-xs"></span>
        {/if}
        {restart.command ? "Save and restart" : "Save the file"}
      </button>
    </form>
  {/snippet}
</Dialog>
