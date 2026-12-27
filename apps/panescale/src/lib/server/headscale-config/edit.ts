import {
  type Document,
  isCollection,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  type Pair,
  parseDocument,
  stringify,
  type YAMLMap,
  type YAMLSeq
} from "yaml"
import { FormError } from "#lib/server/errors.ts"

export type ConfigValue =
  | string
  | number
  | boolean
  | string[]
  | Record<string, string[]>
  | Record<string, string>[]

interface Splice {
  from: number
  to: number
  insert: string
}

type BlockPair = Pair & { srcToken?: { sep?: SourceToken[] } }

interface SourceToken {
  type: string
  offset: number
  source: string
}

function parseConfig(source: string): Document {
  const lines = new LineCounter()
  const doc = parseDocument(source, {
    keepSourceTokens: true,
    merge: true,
    prettyErrors: false,
    lineCounter: lines
  })
  const [problem] = doc.errors
  if (problem) {
    const { line } = lines.linePos(problem.pos[0])
    // the message can quote the file, and that may be the line with a secret
    throw new FormError(
      `The config file is not valid YAML. The problem is on line ${line}: ${problem.code.toLowerCase().replaceAll("_", " ")}.`
    )
  }

  return doc
}

/** Headscale looks keys up without regard to case, so this does too. */
function lowerKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(lowerKeys)
  if (value === null || typeof value !== "object") return value

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key.toLowerCase(),
      lowerKeys(entry)
    ])
  )
}

/** The config as plain data, with every key in lower case. */
export function readConfig(source: string): Record<string, unknown> {
  const doc = parseConfig(source)
  let data: unknown
  try {
    data = lowerKeys(doc.toJS())
  } catch {
    throw new FormError("The config file uses a YAML alias that is not defined")
  }

  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {}
}

export function getIn(data: unknown, path: string[]): unknown {
  let value = data
  for (const key of path) {
    if (value === null || typeof value !== "object") return undefined
    value = (value as Record<string, unknown>)[key]
  }

  return value
}

/** Compares as data: the order of a map's keys does not matter. */
export function same(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (left === null || right === null) return false
  if (typeof left !== "object" || typeof right !== "object") return false
  if (Array.isArray(left) !== Array.isArray(right)) return false

  const a = left as Record<string, unknown>
  const b = right as Record<string, unknown>
  const keys = Object.keys(a)

  return (
    keys.length === Object.keys(b).length &&
    keys.every(key => key in b && same(a[key], b[key]))
  )
}

function withChange(data: unknown, path: string[], value: unknown): unknown {
  const [key, ...rest] = path
  if (key === undefined) return value

  const map = {
    ...(data && typeof data === "object" ? data : {})
  } as Record<string, unknown>
  const next = rest.length ? withChange(map[key], rest, value) : value
  if (next === undefined) delete map[key]
  else map[key] = next

  return map
}

const lineStart = (source: string, offset: number) =>
  source.lastIndexOf("\n", offset - 1) + 1

/** The offset just past the line break that ends this line. */
function lineEnd(source: string, offset: number): number {
  const end = source.indexOf("\n", offset)

  return end < 0 ? source.length : end + 1
}

const eol = (source: string) => (source.includes("\r\n") ? "\r\n" : "\n")

function splice(source: string, edits: Splice[]): string {
  return [...edits]
    .sort((a, b) => b.from - a.from || b.to - a.to)
    .reduce(
      (text, edit) =>
        text.slice(0, edit.from) + edit.insert + text.slice(edit.to),
      source
    )
}

/** Where the node's own text ends, before any trailing comment. */
function contentEnd(node: unknown): number | null {
  if (isCollection(node) && !node.flow && node.items.length) {
    const last = node.items[node.items.length - 1]
    if (isMap(node)) {
      const pair = last as Pair

      return contentEnd(pair.value) ?? contentEnd(pair.key)
    }

    return contentEnd(last)
  }

  return (node as { range?: number[] | null } | null)?.range?.[1] ?? null
}

function keyOffset(pair: Pair): number {
  return (pair.key as { range?: number[] | null }).range?.[0] ?? 0
}

function pairEnd(source: string, pair: Pair): number {
  return lineEnd(source, contentEnd(pair.value) ?? keyOffset(pair))
}

/** Just past the colon, where an inline value begins. */
function afterColon(pair: BlockPair): number {
  const colon = pair.srcToken?.sep?.find(
    token => token.type === "map-value-ind"
  )
  if (!colon) throw new FormError(CANNOT_EDIT)

  return colon.offset + 1
}

const CANNOT_EDIT =
  "PaneScale cannot change this part of the config file safely. Edit it by hand instead."

function render(value: unknown, indent: string, newline: string): string {
  return stringify(value, { lineWidth: 0 })
    .trimEnd()
    .split("\n")
    .map(line => indent + line + newline)
    .join("")
}

