export interface ClientOptions {
  /**
   * Defaults to `TAILSCALE_LOCALAPI_SOCKET`, then `TS_LOCALAPI_SOCKET`, then
   * `/var/run/tailscale/tailscaled.sock`.
   */
  socketPath?: string

  /** Milliseconds to wait for each answer. Defaults to 30 seconds. */
  timeout?: number

  /**
   * Go through the `tailscale` command instead of the socket. Defaults to
   * `true` on Windows and macOS, unless a socket is named.
   */
  useCli?: boolean
}

export type BackendState =
  | "NoState"
  | "NeedsLogin"
  | "NeedsMachineAuth"
  | "Stopped"
  | "Starting"
  | "Running"

export interface Status {
  version: string
  /** `false` in userspace networking. */
  tun?: boolean
  backendState: BackendState
  haveNodeKey?: boolean
  /** Where to log in, once a login is waiting for it. */
  authUrl?: string
  tailscaleIps?: string[]
  self: PeerStatus
  exitNodeStatus?: ExitNodeStatus
  /** Problems the daemon sees. Empty when all is well. */
  health?: string[]
  magicDnsSuffix?: string
  currentTailnet?: TailnetStatus | null
  certDomains?: string[]
  extraRecords?: DNSRecord[] | null
  /** By node key, as in `publicKey`. */
  peer?: Record<string, PeerStatus>
  /** By user id, as in `userId`. */
  user?: Record<string, UserProfile>
  clientVersion?: ClientVersion | null
}

export interface ExitNodeStatus {
  id: string
  online: boolean
  tailscaleIps: string[] | null
}

export interface DNSRecord {
  name: string
  /** Missing for an address record. */
  type?: string
  value: string
}

export interface ClientVersion {
  runningLatest?: boolean
  latestVersion?: string
  urgentSecurityUpdate?: boolean
  notify?: boolean
  notifyUrl?: string
  notifyText?: string
}

export interface TailnetStatus {
  name: string
  /** Empty on Headscale. */
  stableId: string
  magicDnsSuffix: string
  magicDnsEnabled: boolean
}

export interface PeerStatus {
  id: string
  nodeId: number
  /** The node key, with its `nodekey:` prefix. */
  publicKey: string
  hostName: string
  dnsName: string
  os: string
  userId: number
  /** Whoever shared this node with you, when that is not `userId`. */
  altSharerUserId?: number
  tailscaleIps: string[]
  allowedIps?: string[]
  tags?: string[]
  primaryRoutes?: string[]
  addrs?: string[]
  curAddr: string
  relay: string
  peerRelay?: string
  rxBytes: number
  txBytes: number
  created: string
  lastWrite: string
  lastSeen: string
  lastHandshake: string
  online: boolean
  exitNode: boolean
  exitNodeOption: boolean
  /** Protocol of the WireGuard session, missing without one. */
  protocol?: string
  lastProtocol?: string
  active: boolean
  peerApiUrl?: string[]
  /** Superseded by `capMap`. */
  capabilities?: string[]
  /** By capability, with its values exactly as the control plane sent them. */
  capMap?: Record<string, unknown[] | null>
  sshHostKeys?: string[]
  noFileSharingReason?: string
  taildropTarget?: number
  shareeNode?: boolean
  inNetworkMap: boolean
  inMagicSock: boolean
  inEngine: boolean
  expired?: boolean
  keyExpiry?: string
  location?: Location
}

export interface Location {
  country?: string
  countryCode?: string
  city?: string
  cityCode?: string
  latitude?: number
  longitude?: number
  priority?: number
}

export type Device = PeerStatus & { isSelf?: boolean }

export interface UserProfile {
  id: number
  loginName: string
  displayName: string
  profilePicUrl?: string
  groups?: string[]
}

export interface Whois {
  node: Node
  /** For a tagged node, a placeholder that stands for no person. */
  userProfile: UserProfile
  /** What this node may do to yours, by capability, exactly as granted. */
  capMap: Record<string, unknown[] | null> | null
}

export interface Node {
  id: number
  stableId: string
  name: string
  user: number
  sharer?: number
  /** The node key, with its `nodekey:` prefix. */
  key: string
  keyExpiry?: string
  machine?: string
  discoKey?: string
  /** With a prefix length, like `100.64.0.1/32`. */
  addresses: string[]
  allowedIps?: string[]
  endpoints?: string[]
  /** Region id of its home relay. */
  homeDerp?: number
  /** Empty when the control plane does not pass it on. */
  hostinfo: Hostinfo
  created?: string
  /** Capability version, which grows with the client version. */
  cap?: number
  tags?: string[]
  primaryRoutes?: string[]
  lastSeen?: string
  online?: boolean
  machineAuthorized?: boolean
  /** Superseded by `capMap`. */
  capabilities?: string[]
  capMap?: Record<string, unknown[] | null>
  computedName?: string
  computedNameWithHost?: string
  expired?: boolean
  isWireGuardOnly?: boolean
  isJailed?: boolean
}

