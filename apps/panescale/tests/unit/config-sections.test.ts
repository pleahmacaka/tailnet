import { describe, expect, test } from "bun:test"
import { changedLines } from "#lib/server/headscale-config/changes.ts"
import {
  configProblems,
  newProblems
} from "#lib/server/headscale-config/checks.ts"
import { readConfig } from "#lib/server/headscale-config/edit.ts"
import {
  parseDns,
  parseRecords,
  SECTIONS
} from "#lib/server/headscale-config/sections.ts"
import {
  goDuration,
  longDuration,
  nameserver
} from "#lib/server/headscale-config/values.ts"

const CONFIG = `server_url: https://hs.example.com:8443
derp:
  urls:
    - https://controlplane.tailscale.com/derpmap/default
node:
  ephemeral:
    inactivity_timeout: 30m
dns:
  base_domain: tail.example.net
  nameservers:
    global:
      - 1.1.1.1
    split:
      corp.example.com: [10.0.0.53]
oidc:
  client_secret: hunter2
  allowed_domains: [example.com]
`

const EMPTY_DNS = {
  magicDns: false,
  baseDomain: "",
  overrideLocalDns: false,
  nameservers: [],
  splitDns: [],
  searchDomains: []
}

describe("reading", () => {
  test("fills in what Headscale assumes when a key is missing", () => {
    expect(SECTIONS.dns.read(readConfig(""))).toEqual({
      magicDns: true,
      baseDomain: "",
      overrideLocalDns: true,
      nameservers: [],
      splitDns: [],
      searchDomains: []
    })
    expect(SECTIONS.machines.read(readConfig(""))).toEqual({
      nodeExpiry: "0",
      ephemeralTimeout: "120s"
    })
    expect(SECTIONS.logs.read(readConfig(""))).toEqual({ level: "info" })
  })

  test("reads the DNS settings", () => {
    expect(SECTIONS.dns.read(readConfig(CONFIG))).toEqual({
      magicDns: true,
      baseDomain: "tail.example.net",
      overrideLocalDns: true,
      nameservers: ["1.1.1.1"],
      splitDns: [{ domain: "corp.example.com", nameservers: ["10.0.0.53"] }],
      searchDomains: []
    })
  })

  test("ignores the ephemeral timeout under its old name, as Headscale does", () => {
    const config = readConfig("ephemeral_node_inactivity_timeout: 30m\n")

    expect(SECTIONS.machines.read(config).ephemeralTimeout).toBe("120s")
  })
})

describe("writing", () => {
  test("only touches what changed", () => {
    const current = SECTIONS.dns.read(readConfig(CONFIG))
    const next = SECTIONS.dns.write(
      CONFIG,
      { ...current, searchDomains: ["example.com"], overrideLocalDns: false },
      current
    )

    expect(changedLines(CONFIG, next)).toEqual([
      { line: 15, kind: "added", text: "  override_local_dns: false" },
      { line: 16, kind: "added", text: "  search_domains:" },
      { line: 17, kind: "added", text: "    - example.com" }
    ])
  })

  test("never lists a secret next to a change", () => {
    const current = SECTIONS.signin.read(readConfig(CONFIG))
    const next = SECTIONS.signin.write(
      CONFIG,
      { ...current, allowedDomains: ["example.org"] },
      current
    )

    expect(changedLines(CONFIG, next)).toEqual([
      {
        line: 17,
        kind: "removed",
        text: "  allowed_domains: [example.com]"
      },
      { line: 17, kind: "added", text: "  allowed_domains: [example.org]" }
    ])
  })
})

describe("input", () => {
  test("tidies domains and drops repeated entries", () => {
    expect(
      parseDns({
        ...EMPTY_DNS,
        baseDomain: "Tail.Example.net.",
        nameservers: ["1.1.1.1", " 1.1.1.1 ", ""],
        splitDns: [{ domain: "Corp.lan", nameservers: ["10.0.0.1"] }]
      })
    ).toMatchObject({
      baseDomain: "tail.example.net",
      nameservers: ["1.1.1.1"],
      splitDns: [{ domain: "corp.lan", nameservers: ["10.0.0.1"] }]
    })
  })

  test("refuses what machines could not use", () => {
    const refuse = (input: object, message: string) =>
      expect(() => parseDns({ ...EMPTY_DNS, ...input })).toThrow(message)

    refuse({ nameservers: ["dns.google"] }, "not a nameserver")
    refuse({ baseDomain: "my tailnet" }, "not a domain name")
    refuse(
      { splitDns: [{ domain: "a.lan", nameservers: [] }] },
      "Add a nameserver for a.lan"
    )
    refuse(
      {
        splitDns: [
          { domain: "a.lan", nameservers: ["10.0.0.1"] },
          { domain: "A.lan", nameservers: ["10.0.0.2"] }
        ]
      },
      "listed twice"
    )
  })

  test("accepts every form of nameserver clients understand", () => {
    for (const entry of [
      "1.1.1.1",
      "2606:4700:4700::1111",
      "10.0.0.1:5353",
      "[fd00::1]:53",
      "https://dns.nextdns.io/abc123"
    ]) {
      expect(nameserver(entry)).toBe(entry)
    }
    for (const entry of ["1.1.1", "tls://1.1.1.1", "localhost:53", "::1::"]) {
      expect(() => nameserver(entry)).toThrow("not a nameserver")
    }
  })

  test("gives records the type their address calls for", () => {
    expect(
      parseRecords({
        records: [
          { name: "a.lan", type: "AAAA", value: "100.64.0.1" },
          { name: "b.lan", value: "fd7a:115c:a1e0::1" },
          { name: "c.lan", type: "TXT", value: "kept" }
        ]
      })
    ).toEqual([
      { name: "a.lan", type: "A", value: "100.64.0.1" },
      { name: "b.lan", type: "AAAA", value: "fd7a:115c:a1e0::1" },
      { name: "c.lan", type: "TXT", value: "kept" }
    ])
    expect(() =>
      parseRecords({ records: [{ name: "a.lan", type: "A", value: "b.lan" }] })
    ).toThrow("needs an IPv4 or IPv6 address")
  })

  test("reads durations the way Headscale does", () => {
    const day = 86_400_000

    expect(longDuration("0")).toBe(0)
    expect(longDuration("180d")).toBe(180 * day)
    expect(longDuration("1y2w")).toBe(379 * day)
    expect(longDuration("2w1y")).toBeNull()
    expect(longDuration("1.5d")).toBeNull()
    expect(longDuration("180")).toBeNull()

    expect(goDuration("1h30m")).toBe(5_400_000)
    expect(goDuration("1.5h")).toBe(5_400_000)
    expect(goDuration("2d")).toBeNull()
    expect(goDuration("120")).toBeCloseTo(0.00012)
  })

  test("refuses an ephemeral timeout Headscale would not start with", () => {
    const parse = (ephemeralTimeout: string) =>
      SECTIONS.machines.parse({ nodeExpiry: "0", ephemeralTimeout })

    expect(() => parse("65s")).toThrow("more than 65 seconds")
    expect(() => parse("7d")).toThrow("is not a time")
    expect(parse("66s").ephemeralTimeout).toBe("66s")
  })
})