function renderInline(value: unknown): string {
  return stringify(value, {
    collectionStyle: "flow",
    flowCollectionPadding: false,
    lineWidth: 0
  }).trimEnd()
}

const isEmpty = (value: unknown) =>
  value !== null && typeof value === "object" && !Object.keys(value).length

/** Which entries of `left` and `right` pair up when both keep their order. */
function commonEntries(left: string[], right: string[]): [number, number][] {
  const lengths = Array.from({ length: left.length + 1 }, () =>
    new Array<number>(right.length + 1).fill(0)
  )
  const at = (i: number, j: number) => lengths[i]?.[j] ?? 0

  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      const row = lengths[i]
      if (!row) continue
      row[j] =
        left[i] === right[j]
          ? at(i + 1, j + 1) + 1
          : Math.max(at(i + 1, j), at(i, j + 1))
    }
  }

  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      pairs.push([i, j])
      i += 1
      j += 1
    } else if (at(i + 1, j) >= at(i, j + 1)) i += 1
    else j += 1
  }

  return pairs
}

/**
 * Changes a list one line at a time, so entries that stay keep their comments
 * and entries that move take theirs along.
 */
function spliceSequence(
  source: string,
  seq: YAMLSeq,
  values: unknown[]
): Splice[] | null {
  const tokens = (seq.srcToken as { items?: { start: SourceToken[] }[] })?.items
  const items = seq.items.map((item, index) => {
    const dash = tokens?.[index]?.start.find(
      token => token.type === "seq-item-ind"
    )?.offset
    const end = contentEnd(item)
    if (dash === undefined || end === null) return null

    const from = lineStart(source, dash)
    const indent = source.slice(from, dash)
    if (indent.trim()) return null

    const data = (item as { toJSON(): unknown }).toJSON()

    return { from, to: lineEnd(source, end), indent, key: JSON.stringify(data) }
  })
  const known = items.filter(item => item !== null)
  const [first] = known
  if (!first || known.length !== items.length) return null

  const wanted = values.map(value => JSON.stringify(value))
  const kept = commonEntries(
    known.map(item => item.key),
    wanted
  )
  const keptOld = new Set(kept.map(([old]) => old))
  const keptNew = new Map(kept.map(([old, index]) => [index, old]))

  const edits: Splice[] = known.flatMap((item, index) =>
    keptOld.has(index) ? [] : [{ from: item.from, to: item.to, insert: "" }]
  )

  let position = first.from
  const inserts = new Map<number, string>()
  for (const [index, value] of values.entries()) {
    const old = known[keptNew.get(index) ?? -1]
    if (old) {
      position = old.to
      continue
    }

    const moved = known.find(item => item.key === wanted[index])
    const text = moved
      ? source.slice(moved.from, moved.to)
      : render([value], first.indent, eol(source))
    inserts.set(position, (inserts.get(position) ?? "") + text)
  }

  for (const [from, insert] of inserts) edits.push({ from, to: from, insert })

  return edits
}

/** Takes every entry out of a block list or map, and keeps loose comments. */
function emptyCollection(
  source: string,
  pair: BlockPair,
  value: unknown
): Splice[] | null {
  const node = pair.value
  if (isMap(node)) {
    return [
      {
        from: afterColon(pair),
        to: afterColon(pair),
        insert: ` ${renderInline(value)}`
      },
      ...node.items.map(item => ({
        from: lineStart(source, keyOffset(item)),
        to: pairEnd(source, item),
        insert: ""
      }))
    ]
  }

  const removals = isSeq(node) ? spliceSequence(source, node, []) : null

  return (
    removals && [
      {
        from: afterColon(pair),
        to: afterColon(pair),
        insert: ` ${renderInline(value)}`
      },
      ...removals
    ]
  )
}

function replaceValue(
  source: string,
  pair: BlockPair,
  value: unknown,
  indent: number
): Splice[] {
  const node = pair.value
  const block = isCollection(node) && !node.flow && node.items.length > 0

  if (block && isEmpty(value)) {
    const edits = emptyCollection(source, pair, value)
    if (edits) return edits
  }

  if (block && isSeq(node) && Array.isArray(value)) {
    const edits = spliceSequence(source, node, value)
    if (edits) return edits
  }

  const colon = afterColon(pair)
  const end = contentEnd(node) ?? colon
  const from = Math.min(colon, end)

  const inline =
    value === null ||
    typeof value !== "object" ||
    isEmpty(value) ||
    (isCollection(node) && node.flow && node.items.length > 0)

  if (inline) {
    const start = (node as { range?: number[] | null } | null)?.range?.[0]
    const quoted =
      isScalar(node) &&
      typeof value === "string" &&
      (node.type === "QUOTE_DOUBLE" || node.type === "QUOTE_SINGLE")
    const text = quoted
      ? stringify(value, { defaultStringType: node.type, lineWidth: 0 }).trim()
      : renderInline(value)

    // a missing value has an empty range right behind the colon
    return block || start === undefined || start === end
      ? [{ from, to: Math.max(end, from), insert: ` ${text}` }]
      : [{ from: start, to: end, insert: text }]
  }

  // the comment behind the old inline value stays on the key's line
  const rest = lineEnd(source, end)
  const body = render(value, " ".repeat(indent + 2), eol(source))
  const old = source.slice(from, end).trim()

  return [
    { from, to: old ? end : from, insert: "" },
    { from: rest, to: rest, insert: body }
  ]
}

