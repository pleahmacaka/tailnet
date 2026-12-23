<script lang="ts">
import CircleCheck from "@lucide/svelte/icons/circle-check"
import CircleX from "@lucide/svelte/icons/circle-x"
import TriangleAlert from "@lucide/svelte/icons/triangle-alert"
import type { PolicyCheck } from "@tailnet/core"
import { onMount, untrack } from "svelte"
import type { TextChange } from "#lib/policy/edits.ts"
import { type LocatedMessage, locateMessages } from "#lib/policy/locate.ts"
import { readPolicy, type Span } from "#lib/policy/overview.ts"
import { Submission } from "#lib/submit.svelte.ts"
import { beforeNavigate } from "$app/navigation"
import AddDialog from "./AddDialog.svelte"
import type { PolicyEditorHandle } from "./editor.ts"
import PolicyDiff from "./PolicyDiff.svelte"
import PolicyEditor from "./PolicyEditor.svelte"
import PolicyOverview, { type Addition } from "./PolicyOverview.svelte"

interface Version {
  /** Null while the server has no policy. */
  policy: string | null
  version: string | null
}

let {
  stored,
  updatedAt = null,
  start,
  readOnly,
  people
}: {
  /** The policy on the server, refreshed while the page is open. */
  stored: Version
  updatedAt?: string | null
  /** What to begin with when the server has no policy. */
  start?: string
  readOnly: boolean
  people: string[]
} = $props()

// what the text here is based on, which a refresh must not move
let base = $state.raw(untrack(() => stored))
let draft = $state(untrack(() => stored.policy ?? start ?? ""))
let stage = $state<"edit" | "review">("edit")
let messages = $state.raw<LocatedMessage[]>([])
let accepted = $state(false)
let conflict = $state.raw<Version | null>(null)
let adding = $state<Addition | null>(null)
let overviewText = $state(untrack(() => draft))
let editor: PolicyEditorHandle | undefined
let panel = $state<HTMLElement>()

const dirty = $derived(draft !== (base.policy ?? ""))
const overview = $derived(readPolicy(overviewText))
const savedAt = $derived(updatedAt ? new Date(updatedAt).toLocaleString() : "")

// reading the policy on every keystroke would make a long one lag
$effect(() => {
  const text = draft
  const timer = setTimeout(() => (overviewText = text), 250)

  return () => clearTimeout(timer)
})

$effect(() => {
  const { policy, version } = stored

  untrack(() => {
    // the same text as here is a save from here, or someone who agrees
    if (policy === base.policy || policy === draft) {
      base = { policy, version }
      conflict = null
    } else if (dirty) {
      conflict = { policy, version }
      stage = "edit"
    } else {
      base = { policy, version }
      replaceDraft(policy ?? "")
    }
  })
})

function replaceDraft(text: string) {
  draft = text
  editor?.setText(text)
}

function changed(text: string) {
  draft = text
  messages = []
  accepted = false
}

function report(check: PolicyCheck) {
  accepted = check.valid
  messages = check.valid ? [] : locateMessages(draft, check.message)
  editor?.setMessages(
    messages.flatMap(({ message, at }) => (at ? [{ ...at, message }] : []))
  )
}

function settle(data: Record<string, unknown>) {
  if (data.conflict) conflict = data.conflict as Version
  if (data.check) report(data.check as PolicyCheck)
  // only a policy the server would take gets to the review
  stage = data.reviewed ? "review" : "edit"
}

const submission = new Submission({
  keepValues: true,
  onsuccess(data) {
    settle(data)
    if (data.message) accepted = false
  },
  onfailure(data) {
    // any other failure, such as a server that is down, leaves things as is
    if (data.conflict || data.check) settle(data)
  }
})

function show(span: Span) {
  stage = "edit"
  editor?.show(span)
}

function add(changes: TextChange[]) {
  adding = null
  stage = "edit"
  editor?.apply(changes)
}

/** Keeps the edits and compares them with the newer version from now on. */
function rebase() {
  if (conflict) base = conflict
  conflict = null
}

function takeTheirs() {
  if (!conflict) return
  base = conflict
  replaceDraft(conflict.policy ?? "")
  conflict = null
}

beforeNavigate(navigation => {
  if (!dirty || readOnly) return
  // closing the tab gets the browser's own question
  if (navigation.willUnload) navigation.cancel()
  else if (!confirm("Leave without saving your changes to the policy?")) {
    navigation.cancel()
  }
})

$effect(() => {
  if (stage === "review") panel?.scrollIntoView({ block: "nearest" })
})

onMount(() => () => {
  editor = undefined
})
</script>

