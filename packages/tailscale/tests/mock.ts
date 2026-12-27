/**
 * A stand-in for the Tailscale API that remembers what you change, written from
 * the published OpenAPI spec.
 *
 * Run it with `bun packages/tailscale/tests/mock.ts <port>` and point a client
 * at `http://127.0.0.1:<port>/api/v2` with the key `tskey-api-mock` or the OAuth
 * client `mock` / `tskey-client-mock`, or call {@link startMock} from a test.
 */
import type {
  DeviceRoutes,
  DnsConfiguration,
  DnsResolver,
  TailnetSettings,
  TailscaleDevice,
  TailscaleKey,
  TailscaleUser
} from "../src"

export const MOCK_API_KEY = "tskey-api-mock"

/** Holds every scope, and the tag `tag:ci`. */
export const MOCK_OAUTH_CLIENT = {
  clientId: "mock",
  clientSecret: "tskey-client-mock"
}

const TAILNET = "example.com"
const SUFFIX = "tail1234.ts.net"
const DAY = 24 * 60 * 60 * 1000

/** What the API leaves out of a device unless it is asked for `fields=all`. */
const EXTENDED_FIELDS = [
  "advertisedRoutes",
  "enabledRoutes",
  "clientConnectivity",
  "sshEnabled",
  "distro",
  "postureIdentity"
] as const

const POLICY = `// Example policy for the mock tailnet.
{
  "groups": {
    "group:ops": ["alice@example.com", "carol@example.com"],
  },
  "tagOwners": {
    "tag:server": ["group:ops"],
    "tag:ci": ["group:ops"],
  },
  "acls": [
    // Operators reach everything, everyone else only the servers' web ports.
    { "action": "accept", "src": ["group:ops"], "dst": ["*:*"] },
    { "action": "accept", "src": ["*"], "dst": ["tag:server:80,443"] },
  ],
  "tests": [
    {
      "src": "bob@example.com",
      "accept": ["tag:server:443"],
      "deny": ["tag:server:22"],
    },
  ],
}
`

interface Rule {
  action?: string
  src?: string[]
  users?: string[]
  dst?: string[]
  ports?: string[]
}

interface PolicyTest {
  src?: string
  accept?: string[]
  deny?: string[]
}

interface Policy {
  groups?: Record<string, string[]>
  tagOwners?: Record<string, string[]>
  acls?: Rule[]
  grants?: unknown[]
  tests?: PolicyTest[]
}

/** A failure with the status and body the API would send. */
class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly body: { message: string; data?: unknown }
  ) {
    super(body.message)
  }
}

function fail(status: number, message: string): never {
  throw new ApiFailure(status, { message })
}

function ago(days: number): string {
  return new Date(Date.now() - days * DAY).toISOString()
}

function seedDevices(): TailscaleDevice[] {
  const base = {
    clientVersion: "1.106.6-t3c1f1a2b0-g5d6e7f8a9",
    connectedToControl: true,
    keyExpiryDisabled: false,
    authorized: true,
    isExternal: false,
    isEphemeral: false,
    sshEnabled: false,
    updateAvailable: false,
    blocksIncomingConnections: false,
    advertisedRoutes: [],
    enabledRoutes: [],
    tailnetLockKey: "",
    tailnetLockError: ""
  }

  const device = (
    index: number,
    hostname: string,
    user: string,
    os: string,
    rest: Partial<TailscaleDevice> = {}
  ): TailscaleDevice => ({
    ...base,
    id: String(92960230384 + index),
    nodeId: `n${index}mockCNTRL`,
    name: `${hostname.toLowerCase()}.${SUFFIX}`,
    hostname,
    user,
    os,
    addresses: [`100.87.74.${index}`, `fd7a:115c:a1e0::${index}`],
    created: ago(index * 20),
    expires: ago(index * 20 - 180),
    nodeKey: `nodekey:${String(index).padStart(64, "0")}`,
    machineKey: `mkey:${String(index).padStart(64, "0")}`,
    ...rest
  })

  return [
    device(1, "alice-laptop", "alice@example.com", "macOS", {
      sshEnabled: true,
      clientConnectivity: {
        endpoints: ["199.9.14.201:59128", "192.168.0.21:59128"],
        mappingVariesByDestIP: false,
        latency: {
          Dallas: { latencyMs: 60.46 },
          "New York City": { latencyMs: 31.32, preferred: true }
        }
      }
    }),
    device(2, "Bob-Phone", "bob@example.com", "iOS", {
      connectedToControl: false,
      lastSeen: ago(3),
      clientVersion: "1.98.2-tabc-gdef",
      updateAvailable: true
    }),
    device(3, "db", "alice@example.com", "linux", {
      tags: ["tag:server"],
      keyExpiryDisabled: true,
      sshEnabled: true,
      distro: { name: "ubuntu", version: "26.04", codeName: "Resolute Raccoon" }
    }),
    device(4, "office-router", "alice@example.com", "linux", {
      advertisedRoutes: ["10.0.0.0/24", "192.168.50.0/24", "0.0.0.0/0", "::/0"],
      enabledRoutes: ["10.0.0.0/24"]
    }),
    device(5, "dave-desktop", "dave@example.com", "windows", {
      authorized: false,
      created: ago(0.1),
      expires: ago(-180)
    }),
    device(6, "old-nas", "carol@example.com", "linux", {
      connectedToControl: false,
      lastSeen: ago(21),
      created: ago(201),
      expires: ago(21),
      clientVersion: "1.84.0-t123-g456",
      updateAvailable: true
    }),
    device(7, "partner-api", "someone@partner.example", "linux", {
      isExternal: true,
      name: "partner-api.tail9876.ts.net",
      clientVersion: "",
      created: "",
      machineKey: ""
    })
  ]
}

