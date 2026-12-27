import type { PolicyDocument } from "@tailnet/core"

export interface HeadscaleOptions {
  /** Base URL of the Headscale server, for example `http://127.0.0.1:8080`. */
  url: string

  /** An API key from `headscale apikeys create`. */
  apiKey: string

  timeout?: number
}

export interface HeadscaleUser {
  id: string
  name: string
  createdAt: string
  displayName: string
  email: string
  providerId: string
  provider: string
  profilePicUrl: string
}

export type RegisterMethod =
  | "REGISTER_METHOD_UNSPECIFIED"
  | "REGISTER_METHOD_AUTH_KEY"
  | "REGISTER_METHOD_CLI"
  | "REGISTER_METHOD_OIDC"

export interface HeadscalePreAuthKey {
  id: string
  /**
   * Whole in the response that created it and masked everywhere else, except for
   * a key made before 0.28, which is always whole.
   */
  key: string
  /** Who machines will belong to. On a tagged key, who created it, if anyone. */
  user: HeadscaleUser | null
  reusable: boolean
  ephemeral: boolean
  /** Stays `false` on a reusable key, however many machines joined with it. */
  used: boolean
  expiration: string | null
  createdAt: string
  aclTags: string[]
}

export interface HeadscaleNode {
  id: string
  machineKey: string
  nodeKey: string
  discoKey: string
  ipAddresses: string[]
  name: string
  givenName: string
  /**
   * For a tagged node, a `tagged-devices` placeholder in a list and `null` when
   * the node was fetched on its own.
   */
  user: HeadscaleUser | null
  lastSeen: string | null
  expiry: string | null
  preAuthKey: HeadscalePreAuthKey | null
  createdAt: string
  registerMethod: RegisterMethod
  tags: string[]
  online: boolean
  approvedRoutes: string[]
  availableRoutes: string[]
  /**
   * Approved routes this node is serving right now. Only filled in when listing
   * nodes, and empty when a node is fetched on its own.
   */
  subnetRoutes: string[]
}

export interface HeadscaleVersion {
  version: string
  commit: string
  buildTime: string
  go: { version: string; os: string; arch: string }
  dirty: boolean
}

export interface HeadscaleApiKey {
  id: string
  /** The key without its secret, `hskey-api-...-***`. */
  prefix: string
  expiration: string | null
  createdAt: string
  lastSeen: string | null
}

export interface CreateHeadscaleUserOptions {
  name: string
  displayName?: string
  email?: string
  pictureUrl?: string
}

/** A policy, with where the server keeps it. */
export interface HeadscalePolicyDocument extends PolicyDocument {
  /** The server's `policy.mode`. Only `database` can be written. */
  mode: "database" | "file"
}
