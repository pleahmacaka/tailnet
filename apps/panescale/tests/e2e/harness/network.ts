import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Headscale } from "@tailnet/headscale"
import { Tailscaled } from "@tailnet/tailscaled"
import { parse, stringify } from "yaml"
import { Daemon, freePorts, run, until } from "./process.ts"

const TEMPLATE = join(import.meta.dir, "../../../../../nix/headscale.yaml")

const POLICY = `{
  // who may use which tag
  "tagOwners": { "tag:server": ["alice@"], "tag:edge": ["alice@"] },
  "acls": [
    { "action": "accept", "src": ["*"], "dst": ["*:*"] }
  ]
}
`

interface NodeOptions {
  /** Whose key registers it. Leave out for a tagged node. */
  user?: string
  tags?: string[]
  routes?: string[]
}

/** A real machine: its own tailscaled, joined to the network's Headscale. */
export interface TestNode {
  name: string
  socket: string
  daemon: Tailscaled
}

/**
 * A Headscale and as many tailscaled nodes as a test asks for, on loopback and
 * in a temporary directory of their own.
 */
export class Network {
  readonly nodes = new Map<string, TestNode>()

  private constructor(
    readonly directory: string,
    readonly url: string,
    readonly apiKey: string,
    /** Talks to the server directly, to check what the interface claims. */
    readonly headscale: Headscale,
    private server: Daemon
  ) {}

  static async start(): Promise<Network> {
    const directory = await mkdtemp(join(tmpdir(), "panescale-e2e-"))
    const [http, metrics, grpc, stun] = await freePorts(4)
    const url = `http://127.0.0.1:${http}`

    const config = parse(await readFile(TEMPLATE, "utf8"))
    config.server_url = url
    config.listen_addr = `127.0.0.1:${http}`
    config.metrics_listen_addr = `127.0.0.1:${metrics}`
    config.grpc_listen_addr = `127.0.0.1:${grpc}`
    config.derp.server.stun_listen_addr = `127.0.0.1:${stun}`
    await writeFile(join(directory, "config.yaml"), stringify(config))

    const server = await Network.serve(directory, url)
    const created = await run(
      ["headscale", "--config", "config.yaml", "apikeys", "create"],
      directory
    )
    const apiKey = created.split("\n").at(-1) ?? ""
    const headscale = new Headscale({ url, apiKey })

    for (const name of ["alice", "bob"]) await headscale.users.create({ name })
    await headscale.policy.set(POLICY)

    return new Network(directory, url, apiKey, headscale, server)
  }

  private static serve(directory: string, url: string): Promise<Daemon> {
    return Daemon.start({
      name: "headscale",
      command: ["headscale", "--config", "config.yaml", "serve"],
      cwd: directory,
      ready: async () => (await fetch(`${url}/health`)).ok
    })
  }

  get configPath(): string {
    return join(this.directory, "config.yaml")
  }

  /** What PaneScale needs to manage this network. */
  get env(): Record<string, string> {
    return {
      HEADSCALE_URL: this.url,
      HEADSCALE_API_KEY: this.apiKey,
      HEADSCALE_CONFIG_PATH: this.configPath
    }
  }

  /** Restarts Headscale, which is when it reads its config file. */
  async restart() {
    await this.server.stop()
    this.server = await Network.serve(this.directory, this.url)
  }

  /** Starts a machine that has not joined anything yet. */
  async spawn(name: string): Promise<TestNode> {
    const socket = join(this.directory, `${name}.sock`)
    const daemon = new Tailscaled({ socketPath: socket, useCli: false })

    await Daemon.start({
      name: `tailscaled-${name}`,
      command: [
        "tailscaled",
        "--tun=userspace-networking",
        `--socket=${socket}`,
        `--statedir=${join(this.directory, name)}`,
        "--port=0"
      ],
      ready: () => daemon.isRunning()
    })

    const node = { name, socket, daemon }
    this.nodes.set(name, node)

    return node
  }

  /** Starts a machine and joins it the way a person would. */
  async join(name: string, options: NodeOptions = {}): Promise<TestNode> {
    const node = await this.spawn(name)
    const user = options.user
      ? await this.headscale.users.byName(options.user)
      : undefined
    const key = await this.headscale.keys.create({
      userId: user?.id,
      tags: options.tags
    })

    await run([
      "tailscale",
      `--socket=${node.socket}`,
      "up",
      `--login-server=${this.url}`,
      `--authkey=${key.secret}`,
      `--hostname=${name}`,
      "--accept-dns=false",
      ...(options.routes
        ? [`--advertise-routes=${options.routes.join(",")}`]
        : [])
    ])
    await until(
      async () => (await this.machine(name)).online,
      `${name} never came online`
    )

    return node
  }

  node(name: string): TestNode {
    const node = this.nodes.get(name)
    if (!node) throw new Error(`No node called ${name}`)

    return node
  }

  /** A machine as Headscale sees it. */
  async machine(name: string) {
    const nodes = await this.headscale.nodes.fetch()
    const machine = nodes.find(({ hostname }) => hostname === name)
    if (!machine) throw new Error(`Headscale has no machine called ${name}`)

    return machine
  }

  async remove() {
    await rm(this.directory, { recursive: true, force: true })
  }

  /** For a network without machines that one test has to itself. */
  async stop() {
    await this.server.stop()
    await this.remove()
  }
}