{#if conflict}
  <section
    class="rounded-box border border-warning bg-base-100"
    aria-live="polite"
  >
    <div class="flex items-start gap-3 p-4">
      <TriangleAlert class="mt-0.5 size-5 shrink-0 text-warning" />
      <div class="min-w-0">
        <h2 class="text-sm font-semibold">
          {conflict.policy === null
            ? "The policy was removed from the server while you were editing"
            : "Someone else changed the policy while you were editing"}
        </h2>
        <p class="mt-1 text-sm text-base-content/70">
          Nothing was saved and your text is still here. This is what changed on
          the server since you opened it.
        </p>
      </div>
    </div>
    <div class="border-y border-base-300">
      {#key conflict}
        <PolicyDiff
          before={base.policy ?? ""}
          after={conflict.policy ?? ""}
          label="Changes made on the server"
        />
      {/key}
    </div>
    <div class="flex flex-wrap justify-end gap-2 p-4">
      <button type="button" class="btn btn-ghost btn-sm" onclick={takeTheirs}>
        Drop my changes
      </button>
      <button type="button" class="btn btn-sm" onclick={rebase}>
        Keep editing mine
      </button>
    </div>
  </section>
{/if}

<div
  class={[
    "grid items-start gap-5",
    stage === "edit" && "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
  ]}
>
  <section
    bind:this={panel}
    class="min-w-0 overflow-hidden rounded-box border border-base-300 bg-base-100"
  >
    <form method="POST" action="?/review" {@attach submission.attach}>
      <input type="hidden" name="policy" value={draft} />
      {#if base.policy !== null}
        <input type="hidden" name="stored" value="yes" />
        <input type="hidden" name="base" value={base.policy} />
      {/if}

      <header
        class="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"
      >
        <div class="min-w-0">
          <h2 class="text-sm font-semibold">
            {stage === "review" ? "What changes" : "Policy text"}
          </h2>
          <p class="text-xs text-base-content/70">
            {#if readOnly}
              Read-only
            {:else if base.policy === null}
              New policy, not on the server yet
            {:else if dirty}
              Unsaved changes
            {:else if savedAt}
              Saved {savedAt}
            {:else}
              No changes
            {/if}
          </p>
        </div>

        {#if !readOnly}
          <div class="flex flex-wrap gap-2">
            {#if stage === "edit"}
              {#if dirty && base.policy !== null}
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onclick={() => replaceDraft(base.policy ?? "")}
                >
                  Discard
                </button>
              {/if}
              <button
                class="btn btn-sm"
                formaction="?/check"
                disabled={submission.busy || !draft.trim()}
              >
                Check
              </button>
              <button
                class="btn btn-primary btn-sm"
                disabled={submission.busy || !dirty || conflict !== null}
              >
                Review changes
              </button>
            {:else}
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onclick={() => (stage = "edit")}
              >
                Back to editing
              </button>
              <button
                class="btn btn-error btn-sm"
                formaction="?/save"
                disabled={submission.busy}
              >
                {submission.busy ? "Saving..." : "Save policy"}
              </button>
            {/if}
          </div>
        {/if}
      </header>
    </form>

    {#if messages.length}
      <div class="border-b border-error/50 bg-error/8 px-4 py-3" role="alert">
        <p class="flex items-center gap-2 text-sm font-medium text-error">
          <CircleX class="size-4 shrink-0" />
          The server refuses this policy
        </p>
        <ul class="mt-2 flex flex-col gap-1.5">
          {#each messages as { message, at }, index (index)}
            <li class="flex items-start gap-2 text-sm">
              {#if at}
                <button
                  type="button"
                  class="btn btn-xs shrink-0"
                  onclick={() => show(at)}
                >
                  Line {at.line}
                </button>
              {/if}
              <span class="min-w-0 break-words">{message}</span>
            </li>
          {/each}
        </ul>
      </div>
    {:else if accepted && stage === "edit"}
      <p
        class="flex items-center gap-2 border-b border-base-300 px-4 py-2 text-sm"
        role="status"
      >
        <CircleCheck class="size-4 shrink-0 text-success" />
        The server accepts this text. It is not saved yet.
      </p>
    {/if}

    {#if stage === "review"}
      <div class="border-b border-base-300 px-4 py-3 text-sm">
        <p>
          {accepted
            ? "The server accepts this policy."
            : "This server is too old to check a policy before it is saved."}
          Saving replaces the firewall rules of the whole tailnet right away, for
          every machine.
        </p>
        {#if overview.open}
          <p class="mt-2 flex items-start gap-2 text-error">
            <TriangleAlert class="mt-0.5 size-4 shrink-0" />
            It has neither acls nor grants, so every machine will be able to reach
            every other one.
          </p>
        {/if}
      </div>
      {#key draft}
        <PolicyDiff
          before={base.policy ?? ""}
          after={draft}
          label="Changes to the policy"
        />
      {/key}
    {/if}

    <!-- stays alive during the review, so going back keeps the undo history -->
    <div class={[stage === "review" && "hidden"]}>
      <PolicyEditor
        text={draft}
        {readOnly}
        onchange={changed}
        onready={handle => (editor = handle)}
      />
    </div>
  </section>

  {#if stage === "edit"}
    <section
      class="min-w-0 rounded-box border border-base-300 bg-base-100 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto"
      aria-label="Overview of the policy"
    >
      <header class="border-b border-base-300 px-4 py-3">
        <h2 class="text-sm font-semibold">At a glance</h2>
        <p class="text-xs text-base-content/70">
          {overview.problems.length
            ? "Parts are missing because the text has a syntax error."
            : "Read from the text. Select an entry to find it there."}
        </p>
      </header>
      <PolicyOverview
        {overview}
        onshow={show}
        onadd={readOnly ? undefined : what => (adding = what)}
      />
    </section>
  {/if}
</div>

{#if !readOnly}
  <AddDialog
    what={adding}
    text={draft}
    {overview}
    {people}
    onclose={() => (adding = null)}
    onadd={add}
  />
{/if}
