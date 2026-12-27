import type { TailnetNode } from "@tailnet/core"
import type { HeadscaleHttp } from "../http"
import { toTailnetNode } from "../map"
import type { HeadscaleNode } from "../types"

/**
 * Logins waiting for an administrator, identified by the id at the end of the
 * URL that `tailscale up` prints.
 *
 * Headscale only. It has no endpoint listing what is waiting, so the id has to
 * come from the machine.
 */
export class HeadscaleAuthOps {
  constructor(private readonly http: HeadscaleHttp) {}

  /**
   * Registers a waiting machine to a user.
   *
   * @param userName - The user's `name`, not its id.
   *
   * @remarks
   * Risk: **write**. Lets a new machine onto the tailnet.
   */
  async register(authId: string, userName: string): Promise<TailnetNode> {
    const { node } = await this.requestRegistration(authId, userName)

    return toTailnetNode(node)
  }

  private async requestRegistration(
    authId: string,
    user: string
  ): Promise<{ node: HeadscaleNode }> {
    if (await this.http.isOlderThan(29)) {
      const params = new URLSearchParams({ user, key: authId })

      return this.http.json(`/node/register?${params}`, { method: "POST" })
    }

    return this.http.json("/auth/register", {
      method: "POST",
      body: { user, authId }
    })
  }

  /**
   * Lets an SSH session through that a `check` rule in the policy is holding.
   * Needs Headscale 0.29.
   *
   * Not for a new machine: use {@link HeadscaleAuthOps.register}, since this
   * would end the login without adding the machine.
   *
   * @remarks
   * Risk: **write**. Whoever is waiting gets in.
   */
  async approve(authId: string): Promise<void> {
    await this.answer("approve", authId)
  }

  /**
   * Turns a waiting SSH session or machine away. Needs Headscale 0.29.
   *
   * @remarks
   * Risk: **write**. The other side has to start over.
   */
  async reject(authId: string): Promise<void> {
    await this.answer("reject", authId)
  }

  private async answer(verdict: "approve" | "reject", authId: string) {
    await this.http.require(29, "Answering a login request")
    await this.http.json(`/auth/${verdict}`, {
      method: "POST",
      body: { authId }
    })
  }
}
