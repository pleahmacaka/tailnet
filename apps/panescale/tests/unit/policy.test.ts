import { describe, expect, test } from "bun:test"
import {
  addGroupMember,
  addRule,
  addTagOwner,
  applyChanges,
  type TextChange
} from "#lib/policy/edits.ts"
import { locateMessages } from "#lib/policy/locate.ts"
import { parsePolicy, readPolicy } from "#lib/policy/overview.ts"
import { TEMPLATES } from "#lib/policy/templates.ts"

const POLICY = `{
  // people
  "groups": {
    "group:admin": ["alice@", "bob@"], // two of them
    "group:ops": [
      "carol@", // on call
    ],
  },
  "tagOwners": { "tag:db": ["group:admin"] },
  "hosts": { "nas": "192.168.1.10" },
  "acls": [
    // admins first
    { "action": "accept", "src": ["group:admin"], "dst": ["*:*"] },
    { "action": "accept", "proto": "tcp", "src": ["group:ops"], "dst": ["tag:db:5432", "nas:445"] }
  ],
  "grants": [
    { "src": ["group:ops"], "dst": ["tag:db"], "ip": ["tcp:22", "icmp:*"], "via": ["tag:relay"] },
  ],
  "ssh": [
    { "action": "check", "src": ["group:admin"], "dst": ["tag:db"], "users": ["root", "autogroup:nonroot"], "checkPeriod": "12h" },
  ],
  "autoApprovers": {
    "routes": { "10.0.0.0/8": ["group:admin"] },
    "exitNode": ["tag:db"],
  },
  "nodeAttrs": [{ "target": ["*"], "attr": ["funnel"] }],
  "tests": [
    { "src": "carol@", "accept": ["tag:db:5432"], "deny": ["tag:db:22"] },
  ],
  "sshTests": [{ "src": "alice@", "dst": ["tag:db"], "accept": ["root"] }],
  "randomizeClientPort": true,
}
`

const at = (snippet: string) => POLICY.indexOf(snippet)

describe("readPolicy", () => {
  const overview = readPolicy(POLICY)

  test("reads comments and trailing commas without complaint", () => {
    expect(overview.problems).toEqual([])
    expect(overview.open).toBe(false)
    expect(overview.others).toEqual(["randomizeClientPort"])
  })

  test("lists names and what they stand for", () => {
    expect(overview.groups).toMatchObject([
      { name: "group:admin", entries: ["alice@", "bob@"] },
      { name: "group:ops", entries: ["carol@"] }
    ])
    expect(overview.tagOwners).toMatchObject([
      { name: "tag:db", entries: ["group:admin"] }
    ])
    expect(overview.hosts).toMatchObject([
      { name: "nas", value: "192.168.1.10" }
    ])
    expect(overview.approvers).toMatchObject([
      { name: "10.0.0.0/8", entries: ["group:admin"] },
      { name: "Exit nodes", entries: ["tag:db"] }
    ])
    expect(overview.attributes).toMatchObject([
      { name: "*", entries: ["funnel"] }
    ])
  })

  test("reads acls and grants as rules, with where they are", () => {
    expect(overview.rules).toMatchObject([
      { kind: "acl", sources: ["group:admin"], destinations: ["*:*"] },
      {
        kind: "acl",
        destinations: ["tag:db:5432", "nas:445"],
        details: ["protocol tcp"]
      },
      {
        kind: "grant",
        action: "accept",
        details: ["ports tcp:22, icmp:*", "through tag:relay"]
      }
    ])
    expect(overview.rules[0]?.from).toBe(
      at(`{ "action": "accept", "src": ["group:admin"]`)
    )
    expect(overview.ssh).toMatchObject([
      {
        action: "check",
        details: ["as root, autogroup:nonroot", "check every 12h"]
      }
    ])
  })

  test("reads both kinds of tests", () => {
    expect(overview.tests).toMatchObject([
      { kind: "network", source: "carol@", deny: ["tag:db:22"] },
      {
        kind: "ssh",
        source: "alice@",
        accept: ["root"],
        details: ["to tag:db"]
      }
    ])
  })

  test("knows when nothing restricts traffic", () => {
    expect(readPolicy("{}").open).toBe(true)
    expect(readPolicy(`{ "acls": [] }`).open).toBe(false)
    expect(readPolicy(`{ "ACLs": [] }`).open).toBe(false)
  })

  test("still reads what it can of a broken policy", () => {
    const broken = readPolicy(
      POLICY.replace(`["alice@", "bob@"],`, `["alice@"`)
    )

    expect(broken.problems[0]?.message).toStartWith("Expected")
    expect(broken.groups[0]?.entries).toContain("alice@")
    expect(broken.hosts).toHaveLength(1)
    expect(readPolicy("").problems).toHaveLength(1)
  })
})

