import type { Node } from "jsonc-parser"
import { parsePolicy, properties, property } from "./overview.ts"

/** A change to the policy text, in the shape the editor takes. */
export interface TextChange {
  from: number
  to: number
  insert: string
}

export interface NewRule {
  sources: string[]
  destinations: string[]
  protocol?: string
}

export function applyChanges(text: string, changes: TextChange[]): string {
  return [...changes]
    .sort((a, b) => b.from - a.from)
    .reduce(
      (result, change) =>
        result.slice(0, change.from) + change.insert + result.slice(change.to),
      text
    )
}

/** The white space a line starts with. */
function indentAt(text: string, offset: number): string {
  const start = text.lastIndexOf("\n", offset - 1) + 1

  return /^[ \t]*/.exec(text.slice(start, offset))?.[0] ?? ""
}

function startsLine(text: string, offset: number): boolean {
  const start = text.lastIndexOf("\n", offset - 1) + 1

  return start > 0 && !text.slice(start, offset).trim()
}

/** The text with comments blanked out, so offsets stay the same. */
function withoutComments(text: string): string {
  return text.replaceAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, comment =>
    comment.replaceAll(/[^\n]/g, " ")
  )
}

/** Adds one entry behind the last one of a list or an object. */
function append(text: string, container: Node, entry: string): TextChange[] {
  const close = container.offset + container.length - 1
  const last = container.children?.at(-1)

  if (!last) {
    const open = container.offset + 1
    const inner = text.slice(open, close)
    const outer = indentAt(text, container.offset)
    if (container.type === "array" && !entry.includes("{") && !inner.trim()) {
      return [{ from: open, to: close, insert: entry }]
    }

    const line = `\n${outer}  ${entry.replaceAll("\n", `\n${outer}  `)}`

    return inner.includes("\n")
      ? [{ from: open, to: open, insert: line }]
      : [{ from: open, to: close, insert: `${line}\n${outer}` }]
  }

  const end = last.offset + last.length
  const tail = withoutComments(text.slice(end, close))
  const comma = tail.indexOf(",")

  if (!startsLine(text, last.offset)) {
    return [{ from: end, to: end, insert: `, ${entry}` }]
  }

  const indent = indentAt(text, last.offset)
  const line = `\n${indent}${entry.replaceAll("\n", `\n${indent}`)}`
  const settled = comma < 0 ? 0 : comma + 1
  const newline = tail.indexOf("\n", settled)
  // behind the comment on the last entry's line, which belongs to that entry
  const at = newline < 0 ? end + settled : end + newline

  if (at === end) return [{ from: end, to: end, insert: `,${line}` }]

  return comma < 0
    ? [
        { from: end, to: end, insert: "," },
        { from: at, to: at, insert: line }
      ]
    : [{ from: at, to: at, insert: `${line},` }]
}

const quoted = (entries: string[]) =>
  `[${entries.map(entry => JSON.stringify(entry)).join(", ")}]`

/** Adds an entry to `section[name]`, and creates either when missing. */
function addToNamedList(
  text: string,
  section: string,
  name: string,
  entry: string
): TextChange[] | null {
  const { root, problems } = parsePolicy(text)
  if (root?.type !== "object" || problems.length) return null

  const lists = property(root, section)
  if (!lists) {
    return append(
      text,
      root,
      `${JSON.stringify(section)}: {\n  ${JSON.stringify(name)}: ${quoted([entry])}\n}`
    )
  }
  if (lists.type !== "object") return null

  const list = properties(lists).find(candidate => candidate.name === name)
  if (!list) {
    return append(text, lists, `${JSON.stringify(name)}: ${quoted([entry])}`)
  }
  if (list.value?.type !== "array") return null
  if (list.value.children?.some(child => child.value === entry)) return []

  return append(text, list.value, JSON.stringify(entry))
}

/** Null means the text has to be fixed by hand first. */
export function addGroupMember(text: string, group: string, member: string) {
  return addToNamedList(text, "groups", group, member)
}

/** Null means the text has to be fixed by hand first. */
export function addTagOwner(text: string, tag: string, owner: string) {
  return addToNamedList(text, "tagOwners", tag, owner)
}

/** Null means the text has to be fixed by hand first. */
export function addRule(text: string, rule: NewRule): TextChange[] | null {
  const { root, problems } = parsePolicy(text)
  if (root?.type !== "object" || problems.length) return null

  const protocol = rule.protocol
    ? ` "proto": ${JSON.stringify(rule.protocol)},`
    : ""
  const entry = `{ "action": "accept",${protocol} "src": ${quoted(rule.sources)}, "dst": ${quoted(rule.destinations)} }`

  const acls = property(root, "acls")
  if (!acls) return append(text, root, `"acls": [\n  ${entry}\n]`)

  return acls.type === "array" ? append(text, acls, entry) : null
}
