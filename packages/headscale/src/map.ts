import type { AuthKey, TailnetNode, TailnetUser } from "@tailnet/core"
import type { HeadscaleNode, HeadscalePreAuthKey, HeadscaleUser } from "./types"

/** Go's zero time, which Headscale sends for "this never happened". */
function orNull(timestamp: string | null): string | null {
  return !timestamp || timestamp.startsWith("0001-01-01") ? null : timestamp
}

export function toTailnetNode(node: HeadscaleNode): TailnetNode {
  return {
    id: node.id,
    name: node.givenName || node.name,
    hostname: node.name,
    // Headscale does not report a fully qualified name; it lives in its config
    fqdn: "",
    owner:
      node.user && !node.tags.length
        ? { id: node.user.id, name: toUserName(node.user) }
        : null,
    addresses: node.ipAddresses,
    tags: node.tags,
    online: node.online,
    createdAt: node.createdAt,
    lastSeen: orNull(node.lastSeen),
    expires: orNull(node.expiry),
    ephemeral: node.preAuthKey?.ephemeral ?? false,
    advertisedRoutes: node.availableRoutes,
    enabledRoutes: node.approvedRoutes,
    nodeKey: node.nodeKey,
    os: "",
    clientVersion: "",
    raw: node
  }
}

/** A key made before 0.28 is listed whole, so it is cut short here. */
function toPreview(key: string): string {
  return key.endsWith("***") ? key : `${key.slice(0, 8)}***`
}

/** Users that came from an identity provider can have an empty `name`. */
export function toUserName(user: HeadscaleUser): string {
  return user.name || user.email || user.displayName || user.id
}

export function toTailnetUser(user: HeadscaleUser): TailnetUser {
  return {
    id: user.id,
    name: toUserName(user),
    displayName: user.displayName,
    email: user.email,
    profilePicUrl: user.profilePicUrl,
    createdAt: user.createdAt,
    raw: user
  }
}

export function toAuthKey(key: HeadscalePreAuthKey): AuthKey {
  const expires = orNull(key.expiration)
  const expired = expires !== null && Date.parse(expires) <= Date.now()

  return {
    id: key.id,
    secret: null,
    preview: toPreview(key.key),
    owner:
      key.user && !key.aclTags.length
        ? { id: key.user.id, name: toUserName(key.user) }
        : null,
    reusable: key.reusable,
    ephemeral: key.ephemeral,
    tags: key.aclTags,
    description: "",
    createdAt: key.createdAt,
    expires,
    valid: !expired && (key.reusable || !key.used),
    // the server only keeps track for single-use keys
    used: key.reusable ? null : key.used,
    raw: key
  }
}
