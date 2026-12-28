import { afterAll, describe, expect, mock, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

/** In every place a secret can be, and in keys nobody has heard of yet. */
const SECRET = "hunter22"

const CONFIG = `server_url: http://admin:${SECRET}@headscale.example.com
listen_addr: 127.0.0.1:8080
metrics_listen_addr: ""
unheard_of: ${SECRET}
noise:
  private_key_path: /var/lib/headscale/noise.key
  private_key: ${SECRET}
prefixes:
  v4: 100.64.0.0/10
  unheard_of: ${SECRET}
derp:
  server:
    enabled: true
    region_id: 999
    region_name: Test
    unheard_of: ${SECRET}
  urls:
    - https://me:${SECRET}@relay.example.com/map
    - https://relay.example.com/map?token=${SECRET}
database:
  type: postgres
  postgres:
    host: db.example.com
    name: headscale
    user: headscale
    pass: ${SECRET}
oidc:
  issuer: https://me:${SECRET}@sso.example.com
  client_id: headscale
  client_secret: ${SECRET}
  allowed_domains: [example.com]
  extra_params:
    hint: ${SECRET}
cli:
  api_key: ${SECRET}
dns:
  base_domain: tail.example.com
  nameservers:
    global: [1.1.1.1]
  unheard_of: ${SECRET}
log:
  level: info
  unheard_of: ${SECRET}
`

const folder = await mkdtemp(join(tmpdir(), "panescale-pages-"))
const path = join(folder, "config.yaml")

const headscale = Bun.serve({
  port: 0,
  routes: {
    "/version": Response.json({ version: "v0.29.9" }),
    "/health": Response.json({ status: "pass" }),
    "/api/v1/health": Response.json({ databaseConnectivity: true }),
    "/api/v1/user": Response.json({ users: [] }),
    "/api/v1/node": Response.json({ nodes: [] }),
    "/api/v1/preauthkey": Response.json({ preAuthKeys: [] }),
    "/api/v1/apikey": Response.json({ apiKeys: [] }),
    "/api/v1/policy": Response.json({
      policy: "{}",
      updatedAt: "2026-01-01T00:00:00Z"
    })
  }
})

mock.module("$app/env/private", () => ({
  HEADSCALE_URL: headscale.url.origin,
  HEADSCALE_API_KEY: `key-${SECRET}`,
  HEADSCALE_CONFIG_PATH: path,
  HEADSCALE_RESTART: `command:curl -H "authorization: ${SECRET}" localhost`,
  DOCKER_SOCKET: "/var/run/docker.sock",
  TAILSCALE_API_KEY: undefined,
  TAILSCALE_API_URL: undefined,
  TAILSCALE_OAUTH_CLIENT_ID: undefined,
  TAILSCALE_OAUTH_CLIENT_SECRET: undefined,
  TAILSCALE_TAILNET: "-",
  PANESCALE_DATA_DIR: join(folder, "data")
}))

mock.module("$app/server", () => ({
  getRequestEvent: () => ({ locals: { planes: servers.serverPlanes } })
}))

const servers = await import("#lib/server/planes.ts")

const PAGES = ["access", "dns", "settings", "machines", "keys"] as const

/** Pages that only take the address machines connect to from the config. */
const JOIN_PAGES: string[] = ["machines", "keys"]

/** What the browser gets, whoever is signed in. */
async function dataOf(page: (typeof PAGES)[number]): Promise<string> {
  const { load } = await import(
    `../../src/routes/(app)/[plane=plane]/${page}/+page.server.ts`
  )

  return JSON.stringify(await load({ params: { plane: "headscale" } }))
}

afterAll(async () => {
  await headscale.stop(true)
  await rm(folder, { recursive: true })
})

describe("no page sends a secret from the config", () => {
  test.each(PAGES)("%s", async page => {
    await writeFile(path, CONFIG)
    const data = await dataOf(page)

    expect(data).not.toContain(SECRET)
    // or it would pass for a page that shows nothing at all
    if (page === "dns") expect(data).toContain("tail.example.com")
    if (page === "settings") expect(data).toContain("db.example.com")
    if (JOIN_PAGES.includes(page)) {
      expect(data).toContain('"loginServer":"http://headscale.example.com"')
    }
  })

  test.each(PAGES)("%s, when the file is broken", async page => {
    await writeFile(path, `${CONFIG}\n  :${SECRET} ]\n`)
    const data = await dataOf(page)

    expect(data).not.toContain(SECRET)
    if (JOIN_PAGES.includes(page)) {
      expect(data).toContain(`"loginServer":"${headscale.url.origin}"`)
    } else if (page !== "access") expect(data).toContain("unreadable")
  })
})
