import type { OidcAccess, PeopleList, Role } from "./config.ts"

/** Who an identity provider says someone is, reduced to what decides access. */
export interface Person {
  subject: string
  name: string
  /** Only set when the provider does not call it unverified. */
  email?: string
  groups: string[]
}

export function readPerson(
  claims: Record<string, unknown>,
  groupsClaim: string
): Person {
  const subject = String(claims.sub)
  const email = isUnverified(claims.email_verified)
    ? undefined
    : readText(claims.email)?.toLowerCase()

  return {
    subject,
    email,
    name:
      readText(claims.name) ??
      readText(claims.preferred_username) ??
      email ??
      subject,
    groups: readGroups(claims[groupsClaim])
  }
}

/** The role someone has been given, or null when they are on neither list. */
export function roleOf(
  person: Pick<Person, "email" | "groups">,
  { admins, viewers }: Pick<OidcAccess, "admins" | "viewers">
): Role | null {
  if (isListed(person, admins)) return "admin"

  return isListed(person, viewers) ? "viewer" : null
}

function isListed(
  { email, groups }: Pick<Person, "email" | "groups">,
  list: PeopleList
): boolean {
  return (
    (email !== undefined && list.emails.includes(email)) ||
    groups.some(group => list.groups.includes(group))
  )
}

/** Some providers send the flag as text. */
function isUnverified(flag: unknown): boolean {
  return flag === false || flag === "false"
}

function readText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function readGroups(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (!Array.isArray(value)) return []

  return value.filter(entry => typeof entry === "string")
}
