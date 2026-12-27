<script lang="ts" generics="T">
import type { Snippet } from "svelte"
import CardGrid from "#lib/components/ui/CardGrid.svelte"
import type { Submission } from "#lib/submit.svelte.ts"
import type { Draft } from "./draft.svelte.ts"
import SaveBar from "./SaveBar.svelte"

/** One form over several cards, with one bar that saves all of them. */
let {
  action,
  submission,
  draft,
  label,
  canSave,
  fields,
  children,
  beside
}: {
  action: string
  submission: Submission
  draft: Draft<T>
  /** What the button of the bar says. */
  label: string
  canSave: boolean
  /** The hidden fields that carry the draft. */
  fields: Snippet
  children: Snippet
  /** Cards in the same grid that are not part of the form. */
  beside?: Snippet
} = $props()

const id = $props.id()
</script>

<div class="flex flex-col gap-2.5">
  <CardGrid>
    <form
      {id}
      method="POST"
      {action}
      class={[
        "contents",
        !beside && "[&>section:last-of-type:nth-of-type(odd)]:col-span-full"
      ]}
      {@attach submission.attach}
    >
      {@render fields()}
      {@render children()}
    </form>
    {@render beside?.()}
  </CardGrid>

  {#if canSave}
    <SaveBar
      form={id}
      dirty={draft.dirty}
      stale={draft.stale}
      busy={submission.busy}
      reason={submission.reason}
      {label}
      ondiscard={() => draft.reset()}
    />
  {/if}
</div>
