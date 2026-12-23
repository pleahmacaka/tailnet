interface TailscaleConnection {
  /**
   * The tailnet to operate on, for example `example.com`. Defaults to `-`,
   * the tailnet the credentials belong to.
   */
  tailnet?: string

  /** Defaults to `https://api.tailscale.com/api/v2`. */
  baseUrl?: string

  timeout?: number
}

/**
 * An OAuth client from the admin console, under trust credentials.
 *
 * It belongs to the tailnet and not to a person, so it does not expire and
 * keeps working when somebody leaves. In exchange it only does what its scopes
 * allow, and anything else is an `UnauthorizedError`:
 *
 * - `devices:core` for nodes, and at least its `:read` form for `health()`
 * - `devices:routes` for approving routes
 * - `users`, `auth_keys`, `policy_file` and `dns` for the parts they name
 * - `feature_settings`, `logs:network`, `networking_settings` and `policy_file`
 *   for the settings, where a field outside your scopes is missing or `null`
 *
 * An auth key it creates needs tags, either the client's own or ones those
 * own. A key without tags belongs to a person, and there is none here.
 */
export interface TailscaleOAuthClient {
  clientId: string

  /** Starts with `tskey-client-`. */
  clientSecret: string
}

/** Where to connect, and either an API access token or an OAuth client. */
export type TailscaleOptions = TailscaleConnection &
  (
    | {
        /** An API access token. It can do what its owner can, and expires. */
        apiKey: string
        oauth?: undefined
      }
    | {
        /** Trades this for access tokens as needed, and renews them. */
        oauth: TailscaleOAuthClient
        apiKey?: undefined
      }
  )

export interface TailscaleDevice {
  /** Legacy numeric id. Prefer `nodeId`; both work wherever an id is asked for. */
  id: string
  nodeId: string
  name: string
  hostname: string
  /** Login of whoever registered it, which tags override as the owner. */
  user: string
  addresses: string[]
  tags?: string[]
  os: string
  /** Empty on a device shared in from another tailnet. */
  clientVersion: string
  /** Empty on a device shared in from another tailnet. */
  created: string
  /** Missing while the device is connected, or when it never was. */
  lastSeen?: string
  connectedToControl: boolean
  expires: string
  keyExpiryDisabled: boolean
  /** `false` while the device waits for an administrator to approve it. */
  authorized: boolean
  /** Shared in from another tailnet, which leaves most of it read only. */
  isExternal: boolean
  isEphemeral: boolean
  sshEnabled: boolean
  updateAvailable: boolean
  blocksIncomingConnections: boolean
  /** Two machines run on the same node key, usually a copied disk image. */
  multipleConnections?: boolean
  advertisedRoutes?: string[]
  enabledRoutes?: string[]
  nodeKey: string
  machineKey: string
  tailnetLockKey?: string
  tailnetLockError?: string
  clientConnectivity?: TailscaleClientConnectivity
  distro?: { name?: string; version?: string; codeName?: string }
  postureIdentity?: { serialNumbers?: string[]; disabled?: boolean }
}

export interface TailscaleClientConnectivity {
  endpoints?: string[]
  mappingVariesByDestIP?: boolean
  /** Keyed by the name of the DERP region. */
  latency?: Record<string, { latencyMs: number; preferred?: boolean }>
  clientSupports?: Record<
    "hairPinning" | "ipv6" | "pcp" | "pmp" | "udp" | "upnp",
    boolean | null
  >
}

export type TailscaleUserRole =
  | "owner"
  | "member"
  | "admin"
  | "it-admin"
  | "network-admin"
  | "billing-admin"
  | "auditor"

/**
 * `idle` means not seen for 28 days. `needs-approval` and `over-billing-limit`
 * cannot join until someone approves them or raises the seat count.
 */
export type TailscaleUserStatus =
  "active" | "idle" | "suspended" | "needs-approval" | "over-billing-limit"

export interface TailscaleUser {
  id: string
  displayName: string
  loginName: string
  profilePicUrl: string
  tailnetId: string
  created: string
  type: "member" | "shared"
  role: TailscaleUserRole
  status: TailscaleUserStatus
  deviceCount: number
  lastSeen: string
  currentlyConnected: boolean
}

export interface TailscaleKeyCapabilities {
  devices?: {
    create?: {
      reusable?: boolean
      ephemeral?: boolean
      preauthorized?: boolean
      tags?: string[]
    }
  }
}

export interface TailscaleKey {
  id: string
  /** The secret, only present in the response that created the key. */
  key?: string
  keyType?: "auth" | "client" | "api" | "federated"
  description?: string
  created: string
  /** Missing on keys that never expire, such as OAuth clients. */
  expires?: string
  expirySeconds?: number
  revoked?: string
  /** Set once the key was revoked or has expired. */
  invalid?: boolean
  /** Who created it. Empty when an OAuth client did. */
  userId?: string
  /** What an API token or OAuth client may do. */
  scopes?: string[]
  /** Tags of an OAuth client. An auth key has its own in `capabilities`. */
  tags?: string[]
  capabilities?: TailscaleKeyCapabilities
}

export interface DeviceRoutes {
  advertisedRoutes: string[]
  enabledRoutes: string[]
}

export interface DnsPreferences {
  magicDNS: boolean
}

/** Domains mapped to the nameservers that answer for them. */
export type SplitDns = Record<string, string[]>

export interface DnsResolver {
  address: string
  /** Keep using it while an exit node carries the traffic. Needs 1.88.1. */
  useWithExitNode?: boolean
}

/** Every DNS setting of a tailnet, as one document. */
export interface DnsConfiguration {
  nameservers: DnsResolver[]
  splitDNS: Record<string, DnsResolver[]>
  searchPaths: string[]
  preferences: {
    magicDNS: boolean
    /** Use `nameservers` instead of a device's own resolvers, not after them. */
    overrideLocalDNS: boolean
  }
}

/**
 * How traffic picks between several subnet routers for the same route.
 *
 * @see https://tailscale.com/docs/features/route-selection
 */
export type TailscaleRouteSelection =
  | "active-passive-failover"
  | "regional-routing"
  | "regional-routing-failover"
  | "magicroute"

/**
 * Tailnet-wide settings.
 *
 * A token that may not read a setting gets it back as `null` or not at all,
 * which is not the same as `false`.
 */
export interface TailnetSettings {
  /** Locks the policy editor in the admin console, for GitOps setups. */
  aclsExternallyManagedOn?: boolean | null
  /** Where the policy is managed instead. */
  aclsExternalLink?: string
  /** 0 to 43200. 0 means sessions never time out. */
  adminConsoleSessionTimeoutMinutes?: number
  /** New devices wait for an administrator. */
  devicesApprovalOn?: boolean | null
  devicesAutoUpdatesOn?: boolean | null
  /** How long a node key lasts, 1 to 180 days. */
  devicesKeyDurationDays?: number
  /** New users wait for an administrator. */
  usersApprovalOn?: boolean | null
  usersRoleAllowedToJoinExternalTailnets?: "none" | "admin" | "member"
  networkFlowLoggingOn?: boolean | null
  /** Read only. Change `routeSelection` instead. */
  regionalRoutingOn?: boolean | null
  routeSelection?: TailscaleRouteSelection
  postureIdentityCollectionOn?: boolean | null
  /** Whether machines can get HTTPS certificates for their MagicDNS name. */
  httpsEnabled?: boolean | null
}

/** The settings to change. Anything left out stays as it is. */
export type TailnetSettingsPatch = {
  [Name in Exclude<keyof TailnetSettings, "regionalRoutingOn">]?: NonNullable<
    TailnetSettings[Name]
  >
}