describe("locateMessages", () => {
  const place = (message: string, text = POLICY) => {
    const [first] = locateMessages(text, message)

    return first?.at && [first.at.line, text.slice(first.at.from, first.at.to)]
  }

  // every message below was printed by Headscale 0.29.9
  test("uses the line and column of a syntax error", () => {
    const [first] = locateMessages(
      `{\n  "acls": [\n    { "src": ["*"] "dst": [] }\n`,
      `parsing policy: parsing HuJSON: hujson: line 3, column 20: invalid character '"' after object value (expecting ',' or '}')`
    )

    expect(first?.message).toBe(
      `invalid character '"' after object value (expecting ',' or '}')`
    )
    expect(first?.at?.line).toBe(3)
  })

  test("follows a JSON pointer", () => {
    expect(
      place(
        `parsing policy: parsing policy from bytes: json: cannot unmarshal JSON string into Go v2.Action within "/acls/1/action": action="deny" is not supported: invalid ACL action`
      )
    ).toEqual([14, `"accept"`])
    expect(
      place(`json: cannot unmarshal within "/autoApprovers/routes/10.0.0.0~18"`)
    ).toEqual([23, `["group:admin"]`])
  })

  test("finds the name a message quotes", () => {
    expect(
      place(`parsing policy: group not defined in policy: "group:ops"`)
    ).toEqual([5, `"group:ops"`])
    expect(place(`host not defined in policy: "nas"`)).toEqual([10, `"nas"`])
    expect(
      place(
        `tag not found: "tag:web"`,
        `{ "acls": [{ "dst": ["tag:web:80"] }] }`
      )
    ).toEqual([1, `"tag:web:80"`])
  })

  test("points at the test that failed", () => {
    const messages = locateMessages(
      POLICY,
      "test(s) failed:\ncarol@ -> tag:db:22: expected DENIED, got ALLOWED\nalice@/root -> tag:db: expected ALLOWED, got DENIED"
    )

    expect(messages.map(entry => entry.at?.line)).toEqual([undefined, 28, 30])
  })

  test("splits several errors and leaves unknown ones without a place", () => {
    const messages = locateMessages(
      POLICY,
      `parsing policy: multiple errors:\n\tsrc=tag not found: "tag:zz"\n\tdst="tag:db": tag not found: "tag:db"`
    )

    expect(messages).toHaveLength(2)
    expect(messages[0]?.at).toBeNull()
    expect(messages[1]?.at?.line).toBe(9)
  })
})

describe("edits", () => {
  const apply = (changes: TextChange[] | null, text = POLICY) => {
    const next = applyChanges(text, changes ?? [])
    expect(parsePolicy(next).problems).toEqual([])

    return next
  }

  test("adds a member to a one-line group", () => {
    expect(apply(addGroupMember(POLICY, "group:admin", "dave@"))).toContain(
      `"group:admin": ["alice@", "bob@", "dave@"], // two of them`
    )
  })

  test("adds a member below the last one and its comment", () => {
    expect(apply(addGroupMember(POLICY, "group:ops", "dave@"))).toContain(
      `      "carol@", // on call\n      "dave@",\n    ],`
    )
  })

  test("creates a group and a section when missing", () => {
    expect(apply(addGroupMember(POLICY, "group:new", "dave@"))).toContain(
      `    ],\n    "group:new": ["dave@"],\n  },`
    )
    expect(apply(addTagOwner(POLICY, "tag:web", "bob@"))).toContain(
      `"tagOwners": { "tag:db": ["group:admin"], "tag:web": ["bob@"] },`
    )
    expect(apply(addTagOwner("{}", "tag:web", "bob@"), "{}")).toBe(
      `{\n  "tagOwners": {\n    "tag:web": ["bob@"]\n  }\n}`
    )
  })

  test("leaves the text alone when the entry is already there", () => {
    expect(addGroupMember(POLICY, "group:admin", "bob@")).toEqual([])
  })

  test("adds a rule after the last one", () => {
    const next = apply(
      addRule(POLICY, {
        sources: ["group:ops"],
        destinations: ["tag:db:22", "nas:22"],
        protocol: "tcp"
      })
    )

    expect(next).toContain(
      `"nas:445"] },\n    { "action": "accept", "proto": "tcp", "src": ["group:ops"], "dst": ["tag:db:22", "nas:22"] }\n  ],`
    )
    expect(readPolicy(next).rules).toHaveLength(4)
  })

  test("adds rules to an empty list and to no list", () => {
    const rule = { sources: ["*"], destinations: ["*:*"] }

    expect(
      readPolicy(
        apply(addRule(`{\n  "acls": []\n}\n`, rule), `{\n  "acls": []\n}\n`)
      ).rules
    ).toHaveLength(1)
    expect(readPolicy(apply(addRule("{}", rule), "{}")).rules).toHaveLength(1)
  })

  test("does not touch a policy that does not parse", () => {
    expect(addRule(`{ "acls": [`, { sources: [], destinations: [] })).toBeNull()
    expect(addTagOwner(`{ "tagOwners": [] }`, "tag:a", "b@")).toBeNull()
  })

  test("works on every template", () => {
    for (const { policy } of TEMPLATES) {
      expect(readPolicy(policy).problems).toEqual([])

      const group = addGroupMember(policy, "group:admin", "alice@")
      expect(readPolicy(apply(group, policy)).groups).toMatchObject([
        { name: "group:admin", entries: ["alice@"] }
      ])
      expect(apply(group, policy)).toContain('// "group:admin"')
    }
  })
})
