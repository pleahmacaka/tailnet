import type { ControlPlaneKind } from "@tailnet/core"

/** The API keys someone signed in with, one for each server. */
export type HeldKeys = Partial<Record<ControlPlaneKind, string>>

const SHAPES: Record<ControlPlaneKind, RegExp> = {
  // keys from before Headscale 0.28 have no name in front, but still work
  headscale: /^(hskey-api-[\w-]+|[\w-]{7,16}\.[\w-]{32,})$/,
  tailscale: /^tskey-api-[\w-]+$/
}

/**
 * Which server an API key is for, going by how it is written. Null for anything
 * else, such as a mistyped password, which no server should be sent.
 */
export function kindOfKey(text: string): ControlPlaneKind | null {
  if (SHAPES.headscale.test(text)) return "headscale"

  return SHAPES.tailscale.test(text) ? "tailscale" : null
}

/**
 * The part of a key that its server lists openly, for the log. Headscale's can
 * have a dash in it, so that one goes by length.
 */
export function keyName(key: string): string {
  return (
    /^hskey-api-[\w-]{12}(?=-)|^tskey-api-[^-]+(?=-)|^[^.]+(?=\.)/.exec(
      key
    )?.[0] ?? "API key"
  )
}
