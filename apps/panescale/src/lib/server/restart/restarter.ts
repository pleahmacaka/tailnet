import { commandRestarter } from "./command.ts"
import { dockerRestarter } from "./docker.ts"
import { RESTART_FORMAT, splitRestartSpec } from "./spec.ts"
import { systemdRestarter } from "./systemd.ts"

/** One way of restarting the Headscale server. */
export interface Restarter {
  /** The command a person would run for the same thing. */
  label: string
  /** Resolves once the restart was carried out. Throws when it was not. */
  restart(): Promise<void>
  /** The problem `headscale configtest` reports, or null. */
  configTest(): Promise<string | null>
  /** When the server last started, or null when this cannot tell. */
  startedAt(): Promise<Date | null>
}

export function createRestarter(
  spec: string,
  options: { configPath: string; dockerSocket: string }
): Restarter {
  const parsed = splitRestartSpec(spec)
  if (!parsed) throw new Error(RESTART_FORMAT)

  switch (parsed.kind) {
    case "docker":
      return dockerRestarter(parsed.target, options.dockerSocket)
    case "systemd":
      return systemdRestarter(parsed.target, options.configPath)
    case "command":
      return commandRestarter(parsed.target, options.configPath)
  }
}