function seedUsers(): TailscaleUser[] {
  const user = (
    id: string,
    login: string,
    displayName: string,
    rest: Partial<TailscaleUser> = {}
  ): TailscaleUser => ({
    id,
    displayName,
    loginName: `${login}@example.com`,
    profilePicUrl: "",
    tailnetId: TAILNET,
    created: ago(300),
    type: "member",
    role: "member",
    status: "active",
    deviceCount: 0,
    lastSeen: ago(0),
    currentlyConnected: true,
    ...rest
  })

  return [
    user("u1", "alice", "Alice Example", { role: "owner" }),
    user("u2", "bob", "Bob Example", {
      currentlyConnected: false,
      lastSeen: ago(3)
    }),
    user("u3", "carol", "Carol Example", {
      role: "admin",
      status: "idle",
      currentlyConnected: false,
      lastSeen: ago(40)
    }),
    user("u4", "dave", "Dave Example", {
      status: "needs-approval",
      created: ago(0.1)
    }),
    user("u5", "erin", "Erin Example", {
      role: "network-admin",
      status: "suspended",
      currentlyConnected: false,
      lastSeen: ago(60)
    }),
    user("u6", "frank", "Frank Example", {
      role: "billing-admin",
      currentlyConnected: false,
      lastSeen: ago(10)
    })
  ]
}

function seedKeys(): TailscaleKey[] {
  const auth = (
    id: string,
    rest: Partial<TailscaleKey>,
    create: Record<string, unknown> = {}
  ): TailscaleKey => ({
    id,
    keyType: "auth",
    description: "",
    created: ago(10),
    expires: ago(-80),
    expirySeconds: (90 * DAY) / 1000,
    userId: "u1",
    capabilities: {
      devices: {
        create: {
          reusable: false,
          ephemeral: false,
          preauthorized: true,
          tags: [],
          ...create
        }
      }
    },
    ...rest
  })

  return [
    auth("kReusable1CNTRL", { description: "laptops" }, { reusable: true }),
    auth(
      "kServers1CNTRL",
      { description: "servers" },
      { reusable: true, ephemeral: true, tags: ["tag:server"] }
    ),
    auth("kSomeoneElse1CNTRL", { description: "carols phone", userId: "u3" }),
    auth("kExpired1CNTRL", {
      description: "expired",
      created: ago(100),
      expires: ago(10),
      invalid: true
    }),
    auth("kRevoked1CNTRL", {
      description: "revoked",
      revoked: ago(2),
      invalid: true
    }),
    {
      id: "kApi1CNTRL",
      keyType: "api",
      description: "this token",
      created: ago(5),
      expires: ago(-85),
      scopes: ["all"],
      userId: "u1"
    },
    {
      id: "kClient1CNTRL",
      keyType: "client",
      description: "ci",
      created: ago(50),
      scopes: ["auth_keys", "devices:core"],
      tags: ["tag:ci"],
      userId: "u1"
    }
  ]
}

