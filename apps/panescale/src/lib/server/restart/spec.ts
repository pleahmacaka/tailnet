export const RESTART_FORMAT =
  "HEADSCALE_RESTART must be docker:<container>, systemd:<unit> or command:<shell command>"

export function splitRestartSpec(
  spec: string
): { kind: "docker" | "systemd" | "command"; target: string } | null {
  const match = /^(docker|systemd|command):\s*(\S[\s\S]*)$/.exec(spec.trim())
  if (!match) return null

  return {
    kind: match[1] as "docker" | "systemd" | "command",
    target: match[2] ?? ""
  }
}
