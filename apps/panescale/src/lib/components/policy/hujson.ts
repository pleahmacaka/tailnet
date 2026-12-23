import { StreamLanguage } from "@codemirror/language"

interface State {
  inComment: boolean
  depth: number
}

/** JSON with comments and trailing commas, the format of policy files. */
export const hujson = StreamLanguage.define<State>({
  name: "hujson",
  startState: () => ({ inComment: false, depth: 0 }),

  token(stream, state) {
    if (state.inComment || stream.match("/*")) {
      state.inComment = !stream.match(/^.*?\*\//)
      if (state.inComment) stream.skipToEnd()

      return "comment"
    }
    if (stream.eatSpace()) return null
    if (stream.match("//")) {
      stream.skipToEnd()

      return "comment"
    }

    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return stream.match(/^\s*:/, false) ? "propertyName" : "string"
    }
    if (stream.match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) return "number"
    if (stream.match(/^(?:true|false|null)\b/)) return "atom"

    if (stream.eat(/[{[]/)) {
      state.depth += 1

      return "bracket"
    }
    if (stream.eat(/[}\]]/)) {
      state.depth = Math.max(state.depth - 1, 0)

      return "bracket"
    }
    if (stream.eat(/[,:]/)) return "punctuation"

    stream.next()

    return "invalid"
  },

  indent(state, textAfter, context) {
    const closing = /^\s*[}\]]/.test(textAfter)

    return Math.max(state.depth - (closing ? 1 : 0), 0) * context.unit
  },

  languageData: {
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    indentOnInput: /^\s*[}\]]$/
  }
})
