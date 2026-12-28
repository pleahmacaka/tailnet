import type { AuthKey, TailnetUser } from "@tailnet/core"
import type { HeadscaleApiKey } from "@tailnet/headscale"
import type { TailscaleKey } from "@tailnet/tailscale"
import { realDate } from "./format.ts"
import { type Person, toPerson } from "./people.ts"

export type KeyState = "active" | "used" | "expired" | "revoked"

export interface KeyView {
  id: string
  preview: string
  description: string
  owner: Person | null
  tags: string[]
  reusable: boolean
  ephemeral: boolean
  createdAt: string | null
  expires: string | null
  state: KeyState
}

export interface ApiKeyView {
  id: string
  prefix: string
  createdAt: string | null
  lastSeen: string | null
  expires: string | null
  expired: boolean
  /** Whether PaneScale works with this key, or else whoever looks at it. */
  usedBy: "server" | "session" | null
}

export function keyState(key: AuthKey, now = Date.now()): KeyState {
  if (key.valid) return "active"
  if ((key.raw as TailscaleKey).revoked) return "revoked"
  if (key.used && !key.reusable) return "used"
  if (key.expires && Date.parse(key.expires) <= now) return "expired"

  return "revoked"
}

const newestFirst = <T extends { createdAt: string | null }>(a: T, b: T) =>
  Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "") || 0

/**
 * @param users - Everyone on the control plane. Tailscale names the owner of a
 *   key by id only, so without them it stays unknown.
 */
export function toKeyViews(
  keys: AuthKey[],
  users: (Pick<TailnetUser, "id" | "name"> & Partial<TailnetUser>)[] = [],
  now = Date.now()
): KeyView[] {
  const ownerOf = (key: AuthKey) => {
    const { userId } = key.raw as Partial<TailscaleKey>

    return users.find(({ id }) => id === userId) ?? null
  }

  return keys
    .map(key => ({
      id: key.id,
      preview: key.preview,
      description: key.description,
      owner: toPerson(key.owner ?? ownerOf(key), users),
      tags: key.tags,
      reusable: key.reusable,
      ephemeral: key.ephemeral,
      createdAt: realDate(key.createdAt),
      expires: realDate(key.expires),
      state: keyState(key, now)
    }))
    .sort(newestFirst)
}

/**
 * Whether a listed key is the given secret. Headscale masks the end of a key,
 * so everything before the mask has to match.
 */
export function isSameApiKey(listed: string, secret = ""): boolean {
  const prefix = listed.replace(/-?\*+$/, "")

  return prefix.length > 0 && secret.startsWith(prefix)
}

/** The keys that PaneScale and whoever looks at it work with. */
export interface UsedApiKeys {
  server?: string
  session?: string
}

function usedBy(
  prefix: string,
  { server, session }: UsedApiKeys
): ApiKeyView["usedBy"] {
  if (isSameApiKey(prefix, server)) return "server"

  return isSameApiKey(prefix, session) ? "session" : null
}

export function toApiKeyViews(
  keys: HeadscaleApiKey[],
  used: UsedApiKeys,
  now = Date.now()
): ApiKeyView[] {
  return keys
    .map(key => {
      const expires = realDate(key.expiration)

      return {
        id: key.id,
        prefix: key.prefix,
        createdAt: realDate(key.createdAt),
        lastSeen: realDate(key.lastSeen),
        expires,
        expired: expires !== null && Date.parse(expires) <= now,
        usedBy: usedBy(key.prefix, used)
      }
    })
    .sort(newestFirst)
}
