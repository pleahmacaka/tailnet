import { Chunk } from "@codemirror/merge"
import { Text } from "@codemirror/state"

export interface LineChange {
  /** Line number in the new file, or in the old one for a removed line. */
  line: number
  kind: "added" | "removed"
  text: string
}

/** Values that must not leave the server, even on a line that changes. */
const SECRET =
  /((?:secret|password|pass|token|api_?key|private_?key)["']?\s*:\s*)("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s"',}][^,}]*)/gi

const toText = (source: string) => Text.of(source.split(/\r?\n/))

function linesBetween(
  text: Text,
  from: number,
  to: number,
  kind: LineChange["kind"]
): LineChange[] {
  const lines: LineChange[] = []
  for (let position = from; position < to; ) {
    const line = text.lineAt(Math.min(position, text.length))
    lines.push({
      line: line.number,
      kind,
      text: line.text.replace(SECRET, "$1(hidden)")
    })
    position = line.to + 1
  }

  return lines
}

/**
 * The lines a change touches and nothing around them, because the lines around
 * them can hold secrets. A list written on one line can share it with one, so
 * those values are hidden.
 */
export function changedLines(before: string, after: string): LineChange[] {
  const old = toText(before)
  const next = toText(after)

  return Chunk.build(old, next).flatMap(chunk => [
    ...linesBetween(old, chunk.fromA, chunk.toA, "removed"),
    ...linesBetween(next, chunk.fromB, chunk.toB, "added")
  ])
}
