import { Chunk } from "@codemirror/merge"
import { Text } from "@codemirror/state"
import { readConfig } from "./edit.ts"
import { hideSecrets, secretValues } from "./secrets.ts"

export interface LineChange {
  /** Line number in the new file, or in the old one for a removed line. */
  line: number
  kind: "added" | "removed"
  text: string
}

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
      text: line.text
    })
    position = line.to + 1
  }

  return lines
}

/**
 * The lines a change touches and nothing around them, because the lines around
 * them can hold secrets. A secret on a changed line is hidden.
 */
export function changedLines(before: string, after: string): LineChange[] {
  const old = toText(before)
  const next = toText(after)
  const secrets = [before, after].flatMap(source =>
    secretValues(readConfig(source))
  )

  return Chunk.build(old, next)
    .flatMap(chunk => [
      ...linesBetween(old, chunk.fromA, chunk.toA, "removed"),
      ...linesBetween(next, chunk.fromB, chunk.toB, "added")
    ])
    .map(change => ({ ...change, text: hideSecrets(change.text, secrets) }))
}