const SETTINGS: TailnetSettings = {
  aclsExternallyManagedOn: false,
  aclsExternalLink: "",
  adminConsoleSessionTimeoutMinutes: 0,
  devicesApprovalOn: true,
  devicesAutoUpdatesOn: false,
  devicesKeyDurationDays: 180,
  usersApprovalOn: true,
  usersRoleAllowedToJoinExternalTailnets: "admin",
  networkFlowLoggingOn: false,
  regionalRoutingOn: false,
  routeSelection: "active-passive-failover",
  postureIdentityCollectionOn: false,
  httpsEnabled: true
}

const ROLES = [
  "owner",
  "member",
  "admin",
  "it-admin",
  "network-admin",
  "billing-admin",
  "auditor"
]

function parsePolicy(text: string): Policy {
  let parsed: unknown
  try {
    parsed = Bun.JSONC.parse(text)
  } catch (error) {
    fail(400, `could not parse policy: ${(error as Error).message}`)
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail(400, "policy must be a JSON object")
  }

  const policy = parsed as Policy
  const tags = new Set(Object.keys(policy.tagOwners ?? {}))
  const groups = new Set(Object.keys(policy.groups ?? {}))

  for (const rule of policy.acls ?? []) {
    if (rule.action !== "accept") fail(400, `invalid action ${rule.action}`)

    const names = [
      ...(rule.src ?? rule.users ?? []),
      ...(rule.dst ?? rule.ports ?? []).map(target => splitTarget(target).host)
    ]

    for (const name of names) {
      if (name.startsWith("tag:") && !tags.has(name)) {
        fail(400, `tag not found: "${name}"`)
      }
      if (name.startsWith("group:") && !groups.has(name)) {
        fail(400, `group not found: "${name}"`)
      }
    }
  }

  return policy
}

function splitTarget(target: string): { host: string; ports: string } {
  const at = target.lastIndexOf(":")

  return { host: target.slice(0, at), ports: target.slice(at + 1) }
}

/** Enough of the rule engine to make a policy's own tests pass or fail. */
function allows(policy: Policy, src: string, target: string): boolean {
  const wanted = splitTarget(target)

  return (policy.acls ?? []).some(rule => {
    const matchesSource = (rule.src ?? rule.users ?? []).some(
      source =>
        source === "*" ||
        source === src ||
        (policy.groups?.[source] ?? []).includes(src)
    )

    const matchesTarget = (rule.dst ?? rule.ports ?? []).some(entry => {
      const { host, ports } = splitTarget(entry)

      return (
        (host === "*" || host === wanted.host) &&
        (ports === "*" || ports.split(",").includes(wanted.ports))
      )
    })

    return matchesSource && matchesTarget
  })
}

function runTests(policy: Policy, tests: PolicyTest[]) {
  return tests.flatMap(entry => {
    const src = entry.src ?? ""
    const errors = [
      ...(entry.accept ?? [])
        .filter(target => !allows(policy, src, target))
        .map(target => `address "${target}": want: Accept, got: Drop`),
      ...(entry.deny ?? [])
        .filter(target => allows(policy, src, target))
        .map(target => `address "${target}": want: Drop, got: Accept`)
    ]

    return errors.length ? [{ user: src, errors }] : []
  })
}

function etagOf(policy: string): string {
  return `"${Bun.hash(policy).toString(16)}"`
}

export interface MockOptions {
  /** 0, the default, picks a free one. */
  port?: number

  /** Seconds until an access token of the OAuth client expires. */
  tokenLifetime?: number
}