/** The end of a block, including comments indented as part of it. */
function blockEnd(source: string, offset: number, indent: number): number {
  let end = offset
  while (end < source.length) {
    const next = lineEnd(source, end)
    const line = source.slice(end, next)
    const comment = /^(\s*)#/.exec(line)
    if (!comment || (comment[1]?.length ?? 0) <= indent) break
    end = next
  }

  return end
}

const nest = (path: string[], value: unknown): unknown =>
  path.reduceRight<unknown>((inner, key) => ({ [key]: inner }), value)

function planChange(
  source: string,
  doc: Document,
  path: string[],
  value: unknown
): Splice[] {
  const newline = eol(source)
  const root = doc.contents

  if (root === null || (isScalar(root) && root.value === null)) {
    if (value === undefined) return []

    return [
      {
        from: source.length,
        to: source.length,
        insert: render(nest(path, value), "", newline)
      }
    ]
  }
  if (!isMap(root) || root.flow) throw new FormError(CANNOT_EDIT)

  let map: YAMLMap = root
  for (let depth = 0; depth < path.length; depth += 1) {
    const pair = (map.items as Pair[]).find(
      item =>
        isScalar(item.key) &&
        String(item.key.value).toLowerCase() === path[depth]
    ) as BlockPair | undefined
    const rest = path.slice(depth + 1)
    const first = map.items[0] as Pair | undefined
    const start = first ? keyOffset(first) : 0
    const indent = start - lineStart(source, start)

    if (!pair) {
      if (value === undefined) return []

      const last = map.items[map.items.length - 1] as Pair
      const at =
        map === root
          ? source.length
          : blockEnd(source, pairEnd(source, last), indent)

      return [
        {
          from: at,
          to: at,
          insert:
            (map === root ? newline : "") +
            render(nest(path.slice(depth), value), " ".repeat(indent), newline)
        }
      ]
    }

    const node = pair.value
    if (!rest.length) {
      if (value !== undefined) {
        return replaceValue(source, pair, value, indent)
      }

      const from = lineStart(source, keyOffset(pair))

      return map.items.length === 1 && map !== root
        ? planChange(source, doc, path.slice(0, depth), {})
        : [{ from, to: pairEnd(source, pair), insert: "" }]
    }

    if (isMap(node) && !node.flow) {
      map = node
      continue
    }

    if (value === undefined) {
      const current = node ? (node as { toJSON(): unknown }).toJSON() : null
      if (getIn(current, rest) === undefined) return []
    }

    const empty = !node || (isScalar(node) && node.value === null)
    if (empty) {
      const at = blockEnd(source, pairEnd(source, pair), indent)

      return [
        {
          from: at,
          to: at,
          insert: render(nest(rest, value), " ".repeat(indent + 2), newline)
        }
      ]
    }

    // a flow map such as `{ global: [1.1.1.1] }` is written anew as a whole
    if (!isMap(node)) throw new FormError(CANNOT_EDIT)

    return replaceValue(
      source,
      pair,
      withChange(node.toJSON(), rest, value),
      indent
    )
  }

  return []
}

/**
 * Sets one value in the config text, or removes it when `value` is undefined.
 *
 * The `yaml` package prints a whole document in its own style, which moves
 * comments and drops blank lines. So its parser is only used to find where
 * things are, and the change is made in the text: everything else stays byte
 * for byte. The result is parsed again before it is trusted.
 */
export function setIn(
  text: string,
  path: string[],
  value: ConfigValue | undefined
): string {
  const source = text === "" || text.endsWith("\n") ? text : text + eol(text)
  const doc = parseConfig(source)
  const before = readConfig(source)
  const current = getIn(before, path)
  if (same(current, value)) return text

  const map = isMap(doc.getIn(path)) && value && !Array.isArray(value)
  if (map && typeof value === "object" && !isEmpty(value)) {
    const keys = new Set([
      ...Object.keys((current ?? {}) as object),
      ...Object.keys(value)
    ])

    return [...keys].reduce(
      (next, key) =>
        setIn(next, [...path, key], (value as Record<string, string[]>)[key]),
      source
    )
  }

  const next = splice(source, planChange(source, doc, path, value))
  if (!same(readConfig(next), withChange(before, path, value))) {
    throw new FormError(CANNOT_EDIT)
  }

  return next
}
