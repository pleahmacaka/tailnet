import {
  type Node,
  type ParseError,
  parseTree,
  printParseErrorCode
} from "jsonc-parser"

/** Where something stands in the policy text. */
export interface Span {
  from: number
  to: number
}

export interface NamedList extends Span {
  name: string
  entries: string[]
}

export interface NamedValue extends Span {
  name: string
  value: string
}

export interface PolicyRule extends Span {
  kind: "acl" | "grant" | "ssh"
  action: string
  sources: string[]
  destinations: string[]
  /** Everything else the rule says, such as `proto tcp` or `as root`. */
  details: string[]
}

export interface PolicyTest extends Span {
  kind: "network" | "ssh"
  source: string
  accept: string[]
  deny: string[]
  /** SSH logins that need a fresh sign-in. */
  check: string[]
  details: string[]
}

export interface SyntaxProblem extends Span {
  message: string
}

export interface PolicyOverview {
  problems: SyntaxProblem[]
  groups: NamedList[]
  tagOwners: NamedList[]
  hosts: NamedValue[]
  rules: PolicyRule[]
  ssh: PolicyRule[]
  approvers: NamedList[]
  attributes: NamedList[]
  tests: PolicyTest[]
  /** Top-level sections none of the above covers. */
  others: string[]
  /** Without `acls` and `grants` both servers let everything through. */
  open: boolean
}

const PARSE_OPTIONS = { allowTrailingComma: true, disallowComments: false }

const MESSAGES: Partial<Record<string, string>> = {
  InvalidSymbol: "This is not valid here",
  InvalidNumberFormat: "This is not a number",
  PropertyNameExpected: "Expected a name in double quotes",
  ValueExpected: "Expected a value",
  ColonExpected: "Expected a colon",
  CommaExpected: "Expected a comma",
  CloseBraceExpected: "Expected a closing }",
  CloseBracketExpected: "Expected a closing ]",
  EndOfFileExpected: "Nothing may follow the closing }",
  UnexpectedEndOfComment: "This comment is never closed",
  UnexpectedEndOfString: "This text is missing its closing quote"
}

export function parsePolicy(text: string): {
  root: Node | undefined
  problems: SyntaxProblem[]
} {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, PARSE_OPTIONS)
  const problems = errors.map(({ error, offset, length }) => ({
    from: Math.min(offset, text.length),
    to: Math.min(offset + length, text.length),
    message:
      MESSAGES[printParseErrorCode(error)] ?? "This is not valid in a policy"
  }))

  return { root, problems }
}

const span = (node: Node): Span => ({
  from: node.offset,
  to: node.offset + node.length
})

interface Property extends Span {
  name: string
  value: Node | undefined
}

export function properties(node: Node | undefined): Property[] {
  if (node?.type !== "object") return []

  return (node.children ?? []).map(property => ({
    ...span(property),
    name: String(property.children?.[0]?.value ?? ""),
    value: property.children?.[1]
  }))
}

/** Finds a property by any of its names. Tailscale ignores their case. */
export function property(
  node: Node | undefined,
  ...names: string[]
): Node | undefined {
  return properties(node).find(entry =>
    names.some(name => name.toLowerCase() === entry.name.toLowerCase())
  )?.value
}

function items(node: Node | undefined): Node[] {
  return node?.type === "array" ? (node.children ?? []) : []
}

function describe(node: Node | undefined): string {
  if (!node) return ""
  if (node.type === "array") return items(node).map(describe).join(", ")
  if (node.type === "object") {
    return properties(node)
      .map(entry => `${entry.name}: ${describe(entry.value)}`)
      .join(", ")
  }

  return String(node.value)
}

function strings(node: Node | undefined): string[] {
  if (!node) return []

  return node.type === "array" ? items(node).map(describe) : [describe(node)]
}

function namedLists(node: Node | undefined): NamedList[] {
  return properties(node).map(({ name, value, from, to }) => ({
    name,
    entries: strings(value),
    from,
    to
  }))
}

/** What a rule says beyond the fields shown in their own columns. */
function details(node: Node, labels: Record<string, string>, skip: string[]) {
  return properties(node)
    .filter(entry => !skip.includes(entry.name.toLowerCase()))
    .map(entry => {
      const label = labels[entry.name.toLowerCase()] ?? entry.name

      return `${label} ${describe(entry.value)}`.trim()
    })
}

function rule(
  kind: PolicyRule["kind"],
  node: Node,
  labels: Record<string, string>
): PolicyRule {
  return {
    ...span(node),
    kind,
    action: describe(property(node, "action")) || "accept",
    // `users` and `ports` are the old names of `src` and `dst` in an acl
    sources: strings(
      property(node, "src", ...(kind === "acl" ? ["users"] : []))
    ),
    destinations: strings(
      property(node, "dst", ...(kind === "acl" ? ["ports"] : []))
    ),
    details: details(node, labels, [
      "action",
      "src",
      "dst",
      ...(kind === "acl" ? ["users", "ports"] : [])
    ])
  }
}

const RULE_LABELS = {
  proto: "protocol",
  ip: "ports",
  app: "app",
  via: "through",
  srcposture: "posture"
}

const SSH_LABELS = { users: "as", checkperiod: "check every" }

function test(kind: PolicyTest["kind"], node: Node): PolicyTest {
  return {
    ...span(node),
    kind,
    source: describe(property(node, "src")),
    accept: strings(property(node, "accept", "allow")),
    deny: strings(property(node, "deny")),
    check: strings(property(node, "check")),
    details: details(node, { proto: "protocol", dst: "to" }, [
      "src",
      "accept",
      "allow",
      "deny",
      "check"
    ])
  }
}

const COVERED = new Set([
  "groups",
  "tagowners",
  "hosts",
  "acls",
  "grants",
  "ssh",
  "autoapprovers",
  "nodeattrs",
  "tests",
  "sshtests"
])

/** Reads a policy for people. Works on whatever parses of a broken one. */
export function readPolicy(text: string): PolicyOverview {
  const { root, problems } = parsePolicy(text)
  const approvers = property(root, "autoApprovers")
  const exitNode = property(approvers, "exitNode")
  const acls = property(root, "acls")
  const grants = property(root, "grants")

  return {
    problems,
    groups: namedLists(property(root, "groups")),
    tagOwners: namedLists(property(root, "tagOwners")),
    hosts: properties(property(root, "hosts")).map(entry => ({
      name: entry.name,
      value: describe(entry.value),
      from: entry.from,
      to: entry.to
    })),
    rules: [
      ...items(acls).map(node => rule("acl", node, RULE_LABELS)),
      ...items(grants).map(node => rule("grant", node, RULE_LABELS))
    ],
    ssh: items(property(root, "ssh")).map(node =>
      rule("ssh", node, SSH_LABELS)
    ),
    approvers: [
      ...namedLists(property(approvers, "routes")),
      ...(exitNode
        ? [
            {
              ...span(exitNode),
              name: "Exit nodes",
              entries: strings(exitNode)
            }
          ]
        : [])
    ],
    attributes: items(property(root, "nodeAttrs")).map(node => ({
      ...span(node),
      name: strings(property(node, "target")).join("\n"),
      entries: [
        ...strings(property(node, "attr")),
        ...details(node, {}, ["target", "attr"])
      ]
    })),
    tests: [
      ...items(property(root, "tests")).map(node => test("network", node)),
      ...items(property(root, "sshTests")).map(node => test("ssh", node))
    ],
    others: properties(root)
      .map(entry => entry.name)
      .filter(name => !COVERED.has(name.toLowerCase())),
    open: root?.type === "object" && !acls && !grants
  }
}
