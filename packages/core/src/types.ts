/** Which control plane a client talks to. */
export type ControlPlaneKind = "headscale" | "tailscale"

/** A machine on the tailnet, as both control planes agree to describe it. */
export interface TailnetNode {
  id: string
  /** Short machine name shown in an admin interface. */
  name: string
  /** Name the machine reports for itself, which a rename does not change. */
  hostname: string
  /** Fully qualified MagicDNS name, when the control plane reports one. */
  fqdn: string
  /**
   * The user who owns the node, or `null` for a tagged node. Tags replace the
   * user as a node's identity on both control planes.
   */
  owner: { id: string; name: string } | null
  addresses: string[]
  tags: string[]
  online: boolean
  createdAt: string
  /** `null` when the node has never been seen. */
  lastSeen: string | null
  /** `null` when the key never expires. */
  expires: string | null
  ephemeral: boolean
  /** Routes the node offers. Set on the machine itself, never through an API. */
  advertisedRoutes: string[]
  /** Routes an administrator has approved. */
  enabledRoutes: string[]
  /** Public node key, `nodekey:...`, which matches a peer in the local daemon. */
  nodeKey: string
  /** Empty on Headscale, whose API does not report it. */
  os: string
  /** Empty on Headscale, whose API does not report it. */
  clientVersion: string
  /** The control plane's own representation, for anything this shape drops. */
  raw: unknown
}

export interface TailnetUser {
  id: string
  /** Login name on Tailscale, local user name on Headscale. */
  name: string
  displayName: string
  /** Empty when the control plane has none. */
  email: string
  profilePicUrl: string
  createdAt: string
  raw: unknown
}

export interface AuthKey {
  id: string
  /** The secret. Only {@link KeyOps.create} returns it; otherwise `null`. */
  secret: string | null
  /** Something recognisable to list the key by. Never the whole secret. */
  preview: string
  /** Who machines joining with this key belong to. `null` for a tagged key. */
  owner: { id: string; name: string } | null
  reusable: boolean
  ephemeral: boolean
  tags: string[]
  /** Free text. Always empty on Headscale, which has no such field. */
  description: string
  createdAt: string
  expires: string | null
  /** Whether a machine can still join with it. */
  valid: boolean
  /** Whether it has registered a machine. `null` when the server does not say. */
  used: boolean | null
  raw: unknown
}

export interface CreateAuthKeyOptions {
  /**
   * Who machines joining with the key belong to. Headscale needs this or
   * `tags`. Tailscale ignores it and uses the token's owner.
   */
  userId?: string
  reusable?: boolean
  ephemeral?: boolean
  tags?: string[]
  /** Seconds until the key expires. */
  expirySeconds?: number
  /** Free text. Only Tailscale stores it. */
  description?: string
}

export interface PolicyDocument {
  /** The HuJSON policy as text. */
  policy: string
  updatedAt: string | null
  /** Concurrency token, when the control plane issues one. */
  version: string | null
}

/** What a control plane thinks of a policy it was asked to check. */
export type PolicyCheck = { valid: true } | { valid: false; message: string }

export type ControlHealth =
  | { status: "ok"; version: string | null }
  | {
      /**
       * `unauthorized` means the server answered and refused the credentials;
       * `unreachable` means nothing answered.
       */
      status: "unauthorized" | "unreachable" | "error"
      version: string | null
      message: string
    }
