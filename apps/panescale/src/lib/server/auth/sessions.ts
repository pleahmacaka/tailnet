import type { AccessConfig, Role } from "./config.ts"
import { type Person, roleOf } from "./people.ts"
import type { Sealer } from "./seal.ts"

const PURPOSE = "session"

/** Long enough for a working day, short enough that a lost laptop ages out. */
export const SESSION_SECONDS = 24 * 60 * 60

type StoredSession =
  | { via: "password"; role: Role; stamp: string }
  | { via: "oidc"; person: Person; stamp: string }

const PASSWORD_NAMES: Record<Role, string> = {
  admin: "Administrator",
  viewer: "Viewer"
}

/**
 * Turns people into cookies and back. Nothing is stored, so each session
 * carries a stamp of the settings it was made under and stops working once
 * they change.
 */
export class Sessions {
  constructor(
    private readonly config: AccessConfig,
    private readonly sealer: Sealer
  ) {}

  async forPassword(role: Role): Promise<string> {
    return this.store({
      via: "password",
      role,
      stamp: await this.passwordStamp(role)
    })
  }

  async forPerson(person: Person): Promise<string> {
    const { admins, viewers } = this.config.oidc ?? {}
    const known = [...(admins?.groups ?? []), ...(viewers?.groups ?? [])]
    // a cookie holds 4 KB, and some people are in hundreds of groups
    const groups = person.groups.filter(group => known.includes(group))

    return this.store({
      via: "oidc",
      person: { ...person, groups },
      stamp: await this.oidcStamp()
    })
  }

  async read(token: string): Promise<SessionUser | null> {
    const session = await this.sealer.open<StoredSession>(PURPOSE, token)
    if (!session) return null

    if (session.via === "password") {
      const { role, stamp } = session
      if (stamp !== (await this.passwordStamp(role))) return null

      return { id: role, name: PASSWORD_NAMES[role], role, via: "password" }
    }

    const { person, stamp } = session
    if (!this.config.oidc || stamp !== (await this.oidcStamp())) return null

    // looked up again each time, so leaving a list takes effect on restart
    const role = roleOf(person, this.config.oidc)
    if (!role) return null

    return {
      id: person.email ?? person.subject,
      name: person.name,
      role,
      via: "oidc"
    }
  }

  private store(session: StoredSession): Promise<string> {
    return this.sealer.seal(PURPOSE, session, SESSION_SECONDS)
  }

  private passwordStamp(role: Role): Promise<string> {
    const { admin, viewer } = this.config.password ?? {}

    return this.sealer.stamp(
      JSON.stringify([role, role === "admin" ? admin : viewer])
    )
  }

  private oidcStamp(): Promise<string> {
    const { issuer, clientId } = this.config.oidc ?? {}

    return this.sealer.stamp(JSON.stringify(["oidc", issuer, clientId]))
  }
}
