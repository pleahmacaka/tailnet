import type { AuthKey, TailnetNode, TailnetUser } from "@tailnet/core"
import type { HeadscaleNode } from "@tailnet/headscale"
import type { TailscaleDevice } from "@tailnet/tailscale"

export const NOW = Date.parse("2026-06-01T12:00:00Z")

/** A timestamp some days from {@link NOW}, negative for the past. */
export const inDays = (days: number) =>
  new Date(NOW + days * 86_400_000).toISOString()

export const ALICE = { id: "1", name: "alice" }

export function headscaleNode(
  node: Partial<TailnetNode> = {},
  raw: Partial<HeadscaleNode> = {}
): TailnetNode {
  return {
    id: "1",
    name: "laptop",
    hostname: "laptop",
    fqdn: "",
    owner: ALICE,
    addresses: ["100.64.0.1", "fd7a:115c:a1e0::1"],
    tags: [],
    online: true,
    createdAt: inDays(-10),
    lastSeen: inDays(0),
    expires: null,
    ephemeral: false,
    advertisedRoutes: [],
    enabledRoutes: [],
    nodeKey: "nodekey:1",
    os: "",
    clientVersion: "",
    ...node,
    raw: { subnetRoutes: [], ...raw }
  }
}

export function tailscaleNode(
  node: Partial<TailnetNode> = {},
  raw: Partial<TailscaleDevice> = {}
): TailnetNode {
  return {
    ...headscaleNode(node),
    raw: { authorized: true, isExternal: false, ...raw }
  }
}

export function authKey(key: Partial<AuthKey> = {}): AuthKey {
  return {
    id: "1",
    secret: null,
    preview: "hskey-auth-abc-***",
    owner: ALICE,
    reusable: false,
    ephemeral: false,
    tags: [],
    description: "",
    createdAt: inDays(-1),
    expires: inDays(1),
    valid: true,
    used: false,
    raw: {},
    ...key
  }
}

export function user(
  name: string,
  raw: Record<string, unknown> = {},
  rest: Partial<TailnetUser> = {}
): TailnetUser {
  return {
    id: name,
    name,
    displayName: "",
    email: "",
    profilePicUrl: "",
    createdAt: inDays(-10),
    raw,
    ...rest
  }
}