/** What a node reports about itself. Anything it did not say is missing. */
export interface Hostinfo {
  /** Version of its Tailscale client, like `1.106.6-t30c547a20-g232ccd588`. */
  ipnVersion?: string
  /** For example `linux`, `windows`, `macOS`, `iOS` or `android`. */
  os?: string
  /** The kernel version on Linux, where `distro` says more. */
  osVersion?: string
  /** For example `ubuntu`. Linux only. */
  distro?: string
  distroVersion?: string
  distroCodeName?: string
  /** For example `iPhone12,3`. Phones and tablets only. */
  deviceModel?: string
  hostname?: string
  /** Set by programs that embed Tailscale. */
  app?: string
  /** How it was installed, like `choco` or `appstore`. */
  package?: string
  container?: boolean
  /** Where it runs, like `k8s`, as a short code. */
  env?: string
  /** For example `aws`. */
  cloud?: string
  desktop?: boolean
  /** Machine type, as in `uname -m`. */
  machine?: string
  goArch?: string
  goArchVar?: string
  goVersion?: string
  shieldsUp?: boolean
  allowsUpdate?: boolean
  routableIps?: string[]
  requestTags?: string[]
  services?: Service[]
  sshHostKeys?: string[]
  netInfo?: NetInfo
  userspace?: boolean
  userspaceRouter?: boolean
  appConnector?: boolean
  peerRelay?: boolean
  stateEncrypted?: boolean
  location?: Location
}

export interface NetInfo {
  mappingVariesByDestIp?: boolean
  workingIpv6?: boolean
  osHasIpv6?: boolean
  workingUdp?: boolean
  workingIcmpv4?: boolean
  havePortMap?: boolean
  upnp?: boolean
  pmp?: boolean
  pcp?: boolean
  preferredDerp?: number
  /** `wired`, `wifi` or `mobile`. */
  linkType?: string
  /** Seconds, by region id and address family, like `1-v4`. */
  derpLatency?: Record<string, number>
  firewallMode?: string
}

export interface Service {
  proto: "tcp" | "udp" | "peerapi4" | "peerapi6" | "peerapi-dns-proxy"
  port: number
  description?: string
}

export interface AutoUpdatePrefs {
  check: boolean
  apply: boolean | null
}

export interface AppConnectorPrefs {
  advertise: boolean
}

export interface Prefs {
  controlUrl: string
  routeAll: boolean
  exitNodeId: string
  exitNodeIp: string
  /** `any` to have one picked. Choosing one yourself clears it. */
  autoExitNode?: string
  exitNodeAllowLanAccess: boolean
  corpDns: boolean
  runSsh: boolean
  runWebClient: boolean
  wantRunning: boolean
  loggedOut: boolean
  shieldsUp: boolean
  advertiseTags: string[] | null
  hostname: string
  notepadUrls: boolean
  advertiseRoutes: string[] | null
  advertiseServices: string[] | null
  /** `false` to stop taking updates from the control plane. */
  sync: boolean | null
  noSnat: boolean
  noStatefulFiltering?: boolean | null
  /** 0 is off, 1 is `nodivert`, 2 is on. */
  netfilterMode: number
  autoUpdate: AutoUpdatePrefs
  appConnector: AppConnectorPrefs
  postureChecking: boolean
  netfilterKind: string
  /** The user who may change the daemon without being root. */
  operatorUser?: string
  profileName?: string
  remoteConfig?: boolean
  relayServerPort?: number
  relayServerStaticEndpoints?: string[]
}

export type PrefsPatch = Partial<Omit<Prefs, "autoUpdate">> & {
  autoUpdate?: Partial<AutoUpdatePrefs>
}

export interface NetworkProfile {
  magicDnsName: string
  domainName: string
  displayName: string
}

export interface LoginProfile {
  id: string
  name: string
  key: string
  networkProfile: NetworkProfile
  userProfile: UserProfile
  nodeId: string
  localUserId: string
  controlUrl: string
  created?: string
}

export interface ProfileStatus {
  current: LoginProfile | null
  profiles: LoginProfile[]
}

export interface DERPMap {
  regions: Record<string, DERPRegion>
  omitDefaultRegions?: boolean
}

export interface DERPRegion {
  regionId: number
  regionCode: string
  regionName: string
  latitude?: number
  longitude?: number
  /** Only used by nodes that have no other choice. */
  avoid?: boolean
  noMeasureNoHome?: boolean
  nodes: DERPNode[]
}

export interface DERPNode {
  name: string
  regionId: number
  hostName: string
  certName?: string
  ipv4?: string
  ipv6?: string
  stunPort?: number
  stunOnly?: boolean
  derpPort?: number
  canPort80?: boolean
}

export type PingType = "disco" | "TSMP" | "ICMP" | "peerapi"

export interface PingResult {
  ip: string
  nodeIp?: string
  nodeName?: string
  err?: string
  latencySeconds?: number
  /** Address the pong came from, when it came directly. */
  endpoint?: string
  /** Address of the peer relay, when it came through one. */
  peerRelay?: string
  derpRegionId?: number
  derpRegionCode?: string
  peerApiPort?: number
  peerApiUrl?: string
  isLocalIp?: boolean
}

export interface DNSQueryResponse {
  /** The DNS message, in base64. */
  bytes: string
  /** Who was asked. Empty when the daemon knew the answer itself. */
  resolvers: Resolver[]
}

export interface Resolver {
  addr?: string
  bootstrapResolution?: string[]
  useWithExitNode?: boolean
}

export interface DNSOSConfig {
  nameservers: string[]
  searchDomains: string[]
  matchDomains: string[]
}

export interface StartOptions {
  /** Logs in without anyone having to open a URL. */
  authKey?: string
  /** Prefs to change first. The others keep their value. */
  updatePrefs?: PrefsPatch
}

export interface ReloadConfigResult {
  reloaded: boolean
  err?: string
}
