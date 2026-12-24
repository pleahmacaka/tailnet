<script lang="ts">
import { untrack } from "svelte"
import type { PolicyEditorHandle } from "./editor.ts"

let {
  text,
  readOnly,
  onchange,
  onready
}: {
  /** Only the first value counts. Later changes go through the handle. */
  text: string
  readOnly: boolean
  onchange: (text: string) => void
  onready: (editor: PolicyEditorHandle) => void
} = $props()

const id = $props.id()

let ready = $state(false)
let editor: PolicyEditorHandle | undefined

function mount(parent: HTMLElement) {
  let gone = false
  const options = untrack(() => ({ text, readOnly }))

  // the editor is most of this page's code, so it loads after the page
  import("./editor.ts").then(({ createEditor }) => {
    if (gone) return
    editor = createEditor(parent, {
      ...options,
      label: "Access control policy",
      describedBy: options.readOnly ? undefined : id,
      onchange
    })
    ready = true
    onready(editor)
  })

  return () => {
    gone = true
    editor?.destroy()
  }
}
</script>

<div class="policy-editor" {@attach mount}>
  {#if !ready}
    <pre
      class="overflow-auto px-4 py-3 font-mono text-[0.8125rem] leading-[1.6] whitespace-pre-wrap">{text}</pre>
  {/if}
</div>
{#if !readOnly}
  <p {id} class="bg-base-200 px-4 py-2 text-xs text-faint">
    <span class="leave">Escape, then Tab leaves the editor</span>
  </p>
{/if}

<style>
.policy-editor :global(.cm-editor),
.policy-editor > pre {
  max-height: max(70vh, 20rem);
}

/* only of use to someone who is in there, but its line stays */
.policy-editor:not(:focus-within) + p .leave {
  visibility: hidden;
}

/* on the content, so the line numbers reach the bottom as well */
.policy-editor :global(.cm-content),
.policy-editor :global(.cm-gutter),
.policy-editor > pre {
  min-height: 20rem;
}
</style>
