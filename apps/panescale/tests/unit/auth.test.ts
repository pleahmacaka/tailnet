import { describe, expect, setSystemTime, test } from "bun:test"
import { type AccessEnv, readAccess } from "#lib/server/auth/config.ts"
import { keyName, kindOfKey } from "#lib/server/auth/keys.ts"
import { checkPassword } from "#lib/server/auth/password.ts"
import { readPerson, roleOf } from "#lib/server/auth/people.ts"
import {
  isLoopback,
  isSameOrigin,
  loginPath,
  refuseRemote,
  safeNext
} from "#lib/server/auth/requests.ts"
import { Sealer } from "#lib/server/auth/seal.ts"
import { SESSION_SECONDS, Sessions } from "#lib/server/auth/sessions.ts"
import { Throttle } from "#lib/server/auth/throttle.ts"

const SECRET = "0123456789abcdef0123456789abcdef"

function env(extra: Partial<AccessEnv> = {}): AccessEnv {
  return {
    TAILSCALE_TAILNET: "-",
    PANESCALE_KEY_SIGN_IN: true,
    OIDC_SCOPES: "openid profile email",
    OIDC_GROUPS_CLAIM: "groups",
    ...extra
  }
}

const KEYS = {
  headscale: `hskey-api-Zp__Ux-VlDt1-${"s-ecret_".repeat(8)}`,
  old: `sSVFqRqEIQ.${"s-ecret_".repeat(5)}`,
  tailscale: "tskey-api-kAbCdEf123CNTRL-sEcReT"
}

const OIDC = {
  ORIGIN: "https://panescale.example.com",
  OIDC_ISSUER: "https://auth.example.com",
  OIDC_CLIENT_ID: "panescale",
  OIDC_ADMINS: "Alice@Example.com, group:netops",
  OIDC_VIEWERS: "group:staff"
}

describe("settings", () => {
  test("turn nothing on by themselves", () => {
    expect(readAccess(env())).toEqual({
      origin: undefined,
      keys: {},
      password: undefined,
      oidc: undefined,
      isOpenHere: true
    })
  })

  test("take the API keys of the servers they name", () => {
    const keys = (extra: Partial<AccessEnv>) => readAccess(env(extra)).keys
    const headscale = "https://headscale.example.com"

    expect(keys({ HEADSCALE_URL: headscale })).toEqual({ headscale })
    expect(keys({ HEADSCALE_API_KEY: "hskey-api-x" })).toEqual({
      headscale: "http://127.0.0.1:8080"
    })
    expect(keys({ TAILSCALE_TAILNET: "example.com" })).toEqual({
      tailscale: "example.com"
    })
    expect(
      keys({ HEADSCALE_URL: headscale, PANESCALE_KEY_SIGN_IN: false })
    ).toEqual({})
  })

  test("never take a Tailscale key without a tailnet to compare it with", () => {
    // anyone can make a tailnet of their own, and an API key for that one
    expect(readAccess(env({ TAILSCALE_API_KEY: "tskey-api-x" })).keys).toEqual(
      {}
    )
  })

  test("let people at this computer in only when there is no need to ask", () => {
    const isOpen = (extra: Partial<AccessEnv>) =>
      readAccess(env(extra)).isOpenHere
    const url = { HEADSCALE_URL: "https://headscale.example.com" }

    expect(isOpen(url)).toBe(false)
    expect(isOpen({ ...url, HEADSCALE_API_KEY: "hskey-api-x" })).toBe(true)
    expect(isOpen({ ...url, PANESCALE_KEY_SIGN_IN: false })).toBe(true)
    expect(isOpen({ PANESCALE_PASSWORD: "correct horse" })).toBe(false)
    expect(isOpen(OIDC)).toBe(false)
  })

  test("read both ways of signing in", () => {
    const access = readAccess(
      env({ ...OIDC, PANESCALE_PASSWORD: "correct horse" })
    )

    expect(access.password).toEqual({ admin: { plain: "correct horse" } })
    expect(access.oidc?.admins).toEqual({
      emails: ["alice@example.com"],
      groups: ["netops"]
    })
    expect(access.oidc?.redirectUri.href).toBe(
      "https://panescale.example.com/login/callback"
    )
  })

  const mistakes: [string, Partial<AccessEnv>, string][] = [
    ["a short password", { PANESCALE_PASSWORD: "short" }, "8 characters"],
    [
      "a password given twice",
      { PANESCALE_PASSWORD: "correct horse", PANESCALE_PASSWORD_HASH: "x" },
      "not both"
    ],
    [
      "a hash that lost its dollar signs",
      { PANESCALE_PASSWORD_HASH: "=19=65536,t=2,p=1" },
      "escaping"
    ],
    [
      "one password for both roles",
      {
        PANESCALE_PASSWORD: "correct horse",
        PANESCALE_VIEWER_PASSWORD: "correct horse"
      },
      "must differ"
    ],
    ["a weak secret", { PANESCALE_SESSION_SECRET: "x" }, "32 characters"],
    ["an issuer alone", { OIDC_ISSUER: OIDC.OIDC_ISSUER }, "OIDC_CLIENT_ID"],
    ["an admin list alone", { OIDC_ADMINS: "a@b.c" }, "OIDC_ISSUER"],
    ["no origin", { ...OIDC, ORIGIN: undefined }, "ORIGIN"],
    ["an origin without a scheme", { ORIGIN: "panescale.lan" }, "ORIGIN"],
    [
      "nobody with access",
      { ...OIDC, OIDC_ADMINS: undefined, OIDC_VIEWERS: undefined },
      "nobody has access"
    ],
    ["a bare name in a list", { ...OIDC, OIDC_ADMINS: "alice" }, '"alice"']
  ]
  for (const [name, extra, message] of mistakes) {
    test(`refuse ${name}`, () => {
      expect(() => readAccess(env(extra))).toThrow(message)
    })
  }
})

