import { describe, expect, test } from "bun:test"
import { getIn, readConfig, setIn } from "#lib/server/headscale-config/edit.ts"

const CONFIG = `---
# the public address
server_url: https://hs.example.com   # behind a proxy

prefixes:
  v4: "100.64.0.0/10"


dns:
  # Whether to use MagicDNS
  magic_dns: true

  base_domain: tail.example.net
  nameservers:
    global:
      # Cloudflare
      - 1.1.1.1 # primary
      - 1.0.0.1
      - 8.8.8.8 # google

      # NextDNS
      # - https://dns.nextdns.io/abc123

    # Split DNS, a map of domains
    split: {}
      # foo.bar.com:
      #   - 1.1.1.1

  search_domains: [] # none yet

  extra_records:
    - name: "grafana.tail.example.net" # dashboards
      type: "A"
      value: "100.64.0.3"
    - { name: "db.tail.example.net", type: "A", value: "100.64.0.4" }

# Unix socket used for the CLI
unix_socket: /var/run/headscale/headscale.sock
oidc:
# tuning:
#   later: 1
`

/** Lines only in the old text, then lines only in the new one. */
function changed(before: string, after: string) {
  const old = before.split("\n")
  const next = after.split("\n")

  return {
    removed: old.filter(line => !next.includes(line)),
    added: next.filter(line => !old.includes(line))
  }
}