/** Starts the mock. Call `stop()` on what it returns when you are done. */
export function startMock({
  port = 0,
  tokenLifetime = 3600
}: MockOptions = {}) {
  let devices = seedDevices()
  let users = seedUsers()
  const keys = seedKeys()
  let policy = POLICY
  let nameservers = ["1.1.1.1", "9.9.9.9"]
  let magicDNS = true
  let overrideLocalDNS = false
  const exitNodeResolvers = new Set<string>()
  let searchPaths = ["example.com"]
  let splitDns: Record<string, string[]> = { "corp.example.com": ["10.0.0.53"] }
  let settings = { ...SETTINGS }

  const toResolver = (address: string): DnsResolver => ({
    address,
    useWithExitNode: exitNodeResolvers.has(address)
  })

  const dnsConfiguration = (): DnsConfiguration => ({
    nameservers: nameservers.map(toResolver),
    splitDNS: Object.fromEntries(
      Object.entries(splitDns).map(([domain, list]) => [
        domain,
        list.map(toResolver)
      ])
    ),
    searchPaths,
    preferences: { magicDNS, overrideLocalDNS }
  })

  /** `GET /path` lines, for tests that care about how often something is asked. */
  const requests: string[] = []

  /** Access tokens handed to the OAuth client, with when they expire. */
  const tokens = new Map<string, number>()

  function deviceOf(request: Bun.BunRequest<"/:deviceId">): TailscaleDevice {
    const id = request.params.deviceId
    const device = devices.find(entry => entry.nodeId === id || entry.id === id)

    return device ?? fail(404, "device not found")
  }

  function ownDeviceOf(request: Bun.BunRequest<"/:deviceId">) {
    const device = deviceOf(request)
    if (device.isExternal) fail(403, "device is not owned by this tailnet")

    return device
  }

  function present(device: TailscaleDevice, request: Request) {
    const body: Partial<TailscaleDevice> = { ...device }
    if (body.connectedToControl) delete body.lastSeen

    if (new URL(request.url).searchParams.get("fields") !== "all") {
      for (const field of EXTENDED_FIELDS) delete body[field]
    }

    return body
  }

  function routesOf(device: TailscaleDevice): DeviceRoutes {
    return {
      advertisedRoutes: device.advertisedRoutes ?? [],
      enabledRoutes: device.enabledRoutes ?? []
    }
  }

  function presentUser(user: TailscaleUser): TailscaleUser {
    const owned = devices.filter(
      device => device.user === user.loginName && !device.tags?.length
    )

    return { ...user, deviceCount: owned.length }
  }

  /** The user behind the path, unless that is the one the token belongs to. */
  function otherUserOf(request: Bun.BunRequest<"/:userId">, action: string) {
    const user = users.find(entry => entry.id === request.params.userId)
    if (!user) fail(404, "user not found")
    if (user.id === "u1") fail(403, `cannot ${action} your own user`)

    return user
  }

  function checkTags(tags: string[]) {
    const known = Object.keys(parsePolicy(policy).tagOwners ?? {})
    const unknown = tags.filter(tag => !known.includes(tag))

    if (unknown.length) {
      fail(
        400,
        `requested tags [${unknown.join(" ")}] are invalid or not permitted`
      )
    }
  }

  function policyResponse(request: Request): Response {
    const hujson = request.headers.get("accept")?.includes("application/hujson")

    return new Response(
      hujson ? policy : JSON.stringify(Bun.JSONC.parse(policy)),
      {
        headers: {
          "Content-Type": hujson ? "application/hujson" : "application/json",
          ETag: etagOf(policy)
        }
      }
    )
  }

  const server = Bun.serve({
    port,
    hostname: "127.0.0.1",
    routes: withAuth({
      "/tailnet/:tailnet/devices": {
        GET: request =>
          Response.json({
            devices: devices.map(device => present(device, request))
          })
      },

      "/device/:deviceId": {
        GET: request => Response.json(present(deviceOf(request), request)),
        DELETE: request => {
          const device = deviceOf(request)
          if (device.isExternal) fail(501, "device not owned by tailnet")
          devices = devices.filter(entry => entry !== device)

          return new Response()
        }
      },

      "/device/:deviceId/expire": {
        POST: request => {
          const device = ownDeviceOf(request)
          device.expires = new Date().toISOString()
          device.connectedToControl = false
          device.lastSeen = device.expires

          return new Response()
        }
      },

      "/device/:deviceId/routes": {
        GET: request => Response.json(routesOf(deviceOf(request))),
        POST: async request => {
          const device = ownDeviceOf(request)
          const { routes } = (await request.json()) as { routes: string[] }
          for (const route of routes) {
            if (!route.includes("/")) fail(400, `invalid route "${route}"`)
          }
          device.enabledRoutes = routes

          return Response.json(routesOf(device))
        }
      },

      "/device/:deviceId/authorized": {
        POST: async request => {
          const device = ownDeviceOf(request)
          const { authorized } = (await request.json()) as {
            authorized?: unknown
          }
          if (typeof authorized !== "boolean") {
            fail(400, "authorized must be a boolean")
          }
          device.authorized = authorized

          return new Response()
        }
      },

      "/device/:deviceId/name": {
        POST: async request => {
          const device = ownDeviceOf(request)
          const { name } = (await request.json()) as { name?: string }
          const label = (name || device.hostname)
            .toLowerCase()
            .replace(`.${SUFFIX}`, "")
          if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
            fail(400, `invalid device name "${name}"`)
          }
          device.name = `${label}.${SUFFIX}`

          return new Response()
        }
      },

      "/device/:deviceId/tags": {
        POST: async request => {
          const device = ownDeviceOf(request)
          const { tags } = (await request.json()) as { tags: string[] }
          checkTags(tags)
          device.tags = tags

          return new Response()
        }
      },

      "/device/:deviceId/key": {
        POST: async request => {
          const device = ownDeviceOf(request)
          const { keyExpiryDisabled } = (await request.json()) as {
            keyExpiryDisabled?: boolean
          }
          device.keyExpiryDisabled = keyExpiryDisabled === true

          return new Response()
        }
      },

      "/tailnet/:tailnet/users": {
        GET: () => Response.json({ users: users.map(presentUser) })
      },

      "/users/:userId": {
        GET: request => {
          const user = users.find(entry => entry.id === request.params.userId)

          return user
            ? Response.json(presentUser(user))
            : fail(404, "user not found")
        }
      },

      "/users/:userId/role": {
        POST: async request => {
          const user = otherUserOf(request, "change the role of")
          const { role } = (await request.json()) as { role: string }
          if (!ROLES.includes(role)) fail(400, `invalid role "${role}"`)

          if (role === "owner") {
            if (user.status === "needs-approval") {
              fail(400, "a pending user cannot be made the owner")
            }
            for (const entry of users) {
              if (entry.role === "owner") entry.role = "admin"
            }
          }
          user.role = role as TailscaleUser["role"]

          return new Response()
        }
      },

      "/users/:userId/approve": {
        POST: request => {
          const user = otherUserOf(request, "approve")
          if (user.status === "needs-approval") user.status = "active"

          return new Response()
        }
      },

      "/users/:userId/suspend": {
        POST: request => {
          const user = otherUserOf(request, "suspend")
          if (user.role === "owner") fail(400, "cannot suspend the owner")
          user.status = "suspended"

          return new Response()
        }
      },

      "/users/:userId/restore": {
        POST: request => {
          const user = otherUserOf(request, "restore")
          if (user.status !== "suspended") fail(400, "user is not suspended")
          user.status = "active"

          return new Response()
        }
      },

      "/users/:userId/delete": {
        POST: request => {
          const user = otherUserOf(request, "delete")
          if (user.role === "owner") fail(400, "cannot delete the owner")
          users = users.filter(entry => entry !== user)
          devices = devices.filter(
            device => device.user !== user.loginName || device.tags?.length
          )

          return new Response()
        }
      },

      "/tailnet/:tailnet/keys": {
        // revoked keys drop off the list, and only your own are on it without
        // all=true
        GET: request => {
          const all = new URL(request.url).searchParams.get("all") === "true"

          return Response.json({
            keys: keys.filter(
              key => !key.revoked && (all || key.userId === "u1")
            )
          })
        },
        POST: async request => {
          const body = (await request.json()) as Partial<TailscaleKey>
          const create = body.capabilities?.devices?.create
          if (!body.capabilities?.devices) {
            fail(400, "capabilities.devices is required")
          }
          if (!/^[\w -]{0,50}$/.test(body.description ?? "")) {
            fail(400, "invalid description")
          }
          checkTags(create?.tags ?? [])
          const byClient = accessOf(request) === "client"
          if (byClient && !create?.tags?.length) {
            fail(400, "OAuth clients can only create keys with tags")
          }

          const seconds = body.expirySeconds ?? (90 * DAY) / 1000
          const id = `k${crypto.randomUUID().slice(0, 8)}CNTRL`
          const key: TailscaleKey = {
            id,
            keyType: "auth",
            description: body.description ?? "",
            created: new Date().toISOString(),
            expires: new Date(Date.now() + seconds * 1000).toISOString(),
            expirySeconds: seconds,
            // the tailnet owns what an OAuth client makes
            userId: byClient ? undefined : "u1",
            capabilities: body.capabilities
          }
          keys.push(key)

          return Response.json({ ...key, key: `tskey-auth-${id}-secret` })
        }
      },

      "/tailnet/:tailnet/keys/:keyId": {
        GET: request => {
          const key = keys.find(entry => entry.id === request.params.keyId)

          return key ? Response.json(key) : fail(404, "key not found")
        },
        DELETE: request => {
          const key = keys.find(entry => entry.id === request.params.keyId)
          if (!key) fail(404, "key not found")
          key.revoked = new Date().toISOString()
          key.invalid = true

          return new Response()
        }
      },

      "/tailnet/:tailnet/acl": {
        GET: request => policyResponse(request),
        POST: async request => {
          const expected = request.headers.get("if-match")
          if (expected && expected !== etagOf(policy)) {
            fail(412, "precondition failed, invalid old hash")
          }

          const text = await request.text()
          const parsed = parsePolicy(text)
          const data = runTests(parsed, parsed.tests ?? [])
          if (data.length) {
            throw new ApiFailure(400, { message: "test(s) failed", data })
          }
          policy = text

          return policyResponse(request)
        }
      },

      "/tailnet/:tailnet/acl/validate": {
        // reports failing tests with a 200, and an empty object when all is well
        POST: async request => {
          const text = await request.text()
          const candidate = text.trimStart().startsWith("[")
            ? {
                policy: parsePolicy(policy),
                tests: Bun.JSONC.parse(text) as PolicyTest[]
              }
            : { policy: parsePolicy(text), tests: undefined }
          const data = runTests(
            candidate.policy,
            candidate.tests ?? candidate.policy.tests ?? []
          )

          return Response.json(
            data.length ? { message: "test(s) failed", data } : {}
          )
        }
      },

      "/tailnet/:tailnet/dns/nameservers": {
        GET: () => Response.json({ dns: nameservers }),
        POST: async request => {
          const { dns } = (await request.json()) as { dns: string[] }
          nameservers = dns
          if (!dns.length) magicDNS = false

          return Response.json({ dns: nameservers, magicDNS })
        }
      },

      "/tailnet/:tailnet/dns/preferences": {
        GET: () => Response.json({ magicDNS }),
        POST: async request => {
          const wanted = (await request.json()) as { magicDNS: boolean }
          if (wanted.magicDNS && !nameservers.length) {
            fail(400, "MagicDNS needs at least one nameserver")
          }
          magicDNS = wanted.magicDNS

          return Response.json({ magicDNS })
        }
      },

      "/tailnet/:tailnet/dns/searchpaths": {
        GET: () => Response.json({ searchPaths }),
        POST: async request => {
          const body = (await request.json()) as { searchPaths: string[] }
          searchPaths = body.searchPaths

          return Response.json({ searchPaths })
        }
      },

      "/tailnet/:tailnet/dns/split-dns": {
        GET: () => Response.json(splitDns),
        PATCH: async request => {
          splitDns = withoutNull({
            ...splitDns,
            ...((await request.json()) as Record<string, string[] | null>)
          })

          return Response.json(splitDns)
        },
        PUT: async request => {
          splitDns = withoutNull(
            (await request.json()) as Record<string, string[] | null>
          )

          return Response.json(splitDns)
        }
      },

      "/tailnet/:tailnet/dns/configuration": {
        GET: () => Response.json(dnsConfiguration()),
        POST: async request => {
          const wanted = (await request.json()) as Partial<DnsConfiguration>
          const domains = Object.entries(wanted.splitDNS ?? {})
          const resolvers = [
            wanted.nameservers ?? [],
            ...domains.map(([, list]) => list)
          ]

          nameservers = (wanted.nameservers ?? []).map(entry => entry.address)
          splitDns = Object.fromEntries(
            domains.map(([domain, list]) => [
              domain,
              list.map(entry => entry.address)
            ])
          )
          exitNodeResolvers.clear()
          for (const resolver of resolvers.flat()) {
            if (resolver.useWithExitNode)
              exitNodeResolvers.add(resolver.address)
          }
          searchPaths = wanted.searchPaths ?? []
          magicDNS = wanted.preferences?.magicDNS ?? false
          overrideLocalDNS = wanted.preferences?.overrideLocalDNS ?? false

          return Response.json(dnsConfiguration())
        }
      },

      "/tailnet/:tailnet/settings": {
        GET: () => Response.json(settings),
        PATCH: async request => {
          const patch = (await request.json()) as TailnetSettings
          if ("regionalRoutingOn" in patch && "routeSelection" in patch) {
            fail(
              400,
              "set either regionalRoutingOn or routeSelection, not both"
            )
          }

          const days = patch.devicesKeyDurationDays
          if (days !== undefined && (days < 1 || days > 180)) {
            fail(400, "devicesKeyDurationDays must be between 1 and 180")
          }

          const minutes = patch.adminConsoleSessionTimeoutMinutes
          if (minutes !== undefined && (minutes < 0 || minutes > 43200)) {
            fail(
              400,
              "adminConsoleSessionTimeoutMinutes must be between 0 and 43200"
            )
          }

          settings = { ...settings, ...patch }
          if (patch.routeSelection) {
            settings.regionalRoutingOn =
              patch.routeSelection.startsWith("regional")
          }

          return Response.json(settings)
        }
      }
    }),
    fetch: () =>
      Response.json({ message: "404 page not found" }, { status: 404 })
  })

  type Handler = (
    // the route table is keyed by plain strings, so the params are not inferred
    request: Bun.BunRequest<"/:tailnet/:deviceId/:userId/:keyId">
  ) => Response | Promise<Response>

  /** Mounts every route under `/api/v2`, all but the login behind a check. */
  function withAuth(routes: Record<string, Record<string, Handler>>) {
    const guard =
      (handler: Handler): Handler =>
      async request => {
        const url = new URL(request.url)
        requests.push(`${request.method} ${url.pathname.slice(7)}${url.search}`)

        try {
          if (!accessOf(request)) fail(401, "API token invalid")

          const { tailnet } = request.params
          if (tailnet && tailnet !== "-" && tailnet !== TAILNET) {
            fail(404, "tailnet not found")
          }

          return await handler(request)
        } catch (error) {
          if (error instanceof ApiFailure) {
            return Response.json(error.body, { status: error.status })
          }
          if (error instanceof SyntaxError) {
            return Response.json({ message: "invalid JSON" }, { status: 400 })
          }

          throw error
        }
      }

    const guarded = Object.fromEntries(
      Object.entries(routes).map(([path, methods]) => [
        `/api/v2${path}`,
        Object.fromEntries(
          Object.entries(methods).map(([method, handler]) => [
            method,
            guard(handler)
          ])
        )
      ])
    )

    return { ...guarded, "/api/v2/oauth/token": { POST: issueToken } }
  }

  /** Who is asking: a person with an API key, the OAuth client, or nobody. */
  function accessOf(request: Request): "user" | "client" | null {
    const [scheme, value = ""] =
      request.headers.get("authorization")?.split(" ") ?? []
    const token = scheme === "Basic" ? atob(value).replace(/:$/, "") : value
    if (token === MOCK_API_KEY) return "user"

    return (tokens.get(token) ?? 0) > Date.now() ? "client" : null
  }

  async function issueToken(request: Request): Promise<Response> {
    requests.push("POST /oauth/token")

    const form = new URLSearchParams(await request.text())
    if (
      form.get("client_id") !== MOCK_OAUTH_CLIENT.clientId ||
      form.get("client_secret") !== MOCK_OAUTH_CLIENT.clientSecret
    ) {
      return Response.json({ message: "API token invalid" }, { status: 401 })
    }

    const token = `tskey-mock-${crypto.randomUUID()}`
    tokens.set(token, Date.now() + tokenLifetime * 1000)

    return Response.json({
      access_token: token,
      token_type: "Bearer",
      expires_in: tokenLifetime,
      scope: "all"
    })
  }

  return {
    baseUrl: `http://127.0.0.1:${server.port}/api/v2`,
    requests,
    /** Ends every access token early, as revoking the OAuth client would. */
    revokeTokens: () => tokens.clear(),
    stop: () => server.stop(true)
  }
}

function withoutNull(
  domains: Record<string, string[] | null>
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(domains).flatMap(([domain, servers]) =>
      servers?.length ? [[domain, servers]] : []
    )
  )
}

if (import.meta.main) {
  const { baseUrl } = startMock({ port: Number(process.argv[2] ?? 8089) })

  console.log(`Tailscale API mock on ${baseUrl}, key ${MOCK_API_KEY}`)
}
