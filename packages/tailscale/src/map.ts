import type { AuthKey, TailnetNode, TailnetUser } from "@tailnet/core"
import type { TailscaleDevice, TailscaleKey, TailscaleUser } from "./types"

export function toTailnetNode(device: TailscaleDevice): TailnetNode {
  return {
    id: device.nodeId || device.id,
    name: device.name.split(".")[0] || device.hostname,
    hostname: device.hostname,
    fqdn: device.name,
    // devices name their owner by login only, so that doubles as the id here
    owner: device.tags?.length ? null : { id: device.user, name: device.user },
    addresses: device.addresses,
    tags: device.tags ?? [],
    online: device.connectedToControl,
    createdAt: device.created,
    lastSeen: device.connectedToControl ? null : (device.lastSeen ?? null),
    expires: device.keyExpiryDisabled ? null : device.expires || null,
    ephemeral: device.isEphemeral ?? false,
    advertisedRoutes: device.advertisedRoutes ?? [],
    enabledRoutes: device.enabledRoutes ?? [],
    nodeKey: device.nodeKey,
    os: device.os,
    clientVersion: device.clientVersion,
    raw: device
  }
}

export function toTailnetUser(user: TailscaleUser): TailnetUser {
  return {
    id: user.id,
    name: user.loginName,
    displayName: user.displayName,
    email: user.loginName,
    profilePicUrl: user.profilePicUrl,
    createdAt: user.created,
    raw: user
  }
}

export function toAuthKey(key: TailscaleKey): AuthKey {
  const create = key.capabilities?.devices?.create
  const expires = key.expires || null
  const expired = expires !== null && Date.parse(expires) <= Date.now()

  return {
    id: key.id,
    secret: key.key ?? null,
    preview: key.id,
    owner: null,
    reusable: create?.reusable ?? false,
    ephemeral: create?.ephemeral ?? false,
    tags: create?.tags ?? [],
    description: key.description ?? "",
    createdAt: key.created,
    expires,
    valid: !expired && !key.invalid && !key.revoked,
    // Tailscale only says whether a key still works, not whether it was used
    used: null,
    raw: key
  }
}
