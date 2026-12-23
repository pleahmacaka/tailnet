import { describe, expect, test } from "bun:test"
import { camelizeKeys, toCamelCase, toPascalCase } from "../../src/camel"

describe("key casing", () => {
  test.each([
    ["BackendState", "backendState"],
    ["TailscaleIPs", "tailscaleIps"],
    ["AllowedIPs", "allowedIps"],
    ["DNSName", "dnsName"],
    ["MagicDNSSuffix", "magicDnsSuffix"],
    ["ExitNodeID", "exitNodeId"],
    ["ExitNodeAllowLANAccess", "exitNodeAllowLanAccess"],
    ["UseSOMark", "useSoMark"],
    ["ProfilePicURL", "profilePicUrl"],
    ["PeerAPIURL", "peerApiUrl"],
    ["IPv4", "ipv4"],
    ["IPv6", "ipv6"],
    ["WorkingIPv6", "workingIpv6"],
    ["WorkingICMPv4", "workingIcmpv4"],
    ["PeerAPIPort", "peerApiPort"],
    ["MagicDNSName", "magicDnsName"],
    ["NotepadURLs", "notepadUrls"],
    ["CanPort80", "canPort80"],
    ["OS", "os"],
    ["ID", "id"]
  ])("%s becomes %s", (input, expected) => {
    expect(toCamelCase(input)).toBe(expected)
  })

  test("round-trips back to a Go-matchable field name", () => {
    expect(toPascalCase(toCamelCase("ExitNodeID"))).toBe("ExitNodeId")
    expect(toPascalCase(toCamelCase("RunSSH"))).toBe("RunSsh")
  })

  test("camelizes nested objects and arrays", () => {
    const input = {
      BackendState: "Running",
      Self: { TailscaleIPs: ["100.64.0.1"], HostName: "box" },
      Peer: [{ DNSName: "a." }, { DNSName: "b." }]
    }

    expect(camelizeKeys(input)).toEqual({
      backendState: "Running",
      self: { tailscaleIps: ["100.64.0.1"], hostName: "box" },
      peer: [{ dnsName: "a." }, { dnsName: "b." }]
    })
  })

  test("leaves keys alone that are data and not fields", () => {
    expect(
      camelizeKeys({
        Peer: { "nodekey:d20ee8afBB": { HostName: "box" } },
        User: { "2147455555": { LoginName: "tagged-devices" } },
        DERPLatency: { "1-v4": 0.02 },
        sshHostKeys: ["ssh-ed25519 AAAA"]
      })
    ).toEqual({
      peer: { "nodekey:d20ee8afBB": { hostName: "box" } },
      user: { "2147455555": { loginName: "tagged-devices" } },
      derpLatency: { "1-v4": 0.02 },
      sshHostKeys: ["ssh-ed25519 AAAA"]
    })
  })

  test("leaves what a capability holds exactly as it was granted", () => {
    const capMap = {
      "https://tailscale.com/cap/is-admin": null,
      "example.com/cap/db": [{ Role: "Owner", TableNames: ["A"] }]
    }

    expect(camelizeKeys({ CapMap: capMap })).toEqual({ capMap })
  })

  test("leaves primitives and null untouched", () => {
    expect(camelizeKeys(null)).toBeNull()
    expect(camelizeKeys(42)).toBe(42)
    expect(camelizeKeys("Value")).toBe("Value")
  })
})
