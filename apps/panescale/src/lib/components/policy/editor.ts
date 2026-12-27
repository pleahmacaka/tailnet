import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab
} from "@codemirror/commands"
import { bracketMatching, indentOnInput } from "@codemirror/language"
import {
  type Diagnostic,
  forceLinting,
  linter,
  lintGutter,
  lintKeymap
} from "@codemirror/lint"
import { unifiedMergeView } from "@codemirror/merge"
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search"
import { EditorState } from "@codemirror/state"
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers
} from "@codemirror/view"
import type { TextChange } from "#lib/policy/edits.ts"
import { parsePolicy, type Span } from "#lib/policy/overview.ts"
import { hujson } from "./hujson.ts"
import { theme } from "./theme.ts"

export interface EditorMessage extends Span {
  message: string
}

export interface EditorOptions {
  text: string
  label: string
  /** Id of the hint that says how to leave the editor with the keyboard. */
  describedBy?: string
  readOnly: boolean
  onchange: (text: string) => void
}

export interface PolicyEditorHandle {
  /** Replaces everything, as one step that can be undone. */
  setText(text: string): void
  /** Makes the changes and selects what the first one added. */
  apply(changes: TextChange[]): void
  /** Selects a part of the text and scrolls to it. */
  show(span: Span): void
  /** What the server had to say, on top of the editor's own syntax check. */
  setMessages(messages: EditorMessage[]): void
  destroy(): void
}

const shared = [
  lineNumbers(),
  highlightSpecialChars(),
  EditorView.lineWrapping,
  EditorState.tabSize.of(2),
  hujson,
  theme
]

export function createEditor(
  parent: HTMLElement,
  options: EditorOptions
): PolicyEditorHandle {
  let messages: EditorMessage[] = []

  function diagnostics(view: EditorView): Diagnostic[] {
    const text = view.state.doc.toString()
    const found = [
      ...(text.trim() ? parsePolicy(text).problems : []),
      ...messages
    ]

    return found.map(({ from, to, message }) => ({
      from: Math.min(from, text.length),
      to: Math.min(to, text.length),
      severity: "error",
      message
    }))
  }

  const view = new EditorView({
    parent,
    doc: options.text,
    extensions: [
      shared,
      history(),
      drawSelection(),
      bracketMatching(),
      indentOnInput(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      highlightSelectionMatches(),
      lintGutter(),
      linter(diagnostics, { delay: 400 }),
      // Escape lets the next Tab leave the editor, which is built into the view
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap,
        ...lintKeymap,
        ...(options.readOnly ? [] : [indentWithTab])
      ]),
      EditorState.readOnly.of(options.readOnly),
      EditorView.contentAttributes.of({
        "aria-label": options.label,
        ...(options.describedBy
          ? { "aria-describedby": options.describedBy }
          : {})
      }),
      EditorView.updateListener.of(update => {
        if (!update.docChanged) return
        messages = []
        options.onchange(update.state.doc.toString())
      })
    ]
  })

  function show({ from, to }: Span) {
    const end = view.state.doc.length
    view.dispatch({
      selection: { anchor: Math.min(from, end), head: Math.min(to, end) },
      effects: EditorView.scrollIntoView(Math.min(from, end), { y: "center" })
    })
    view.focus()
    // the editor can be above a long overview on a small screen
    view.dom.scrollIntoView({ block: "nearest" })
  }

  return {
    setText(text) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text }
      })
    },
    apply(changes) {
      view.dispatch({ changes })
      const [first] = changes
      if (first)
        show({ from: first.from, to: first.from + first.insert.length })
    },
    show,
    setMessages(next) {
      messages = next
      forceLinting(view)
    },
    destroy: () => view.destroy()
  }
}

/** Shows what changes between two versions of a policy, read-only. */
export function createDiff(
  parent: HTMLElement,
  options: { before: string; after: string; label: string }
): { destroy(): void } {
  return new EditorView({
    parent,
    doc: options.after,
    extensions: [
      shared,
      unifiedMergeView({
        original: options.before,
        mergeControls: false,
        syntaxHighlightDeletions: false,
        collapseUnchanged: { margin: 3, minSize: 6 }
      }),
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      // without an editable area, only this makes it reachable to scroll
      EditorView.contentAttributes.of({
        tabindex: "0",
        "aria-label": options.label
      })
    ]
  })
}