describe("sealing", () => {
  const sealer = new Sealer(SECRET)

  test("returns what went in", async () => {
    const token = await sealer.seal("a", { hello: "world" }, 60)

    expect(await sealer.open<unknown>("a", token)).toEqual({ hello: "world" })
    expect(Buffer.from(token, "base64url").toString()).not.toContain("hello")
  })

  test("refuses any altered byte", async () => {
    const bytes = Buffer.from(await sealer.seal("a", 1, 60), "base64url")

    for (const index of bytes.keys()) {
      const altered = Buffer.from(bytes)
      altered[index] = (altered[index] ?? 0) ^ 1
      expect(await sealer.open("a", altered.toString("base64url"))).toBeNull()
    }
  })

  test("refuses rubbish", async () => {
    for (const token of ["", "x", "....", "A".repeat(5000)]) {
      expect(await sealer.open("a", token)).toBeNull()
    }
  })

  test("refuses another purpose and another secret", async () => {
    const token = await sealer.seal("a", 1, 60)

    expect(await sealer.open("b", token)).toBeNull()
    expect(await new Sealer(`${SECRET}0`).open("a", token)).toBeNull()
  })

  test("refuses a value that ran out", async () => {
    const token = await sealer.seal("a", 1, 60)
    try {
      setSystemTime(Date.now() + 59_000)
      expect(await sealer.open<number>("a", token)).toBe(1)
      setSystemTime(Date.now() + 2000)
      expect(await sealer.open("a", token)).toBeNull()
    } finally {
      setSystemTime()
    }
  })
})

