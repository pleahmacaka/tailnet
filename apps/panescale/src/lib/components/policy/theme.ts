import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { EditorView } from "@codemirror/view"
import { tags } from "@lezer/highlight"

const mix = (color: string, percent: number) =>
  `color-mix(in oklch, var(--color-${color}) ${percent}%, transparent)`

/** The app's own colours, so the editor follows its light and dark theme. */
const appearance = EditorView.theme({
  "&": {
    color: "var(--color-base-content)",
    backgroundColor: "var(--color-base-200)",
    fontSize: "0.8125rem"
  },
  "&.cm-focused": { outline: "none" },
  // an outline would run underneath the line numbers
  "&.cm-focused::after": {
    content: "''",
    position: "absolute",
    inset: "0",
    zIndex: "300",
    border: "2px solid var(--color-accent)",
    pointerEvents: "none"
  },
  ".cm-scroller": {
    fontFamily:
      "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
    lineHeight: "1.6",
    overflow: "auto"
  },
  ".cm-content": {
    padding: "0.75rem 0",
    caretColor: "var(--color-accent)"
  },
  ".cm-line": { padding: "0 0.75rem" },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--color-accent)",
    borderLeftWidth: "2px"
  },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    { backgroundColor: mix("primary", 25) },
  ".cm-gutters": {
    color: mix("base-content", 60),
    backgroundColor: "var(--color-base-200)",
    border: "none"
  },
  ".cm-activeLine": { backgroundColor: mix("base-content", 4) },
  ".cm-activeLineGutter": {
    color: "var(--color-base-content)",
    backgroundColor: mix("base-content", 6)
  },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: mix("primary", 25),
    outline: `1px solid ${mix("primary", 60)}`
  },
  "&.cm-focused .cm-nonmatchingBracket": {
    backgroundColor: mix("error", 25)
  },
  ".cm-selectionMatch": { backgroundColor: mix("primary", 15) },
  ".cm-searchMatch": {
    backgroundColor: mix("warning", 25),
    outline: `1px solid ${mix("warning", 60)}`
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: mix("warning", 50)
  },

  ".cm-panels": {
    color: "var(--color-base-content)",
    backgroundColor: "var(--color-base-200)",
    fontFamily: "var(--font-sans)"
  },
  ".cm-panels.cm-panels-top": {
    borderBottom: "1px solid var(--color-base-300)"
  },
  ".cm-panels.cm-panels-bottom": {
    borderTop: "1px solid var(--color-base-300)"
  },
  ".cm-panel.cm-search": { padding: "0.5rem 2rem 0.5rem 0.75rem" },
  ".cm-panel.cm-search label": { fontSize: "0.75rem" },
  ".cm-textfield": {
    color: "inherit",
    backgroundColor: "var(--color-base-100)",
    border: "1px solid var(--color-base-300)",
    borderRadius: "var(--radius-field)",
    fontSize: "0.8125rem"
  },
  ".cm-button": {
    color: "inherit",
    backgroundColor: "var(--color-base-100)",
    backgroundImage: "none",
    border: "1px solid var(--color-base-300)",
    borderRadius: "var(--radius-field)",
    fontSize: "0.75rem",
    "&:active": { backgroundImage: "none" }
  },
  ".cm-panel.cm-search [name=close]": { color: "inherit", fontSize: "1rem" },

  ".cm-tooltip": {
    color: "var(--color-base-content)",
    backgroundColor: "var(--color-base-100)",
    border: "1px solid var(--color-base-300)",
    borderRadius: "var(--radius-field)",
    fontFamily: "var(--font-sans)"
  },
  ".cm-diagnostic-error": { borderLeftColor: "var(--color-error)" },
  ".cm-lintRange-error": {
    backgroundImage: "none",
    textDecoration: "underline wavy var(--color-error)",
    textUnderlineOffset: "3px"
  },

  "&.cm-merge-b .cm-changedLine": { backgroundColor: mix("success", 12) },
  ".cm-deletedChunk": {
    backgroundColor: mix("error", 10),
    padding: "0 0.75rem"
  },
  "&.cm-merge-b .cm-changedText": { background: mix("success", 28) },
  "& .cm-deletedChunk .cm-deletedText": { background: mix("error", 25) },
  // signs as well as colours, for people who cannot tell the two apart
  ".cm-changeGutter": { width: "1.25rem", padding: "0", textAlign: "center" },
  ".cm-changeGutter .cm-changedLineGutter": {
    color: "var(--color-success)",
    background: mix("success", 20),
    "&::before": { content: "'+'" }
  },
  ".cm-changeGutter .cm-deletedLineGutter": {
    color: "var(--color-error)",
    background: mix("error", 18),
    "&::before": { content: "'-'" }
  },
  ".cm-collapsedLines": {
    color: mix("base-content", 75),
    background: "var(--color-base-300)",
    padding: "0.25rem 0.75rem",
    fontFamily: "var(--font-sans)",
    fontSize: "0.75rem"
  }
})

const colours = HighlightStyle.define([
  { tag: tags.propertyName, color: "var(--color-accent)" },
  { tag: tags.string, color: "var(--color-base-content)" },
  { tag: [tags.number, tags.atom], color: "var(--color-warning)" },
  { tag: tags.comment, color: mix("base-content", 65), fontStyle: "italic" },
  { tag: [tags.bracket, tags.punctuation], color: mix("base-content", 75) },
  { tag: tags.invalid, color: "var(--color-error)" }
])

export const theme = [appearance, syntaxHighlighting(colours)]
