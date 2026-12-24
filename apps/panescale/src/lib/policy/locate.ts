import { findNodeAtLocation, type Node } from "jsonc-parser"
import { parsePolicy, property, type Span } from "./overview.ts"

/** One line of a server message, and the place in the policy it is about. */
export interface LocatedMessage {
  message: string
  /** Null when the message names nothing that can be found in the text. */
  at: (Span & { line: number }) | null
}

const lineOf = (text: string, offset: number) =>
  text.slice(0, offset).split("\n").length

function fromLineAndColumn(text: string, message: string): Span | null {
  const match = /\bline (\d+)(?:, col(?:umn)? (\d+))?/i.exec(message)
  if (!match) return null

  const lines = text.split("\n")
  const line = Math.min(Number(match[1]), lines.length)
  const start = lines
    .slice(0, line - 1)
    .reduce((offset, entry) => offset + entry.length + 1, 0)
  const end = start + (lines[line - 1]?.length ?? 0)
  const from = Math.min(start + Number(match[2] ?? 1) - 1, end)

  return { from, to: end }
}

/** Such as `within "/acls/0/src"`, a JSON pointer. */
function fromPointer(root: Node | undefined, message: string): Span | null {
  const pointer = /"((?:\/[^"/]+)+)"/.exec(message)?.[1]
  if (!root || !pointer) return null

  const path = pointer
    .split("/")
    .slice(1)
    .map(key => key.replaceAll("~1", "/").replaceAll("~0", "~"))
    .map(key => (/^\d+$/.test(key) ? Number(key) : key))

  // the part it points at may be missing, so settle for what is around it
  while (path.length) {
    const node = findNodeAtLocation(root, path)
    if (node) return { from: node.offset, to: node.offset + node.length }
    path.pop()
  }

  return null
}

function findText(
  node: Node | undefined,
  matches: (value: string) => boolean
): Node | null {
  if (!node) return null
  if (node.type === "string" && matches(String(node.value))) return node

  for (const child of node.children ?? []) {
    const found = findText(child, matches)
    if (found) return found
  }

  return null
}

const nodeSpan = (node: Node | null): Span | null =>
  node && { from: node.offset, to: node.offset + node.length }

/**
 * Such as `bob@ -> alice@:22: expected ALLOWED, got DENIED`. SSH tests put the
 * login behind the source, and a test that cannot run has no arrow.
 */
function fromTestFailure(root: Node | undefined, message: string): Span | null {
  const match = /^(\S+)(?: \([^)]*\))?(?: -> (\S+?)(?: \([^)]*\))?)?: /.exec(
    message
  )
  const [, source = "", destination] = match ?? []
  if (!source) return null

  const failed = [property(root, "tests"), property(root, "sshTests")]
    .flatMap(list => list?.children ?? [])
    .filter(test => {
      const from = property(test, "src")?.value

      return source === from || source.startsWith(`${from}/`)
    })
  const place = failed
    .map(test => findText(test, value => value === destination))
    .find(Boolean)

  return nodeSpan(place ?? property(failed[0], "src") ?? null)
}

/** Such as `group not defined in policy: "group:nope"`. */
function fromQuotedName(root: Node | undefined, message: string): Span | null {
  for (const [, name] of message.matchAll(/"([^"]+)"/g)) {
    const found =
      findText(root, value => value === name) ??
      // a destination carries its ports, such as `db:5432`
      findText(root, value => value.startsWith(`${name}:`))
    if (found) return nodeSpan(found)
  }

  return null
}

const PREFIX =
  /^(?:setting policy: |parsing policy: |parsing HuJSON: |parsing policy from bytes: |hujson: |json: )+/

/**
 * Splits what the server says about a policy into lines, and finds the place
 * each one is about.
 */
export function locateMessages(
  text: string,
  message: string
): LocatedMessage[] {
  const { root } = parsePolicy(text)
  const lines = message
    .split("\n")
    .map(line => line.trim().replace(PREFIX, ""))
    .filter(line => line && line !== "multiple errors:")

  return lines.map(line => {
    const span =
      fromLineAndColumn(text, line) ??
      fromPointer(root, line) ??
      fromTestFailure(root, line) ??
      fromQuotedName(root, line)

    return {
      // the place is shown next to the message
      message: line.replace(/^line \d+, column \d+: /, ""),
      at: span && { ...span, line: lineOf(text, span.from) }
    }
  })
}