describe("setIn", () => {
  test("replaces a scalar and nothing else", () => {
    const next = setIn(CONFIG, ["dns", "base_domain"], "corp.example.net")

    expect(next).toBe(
      CONFIG.replace("tail.example.net\n  name", "corp.example.net\n  name")
    )
  })

  test("keeps the quotes and the comment around a scalar", () => {
    expect(setIn(CONFIG, ["prefixes", "v4"], "100.64.0.0/16")).toContain(
      '  v4: "100.64.0.0/16"\n\n\ndns:'
    )
    expect(setIn(CONFIG, ["server_url"], "https://a.example.com")).toContain(
      "server_url: https://a.example.com   # behind a proxy\n"
    )
  })

  test("returns the very same text when nothing changes", () => {
    expect(setIn(CONFIG, ["dns", "magic_dns"], true)).toBe(CONFIG)
    expect(setIn(CONFIG, ["dns", "nope"], undefined)).toBe(CONFIG)
  })

  test("edits a list line by line", () => {
    const path = ["dns", "nameservers", "global"]
    const next = setIn(CONFIG, path, ["1.1.1.1", "9.9.9.9", "8.8.8.8"])

    expect(changed(CONFIG, next)).toEqual({
      removed: ["      - 1.0.0.1"],
      added: ["      - 9.9.9.9"]
    })
    expect(getIn(readConfig(next), path)).toEqual([
      "1.1.1.1",
      "9.9.9.9",
      "8.8.8.8"
    ])
  })

  test("moves the comment of a list entry with the entry", () => {
    const next = setIn(
      CONFIG,
      ["dns", "nameservers", "global"],
      ["8.8.8.8", "1.1.1.1"]
    )

    expect(next).toContain(
      "      # Cloudflare\n      - 8.8.8.8 # google\n      - 1.1.1.1 # primary\n\n      # NextDNS\n"
    )
  })

  test("empties a list without losing the comments between its entries", () => {
    const next = setIn(CONFIG, ["dns", "nameservers", "global"], [])

    expect(next).toContain(
      "    global: []\n      # Cloudflare\n\n      # NextDNS\n"
    )
    expect(getIn(readConfig(next), ["dns", "nameservers", "global"])).toEqual(
      []
    )
  })

  test("grows an empty inline map into a block", () => {
    const next = setIn(CONFIG, ["dns", "nameservers", "split"], {
      "corp.example.com": ["10.0.0.53", "fd00::53"]
    })

    expect(next).toContain(
      `    split:
      corp.example.com:
        - 10.0.0.53
        - fd00::53
      # foo.bar.com:
      #   - 1.1.1.1
`
    )
  })

  test("adds, changes and removes single split domains", () => {
    const path = ["dns", "nameservers", "split"]
    const two = setIn(CONFIG, path, {
      "a.lan": ["10.0.0.1"],
      "b.lan": ["10.0.0.2"]
    })
    const next = setIn(two, path, {
      "b.lan": ["10.0.0.2", "10.0.0.3"],
      "c.lan": ["10.0.0.4"]
    })

    expect(getIn(readConfig(next), path)).toEqual({
      "b.lan": ["10.0.0.2", "10.0.0.3"],
      "c.lan": ["10.0.0.4"]
    })
    expect(next).toContain("      # foo.bar.com:\n")

    const none = setIn(next, path, {})
    expect(none).toContain("    split: {}\n      # foo.bar.com:")
  })

  test("keeps the comment behind an inline list that becomes a block", () => {
    expect(setIn(CONFIG, ["dns", "search_domains"], ["example.com"])).toContain(
      "  search_domains: # none yet\n    - example.com\n\n  extra_records:"
    )
  })

  test("keeps an inline list inline", () => {
    const next = setIn("a: [x, y] # note\nb: 1\n", ["a"], ["x", "z"])

    expect(next).toBe("a: [x, z] # note\nb: 1\n")
  })

  test("adds and removes records", () => {
    const path = ["dns", "extra_records"]
    const db = { name: "db.tail.example.net", type: "A", value: "100.64.0.4" }
    const wiki = {
      name: "wiki.tail.example.net",
      type: "AAAA",
      value: "fd7a:115c:a1e0::9"
    }
    const next = setIn(CONFIG, path, [db, wiki])

    expect(getIn(readConfig(next), path)).toEqual([db, wiki])
    expect(next).toContain(`  extra_records:
    - { name: "db.tail.example.net", type: "A", value: "100.64.0.4" }
    - name: wiki.tail.example.net
      type: AAAA
      value: fd7a:115c:a1e0::9

# Unix socket`)
  })

  test("adds a missing key to its block", () => {
    const next = setIn(CONFIG, ["dns", "override_local_dns"], false)

    expect(changed(CONFIG, next)).toEqual({
      removed: [],
      added: ["  override_local_dns: false"]
    })
    expect(next).toContain(
      'value: "100.64.0.4" }\n  override_local_dns: false\n\n# Unix socket'
    )
  })

  test("fills a key that has no value", () => {
    const next = setIn(CONFIG, ["oidc", "allowed_domains"], ["example.com"])

    expect(next).toContain(
      "oidc:\n  allowed_domains:\n    - example.com\n# tuning:"
    )
    expect(setIn("a:\nb: 1\n", ["a"], "x")).toBe("a: x\nb: 1\n")
    expect(setIn("a: # why\nb: 1\n", ["a"], ["x"])).toBe(
      "a: # why\n  - x\nb: 1\n"
    )
  })

  test("adds a missing section at the end", () => {
    const next = setIn(
      CONFIG,
      ["node", "ephemeral", "inactivity_timeout"],
      "1h"
    )

    expect(next).toBe(
      `${CONFIG}\nnode:\n  ephemeral:\n    inactivity_timeout: 1h\n`
    )
  })

  test("removes a key with its value", () => {
    const next = setIn(CONFIG, ["dns", "extra_records"], undefined)

    expect(getIn(readConfig(next), ["dns", "extra_records"])).toBeUndefined()
    expect(next).toContain("# none yet\n\n\n# Unix socket")
  })

  test("copes with lists that are not indented, tabs of CRLF and no final newline", () => {
    expect(setIn("a:\n- x\n- y", ["a"], ["x", "z"])).toBe("a:\n- x\n- z\n")
    expect(setIn("a:\r\n  - x\r\nb: 1\r\n", ["a"], ["x", "z"])).toBe(
      "a:\r\n  - x\r\n  - z\r\nb: 1\r\n"
    )
  })

  test("rewrites a flow map as a flow map", () => {
    const next = setIn(
      "dns: { nameservers: { global: [1.1.1.1] } }\n",
      ["dns", "nameservers", "split"],
      { "a.lan": ["10.0.0.1"] }
    )

    expect(readConfig(next)).toEqual({
      dns: {
        nameservers: { global: ["1.1.1.1"], split: { "a.lan": ["10.0.0.1"] } }
      }
    })
  })

  test("quotes what YAML would read as something else", () => {
    for (const value of [
      "on: off",
      "true",
      "123",
      "#x",
      "fd00::",
      "*",
      "- a",
      "a: b"
    ]) {
      const next = setIn(CONFIG, ["dns", "search_domains"], [value])

      expect(getIn(readConfig(next), ["dns", "search_domains"])).toEqual([
        value
      ])
    }
  })

  test("finds keys whatever their case", () => {
    expect(
      setIn("DNS:\n  Magic_DNS: true\n", ["dns", "magic_dns"], false)
    ).toBe("DNS:\n  Magic_DNS: false\n")
  })

  test("starts an empty file", () => {
    expect(setIn("", ["log", "level"], "debug")).toBe("log:\n  level: debug\n")
  })

  test("refuses a file that is not valid YAML", () => {
    expect(() => setIn("a: [1\n", ["a"], "x")).toThrow("not valid YAML")
  })
})