describe("sessions", () => {
  const sealer = new Sealer(SECRET)
  const make = (extra: Partial<AccessEnv>) =>
    new Sessions(readAccess(env(extra)), sealer)

  const passwords = {
    PANESCALE_PASSWORD: "correct horse",
    PANESCALE_VIEWER_PASSWORD: "just looking"
  }
  const alice = {
    subject: "u1",
    name: "Alice",
    email: "alice@example.com",
    groups: ["staff", "chess"]
  }

  test("give a password user the role it opened", async () => {
    const sessions = make(passwords)

    expect(await sessions.read(await sessions.forPassword("viewer"))).toEqual({
      user: { id: "viewer", role: "viewer", via: "password" }
    })
  })

  test("hold the keys, and name them without the secret", async () => {
    const sessions = make({ HEADSCALE_URL: "https://headscale.example.com" })
    const token = await sessions.forKeys({ headscale: KEYS.headscale })

    expect(await sessions.read(token)).toEqual({
      user: { id: "hskey-api-Zp__Ux-VlDt1", role: "admin", via: "key" },
      keys: { headscale: KEYS.headscale }
    })
    expect(Buffer.from(token, "base64url").toString()).not.toContain("hskey")
  })

  test("end when the server behind their key changes", async () => {
    const url = { HEADSCALE_URL: "https://headscale.example.com" }
    const token = await make(url).forKeys({ headscale: KEYS.headscale })
    const others = [
      { HEADSCALE_URL: "https://other.example.com" },
      { ...url, PANESCALE_KEY_SIGN_IN: false },
      passwords
    ]

    for (const other of others) {
      expect(await make(other).read(token)).toBeNull()
    }
  })

  test("end when their own password changes", async () => {
    const before = make(passwords)
    const admin = await before.forPassword("admin")
    const viewer = await before.forPassword("viewer")
    const after = make({ ...passwords, PANESCALE_PASSWORD: "battery staple" })

    expect(await after.read(admin)).toBeNull()
    expect((await after.read(viewer))?.user.role).toBe("viewer")
    expect(await make({}).read(viewer)).toBeNull()
  })

  test("follow the lists, not the role at sign-in", async () => {
    const token = await make(OIDC).forPerson(alice)

    expect(await make(OIDC).read(token)).toEqual({
      user: { id: "alice@example.com", role: "admin", via: "oidc" }
    })

    const demoted = make({ ...OIDC, OIDC_ADMINS: "boss@example.com" })
    expect((await demoted.read(token))?.user.role).toBe("viewer")

    const removed = make({
      ...OIDC,
      OIDC_ADMINS: "boss@example.com",
      OIDC_VIEWERS: undefined
    })
    expect(await removed.read(token)).toBeNull()
  })

  test("end when the provider changes or is turned off", async () => {
    const token = await make(OIDC).forPerson(alice)
    const moved = make({ ...OIDC, OIDC_ISSUER: "https://other.example.com" })

    expect(await moved.read(token)).toBeNull()
    expect(await make(passwords).read(token)).toBeNull()
  })

  test("end after their lifetime", async () => {
    const sessions = make(passwords)
    const token = await sessions.forPassword("admin")
    try {
      setSystemTime(Date.now() + SESSION_SECONDS * 1000 + 1)
      expect(await sessions.read(token)).toBeNull()
    } finally {
      setSystemTime()
    }
  })

  test("fit in a cookie however many groups someone has", async () => {
    const groups = Array.from({ length: 2000 }, (_, index) => `group-${index}`)
    const token = await make(OIDC).forPerson({
      ...alice,
      groups: [...groups, "netops"]
    })

    expect(token.length).toBeLessThan(1000)
  })
})

describe("API keys", () => {
  test("are told apart by how they are written", () => {
    expect(kindOfKey(KEYS.headscale)).toBe("headscale")
    expect(kindOfKey(KEYS.old)).toBe("headscale")
    expect(kindOfKey(KEYS.tailscale)).toBe("tailscale")
  })

  test("are nothing that could be a password or another key", () => {
    for (const text of [
      "",
      "correct horse",
      "my.password",
      "hskey-api-",
      `hskey-auth-${"a".repeat(12)}-${"b".repeat(64)}`,
      "tskey-auth-kAbCdEf123CNTRL-secret",
      "tskey-client-kAbCdEf123CNTRL-secret",
      `${KEYS.headscale} and more`,
      `${KEYS.tailscale}\nx-header: 1`
    ]) {
      expect(kindOfKey(text)).toBeNull()
    }
  })

  test("go by the part their server lists", () => {
    expect(keyName(KEYS.headscale)).toBe("hskey-api-Zp__Ux-VlDt1")
    expect(keyName(KEYS.old)).toBe("sSVFqRqEIQ")
    expect(keyName(KEYS.tailscale)).toBe("tskey-api-kAbCdEf123CNTRL")
    expect(keyName("something else")).toBe("API key")
  })
})

describe("roles", () => {
  const lists = {
    admins: { emails: ["alice@example.com"], groups: ["netops"] },
    viewers: { emails: ["bob@example.com"], groups: ["staff"] }
  }
  const role = (claims: Record<string, unknown>) =>
    roleOf(readPerson({ sub: "u1", ...claims }, "groups"), lists)

  test("come from emails and groups", () => {
    expect(role({ email: "ALICE@example.com" })).toBe("admin")
    expect(role({ email: "bob@example.com" })).toBe("viewer")
    expect(role({ groups: ["staff"] })).toBe("viewer")
    expect(role({ groups: "netops" })).toBe("admin")
  })

  test("give the higher of two", () => {
    expect(role({ email: "bob@example.com", groups: ["netops"] })).toBe("admin")
  })

  test("are nothing for everyone else", () => {
    expect(role({})).toBeNull()
    expect(role({ email: "eve@example.com", groups: ["chess"] })).toBeNull()
    expect(role({ groups: [{ name: "netops" }, 1, null] })).toBeNull()
  })

  test("need an email that is not marked unverified", () => {
    const email = "alice@example.com"

    expect(role({ email, email_verified: true })).toBe("admin")
    expect(role({ email, email_verified: false })).toBeNull()
    expect(role({ email, email_verified: "false" })).toBeNull()
  })

  test("do not mix up a group and an email", () => {
    expect(role({ groups: ["alice@example.com"] })).toBeNull()
    expect(role({ email: "group:netops" })).toBeNull()
  })
})

