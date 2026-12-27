import { mkdirSync } from "node:fs"
import { join } from "node:path"

/** Logs and screenshots of failed runs. CI uploads this directory. */
export const OUTPUT = join(import.meta.dir, "../.output")

mkdirSync(OUTPUT, { recursive: true })

const running = new Set<Daemon>()

// an interrupted run must not leave servers behind
process.on("exit", () => {
  for (const daemon of running) daemon.kill()
})
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => process.exit(1))
}

interface DaemonOptions {
  name: string
  command: string[]
  cwd?: string
  env?: Record<string, string>
  /** Resolves to true once the process can be used. */
  ready: () => Promise<boolean>
}

/** A server that runs until the end of the test run, with its log on disk. */
export class Daemon {
  readonly log: string

  private constructor(
    readonly name: string,
    private readonly child: Bun.Subprocess
  ) {
    this.log = join(OUTPUT, `${name}.log`)
  }

  static async start(options: DaemonOptions): Promise<Daemon> {
    const log = Bun.file(join(OUTPUT, `${options.name}.log`))
    const child = Bun.spawn(options.command, {
      cwd: options.cwd,
      // the caller's own HEADSCALE_ and TAILSCALE_ variables stay out of it
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...options.env },
      stdout: log,
      stderr: log
    })
    const daemon = new Daemon(options.name, child)
    running.add(daemon)

    await until(
      options.ready,
      `${options.name} did not start, see ${daemon.log}`,
      () => child.exitCode !== null
    )

    return daemon
  }

  kill() {
    this.child.kill()
    running.delete(this)
  }

  async stop() {
    this.kill()
    await this.child.exited
  }
}

export async function stopAll() {
  await Promise.all([...running].map(daemon => daemon.stop()))
}

const PATIENCE = 20_000

/** Waits for something to become true, or fails with `message`. */
export async function until(
  condition: () => Promise<boolean> | boolean,
  message: string,
  hopeless = () => false
) {
  const deadline = Date.now() + PATIENCE

  while (Date.now() < deadline && !hopeless()) {
    if (await Promise.resolve(condition()).catch(() => false)) return
    await Bun.sleep(100)
  }

  throw new Error(message)
}

/** Ports nothing listens on right now, TCP and UDP alike. */
export async function freePorts(count: number): Promise<number[]> {
  const listeners = Array.from({ length: count }, () =>
    Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } })
  )
  const ports = listeners.map(listener => listener.port)
  for (const listener of listeners) listener.stop(true)

  return ports
}

/** Runs a command to its end and returns what it printed. */
export async function run(command: string[], cwd?: string): Promise<string> {
  const child = Bun.spawn(command, { cwd, stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited
  ])
  if (exitCode !== 0) {
    throw new Error(`${command.join(" ")} failed: ${stderr || stdout}`)
  }

  return stdout.trim()
}