describe("checks", () => {
  test("accepts a working config", () => {
    expect(configProblems(CONFIG)).toEqual([])
  })

  test("refuses a base domain that covers the server", () => {
    for (const base of ["hs.example.com", "example.com", "com"]) {
      expect(
        configProblems(CONFIG.replace("tail.example.net", base))
      ).toHaveLength(1)
    }
    expect(
      configProblems(CONFIG.replace("tail.example.net", "ts.hs.example.com"))
    ).toEqual([])
    expect(
      configProblems(CONFIG.replace("tail.example.net", "ample.com"))
    ).toEqual([])
  })

  test("refuses an override without a nameserver", () => {
    expect(
      configProblems(CONFIG.replace("    global:\n      - 1.1.1.1\n", ""))
    ).toEqual([expect.stringContaining("at least one global nameserver")])
  })

  test("refuses records from two places at once, even an empty list", () => {
    const both = CONFIG.replace(
      "dns:\n",
      "dns:\n  extra_records: []\n  extra_records_path: /x.json\n"
    )

    expect(configProblems(both)).toEqual([expect.stringContaining("not both")])
  })

  test("refuses to run without any relay", () => {
    const none = CONFIG.replace(/ {2}urls:\n.*\n/, "  urls: []\n")

    expect(configProblems(none)).toEqual([
      expect.stringContaining("at least one relay source")
    ])
  })

  test("does not hold a problem the file already had against a change", () => {
    const broken = CONFIG.replace("tail.example.net", "example.com")

    expect(newProblems(broken, broken.replace("1.1.1.1", "9.9.9.9"))).toEqual(
      []
    )
  })
})

describe("secrets", () => {
  const texts = (before: string, after: string) =>
    changedLines(before, after)
      .map(change => change.text)
      .join("\n")

  test("are hidden on a line that changes", () => {
    const line = (users: string) =>
      `oidc: { client_secret: "a, b", allowed_users: [${users}], pass: x }\n`

    expect(texts(line("a@b.c"), line("d@e.f"))).toBe(
      "oidc: { client_secret: ***, allowed_users: [a@b.c], pass: ***}\n" +
        "oidc: { client_secret: ***, allowed_users: [d@e.f], pass: ***}"
    )
  })

  test("are hidden when their name is on another line", () => {
    const before = `oidc: { client_secret:\n  "hunter22", allowed_users: [] }\n`
    const shown = texts(before, "oidc: { client_secret: hunter22 }\n")

    expect(shown).not.toContain("hunter22")
  })

  test("leave the path of a key readable", () => {
    expect(texts("a: 1\n", "private_key_path: /a/b.key\n")).toContain(
      "private_key_path: /a/b.key"
    )
  })

  test("stay in a relay address that only shows it has one", () => {
    const source = `derp:
  urls:
    - https://me:hunter22@relay.example.com/map?region=1
    - https://relay.example.com/map?access_token=hunter22
`
    const { relays } = SECTIONS
    const shown = relays.read(readConfig(source))
    expect(shown.urls).toEqual([
      "https://me:***@relay.example.com/map?region=1",
      "https://relay.example.com/map?access_token=***"
    ])

    const draft = relays.parse({
      urls: [...shown.urls, "https://other.example.com/map"],
      autoUpdate: false
    })
    expect(relays.write(source, draft, shown)).toBe(
      `${source}    - https://other.example.com/map\n`
    )
  })

  test("are not quoted by a complaint about the file", () => {
    for (const broken of [
      "oidc:\n  client_secret: hunter22\n :hunter22 ]\n",
      "oidc: { client_secret: *hunter22 }\n",
      'oidc:\n  client_secret: "hunter22\n',
      "a: b: hunter22\n",
      "pass: }hunter22\n"
    ]) {
      expect(() => readConfig(broken)).toThrow()
      try {
        readConfig(broken)
      } catch (error) {
        expect(String(error)).not.toContain("hunter22")
      }
    }
  })
})