describe("passwords", () => {
  test("open the role they belong to", async () => {
    const hash = await Bun.password.hash("correct horse", {
      algorithm: "argon2id",
      memoryCost: 1024,
      timeCost: 1
    })

    for (const admin of [{ hash }, { plain: "correct horse" }]) {
      const access = { admin, viewer: "just looking" }
      expect(await checkPassword("correct horse", access)).toBe("admin")
      expect(await checkPassword("just looking", access)).toBe("viewer")
      expect(await checkPassword("correct hors", access)).toBeNull()
      expect(await checkPassword("", access)).toBeNull()
    }
  })

  test("never match one that is not set", async () => {
    expect(await checkPassword("", { viewer: "just looking" })).toBeNull()
    expect(
      await checkPassword("", { admin: { plain: "correct horse" } })
    ).toBeNull()
  })
})

describe("throttling", () => {
  /** Uses up the attempts that cost nothing. */
  function exhaust(throttle: Throttle, address: string, now = 0) {
    for (let count = 0; count < 5; count += 1) {
      expect(throttle.attempt(address, now)).toBe(0)
    }
  }

  test("waits longer after each failure, up to a limit", () => {
    const throttle = new Throttle()
    exhaust(throttle, "a")

    let now = 0
    const waits = Array.from({ length: 10 }, () => {
      const wait = throttle.attempt("a", now)
      now += wait * 1000
      expect(throttle.attempt("a", now)).toBe(0)

      return wait
    })
    expect(waits).toEqual([5, 10, 20, 40, 80, 160, 320, 640, 900, 900])
  })

  test("counts attempts that have not been answered yet", () => {
    const throttle = new Throttle()
    exhaust(throttle, "a")

    expect(throttle.attempt("a", 0)).toBeGreaterThan(0)
  })

  test("keeps addresses apart, but not neighbours in one IPv6 network", () => {
    const throttle = new Throttle()
    exhaust(throttle, "2001:db8::1")

    expect(throttle.attempt("10.0.0.1", 0)).toBe(0)
    expect(throttle.attempt("2001:db8:0:1::1", 0)).toBe(0)
    expect(throttle.attempt("2001:0db8:0:0:ffff::9", 0)).toBeGreaterThan(0)
  })

  test("keeps IPv4 addresses apart when they arrive as IPv6", () => {
    const throttle = new Throttle()
    exhaust(throttle, "::ffff:10.0.0.1")

    expect(throttle.attempt("::ffff:10.0.0.2", 0)).toBe(0)
  })

  test("forgets after a right password, or an hour", () => {
    const throttle = new Throttle()
    exhaust(throttle, "a")
    throttle.clear("a")
    exhaust(throttle, "a")

    expect(throttle.attempt("a", 5000 + 3_600_000)).toBe(0)
    expect(throttle.attempt("a", 5000 + 3_600_000)).toBe(0)
  })

  test("a viewer signing in does not reset guesses at the admin", () => {
    const throttle = new Throttle()
    for (let round = 0; round < 4; round += 1) {
      expect(throttle.attempt("a", 0)).toBe(0)
      expect(throttle.attempt("a", 0)).toBe(0)
      throttle.forgive("a")
    }

    expect(throttle.attempt("a", 0)).toBe(0)
    expect(throttle.attempt("a", 0)).toBeGreaterThan(0)
  })
})

