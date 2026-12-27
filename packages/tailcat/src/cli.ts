import {
  TailcatExitError,
  TailcatMissingError,
  TailcatTimeoutError
} from "./errors"
import type { Pong, TailcatOptions } from "./types"

export const DEFAULT_TIMEOUT = 30_000

const GO_UNIT_MS: Record<string, number> = {
  ns: 1e-6,
  µs: 1e-3,
  us: 1e-3,
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000
}

export function goDurationToMs(text: string): number {
  let total = 0
  let rest = text.trim()

  while (rest.length > 0) {
    const match = rest.match(/^(\d+(?:\.\d+)?)(ns|µs|us|ms|s|m|h)/)
    if (!match) throw new Error(`Not a Go duration: ${text}`)

    total += Number(match[1]) * (GO_UNIT_MS[match[2] as string] ?? 0)
    rest = rest.slice(match[0].length)
  }

  return total
}

export function parsePong(line: string): Pong | null {
  const match = line.match(/^pong in (\S+) via (.+)$/)
  if (!match) return null

  const latencyMs = goDurationToMs(match[1] as string)
  const via = match[2] as string
  const relay = via.match(/^DERP\((.*)\)$/)

  if (relay) return { via: "derp", relay: relay[1] as string, latencyMs }

  return { via: "direct", endpoint: via, latencyMs }
}

/** What a single command may set differently. */
export interface CommandOptions {
  /** Used instead of the key in the options. `null` leaves it to the CLI. */
  key?: string | null

  timeout?: number
}

export function rootArgs(options: TailcatOptions): string[] {
  const args: string[] = []
  if (options.key) args.push(`--key=${options.key}`)
  if (options.derpMapUrl) args.push(`--derpmap-url=${options.derpMapUrl}`)

  return args
}

export class Cli {
  readonly binary: string

  readonly options: TailcatOptions

  constructor(options: TailcatOptions) {
    this.binary = options.binary ?? "tailcat"
    this.options = options
  }

  /** Milliseconds a command gets when it does not ask for more. */
  get timeout(): number {
    return this.options.timeout ?? DEFAULT_TIMEOUT
  }

  spawn<In extends "pipe" | "ignore">(
    args: string[],
    stdin: In,
    key: string | null | undefined = this.options.key
  ) {
    if (!Bun.which(this.binary)) throw new TailcatMissingError(this.binary)

    const root = rootArgs({ ...this.options, key: key ?? undefined })

    return Bun.spawn([this.binary, ...root, ...args], {
      stdin,
      stdout: "pipe",
      stderr: "pipe"
    })
  }

  async run(args: string[], command: CommandOptions = {}): Promise<string> {
    const timeout = command.timeout ?? this.timeout
    const child = this.spawn(args, "ignore", command.key)

    let expired = false
    const timer = setTimeout(() => {
      expired = true
      child.kill()
    }, timeout)

    try {
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited
      ])

      if (expired) {
        throw new TailcatTimeoutError(
          `tailcat ${args[0]} did not finish`,
          timeout
        )
      }
      if (exitCode !== 0) throw new TailcatExitError(exitCode, stderr)

      return stdout
    } finally {
      clearTimeout(timer)
    }
  }
}

/** Reads one line and leaves the rest unread. */
export async function firstLine(
  stream: ReadableStream<Uint8Array>
): Promise<string> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffered = ""

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffered += decoder.decode(value, { stream: true })
    const newline = buffered.indexOf("\n")
    if (newline === -1) continue

    reader.releaseLock()

    return buffered.slice(0, newline)
  }

  return buffered
}
