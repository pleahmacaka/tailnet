import { configTestProblem } from "./configtest.ts"
import { clean } from "./process.ts"
import type { Restarter } from "./restarter.ts"

interface Container {
  Args: string[]
  State: { Running: boolean; StartedAt: string }
}

const RESTART_LIMIT = 60_000

/** Talks to the Docker Engine API over its socket. */
export function dockerRestarter(name: string, socket: string): Restarter {
  async function call(path: string, body?: unknown): Promise<Response> {
    let response: Response
    try {
      response = await fetch(`http://docker${path}`, {
        unix: socket,
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(RESTART_LIMIT)
      })
    } catch (error) {
      throw new Error(
        `Docker did not answer on ${socket}: ${(error as Error).message}`
      )
    }
    if (response.ok) return response

    const { message } = (await response.json().catch(() => ({}))) as {
      message?: string
    }
    throw new Error(`Docker says: ${message ?? `HTTP ${response.status}`}`)
  }

  const container = `/containers/${encodeURIComponent(name)}`

  async function inspect(): Promise<Container> {
    return (await call(`${container}/json`)).json() as Promise<Container>
  }

  /** The config file given to the server itself, when it is not the default. */
  function configFlag(args: string[]): string[] {
    const at = args.findIndex(arg => arg === "-c" || arg === "--config")
    const value = args[at + 1]
    if (at >= 0 && value) return ["--config", value]

    return args.filter(arg => arg.startsWith("--config="))
  }

  return {
    label: `docker restart ${name}`,

    async restart() {
      await call(`${container}/restart?t=10`, {})
    },

    async configTest() {
      const { Args } = await inspect()
      const exec = (await (
        await call(`${container}/exec`, {
          Cmd: ["headscale", ...configFlag(Args), "configtest"],
          AttachStdout: true,
          AttachStderr: true,
          // without a terminal the output comes framed in binary headers
          Tty: true
        })
      ).json()) as { Id: string }

      const started = await call(`/exec/${exec.Id}/start`, { Tty: true })
      const output = clean(await started.text())
      const { ExitCode } = (await (
        await call(`/exec/${exec.Id}/json`)
      ).json()) as { ExitCode: number | null }

      return configTestProblem({ code: ExitCode, output })
    },

    async startedAt() {
      const { State } = await inspect()

      return State.Running ? new Date(State.StartedAt) : null
    }
  }
}