describe("local use", () => {
  const ask = (
    headers: Record<string, string>,
    peer: string | undefined = "127.0.0.1",
    origin?: string
  ) =>
    refuseRemote({
      peer,
      headers: new Headers(headers),
      origin: origin ? new URL(origin) : undefined
    })

  test("knows this computer", () => {
    expect(
      ["127.0.0.1", "127.8.8.8", "::1", "::ffff:127.0.0.1"].every(isLoopback)
    ).toBe(true)
    expect(
      ["10.0.0.1", "::2", "::ffff:10.0.0.1", "127.evil", "", undefined].some(
        isLoopback
      )
    ).toBe(false)
  })

  test("serves localhost by any of its names", () => {
    for (const host of ["localhost:3000", "127.0.0.1", "[::1]:3000"]) {
      expect(ask({ host })).toBeNull()
    }
    expect(
      ask({ host: "localhost" }, "127.0.0.1", "http://localhost")
    ).toBeNull()
  })

  test("refuses other computers, whatever they claim", () => {
    const host = "localhost"

    expect(ask({ host }, "192.168.1.9")).toBe("address")
    expect(ask({ host, "x-forwarded-for": "127.0.0.1" }, "10.0.0.1")).toBe(
      "address"
    )
    expect(
      refuseRemote({ peer: undefined, headers: new Headers({ host }) })
    ).toBe("address")
  })

  test("refuses names that were pointed here", () => {
    for (const host of [
      "evil.example",
      "localhost.evil.example",
      "127.0.0.1.nip.io",
      "localhost@evil.example",
      "[::1]evil"
    ]) {
      expect(ask({ host })).toBe("host")
    }
    expect(ask({})).toBe("host")
  })

  test("notices a proxy that rewrites the host", () => {
    const host = "127.0.0.1:3000"
    const from = (referer: string) =>
      ask({ host, referer, "sec-fetch-site": "same-origin" })

    expect(from("https://panescale.example.com/headscale/dns")).toBe("proxy")
    expect(from("http://localhost:3000/headscale/dns")).toBeNull()
    // a link on another site is not a sign of anything
    expect(ask({ host, referer: "http://wiki.lan/" })).toBeNull()
  })

  test("refuses reverse proxies on the same machine", () => {
    const host = "127.0.0.1:3000"

    expect(ask({ host, "x-forwarded-for": "10.0.0.1" })).toBe("proxy")
    expect(ask({ host, forwarded: "for=10.0.0.1" })).toBe("proxy")
    expect(ask({ host, connection: "close" })).toBe("proxy")
    expect(ask({ host }, "127.0.0.1", "https://panescale.example.com")).toBe(
      "proxy"
    )
  })
})

describe("form senders", () => {
  const url = new URL("https://127.0.0.1:3000/headscale/users")
  const check = (headers: Record<string, string>, origin?: string) =>
    isSameOrigin(
      new Headers(headers),
      url,
      origin ? new URL(origin) : undefined
    )

  test("our own pages, on http and https", () => {
    expect(check({ origin: "http://127.0.0.1:3000" })).toBe(true)
    expect(
      check({
        origin: "https://127.0.0.1:3000",
        "sec-fetch-site": "same-origin"
      })
    ).toBe(true)
  })

  test("nobody else", () => {
    expect(check({})).toBe(false)
    expect(check({ origin: "null" })).toBe(false)
    expect(check({ origin: "http://127.0.0.1:4000" })).toBe(false)
    expect(check({ origin: "https://evil.example" })).toBe(false)
    for (const site of ["cross-site", "same-site"]) {
      expect(
        check({ origin: "http://127.0.0.1:3000", "sec-fetch-site": site })
      ).toBe(false)
    }
  })

  test("exactly ORIGIN when it is set", () => {
    const origin = "https://panescale.example.com/"

    expect(check({ origin: "https://panescale.example.com" }, origin)).toBe(
      true
    )
    expect(check({ origin: "http://panescale.example.com" }, origin)).toBe(
      false
    )
    expect(check({ origin: "http://127.0.0.1:3000" }, origin)).toBe(false)
  })
})

describe("next", () => {
  test("keeps places on this site", () => {
    expect(safeNext("/headscale/machines?q=db#top")).toBe(
      "/headscale/machines?q=db#top"
    )
    expect(safeNext("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example")
  })

  test("goes home for anything else", () => {
    for (const value of [
      null,
      undefined,
      "",
      "headscale",
      "//evil.example",
      "///evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/.//evil.example",
      "/a/..//evil.example",
      "https://evil.example",
      "javascript:alert(1)",
      " //evil.example",
      "/login",
      "/login?next=/x",
      "/logout"
    ]) {
      expect(safeNext(value)).toBe("/")
    }
  })

  test("remembers the page behind a form, not its action", () => {
    const path = (value: string) =>
      loginPath(new URL(value, "https://panescale.example.com"))

    expect(path("/")).toBe("/login")
    expect(path("/headscale/users?q=al&/create")).toBe(
      "/login?next=%2Fheadscale%2Fusers%3Fq%3Dal"
    )
    expect(path("/headscale/users?/create")).toBe(
      "/login?next=%2Fheadscale%2Fusers"
    )
  })

  test("asks for the key of one server", () => {
    const url = new URL("https://panescale.example.com/tailscale/keys")

    expect(loginPath(url, "tailscale")).toBe(
      "/login?add=tailscale&next=%2Ftailscale%2Fkeys"
    )
  })
})
