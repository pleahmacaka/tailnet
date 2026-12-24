import type { TailnetUser } from "@tailnet/core"

/** Someone who owns something, as every page shows them. */
export interface Person {
  /** The login, or the user name on Headscale. Finds them again. */
  name: string
  /** What to call them. Two people can share one, so it identifies nobody. */
  label: string
  picture: string
}

type KnownUser = Pick<TailnetUser, "name"> &
  Partial<Pick<TailnetUser, "displayName" | "profilePicUrl">>

/** The name people go by, or the part of their login before the @. */
export function personLabel(name: string, displayName = ""): string {
  return displayName.trim() || name.replace(/(?<=.)@.*$/, "")
}

/**
 * Completes an owner, which control planes name by login only.
 *
 * @param users - Everyone on the control plane. Someone who is missing, such
 *   as the owner of a machine shared in from elsewhere, goes by their login.
 */
export function toPerson(
  owner: { name: string } | null,
  users: KnownUser[]
): Person | null {
  if (!owner) return null

  const user = users.find(({ name }) => name === owner.name)

  return {
    name: owner.name,
    label: personLabel(owner.name, user?.displayName),
    picture: user?.profilePicUrl ?? ""
  }
}
