import type { Http, TailnetNode } from "@tailnet/core"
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
  constructor(private readonly http: Http) {}

  /**
   * Registers a waiting machine to a user.
   *
   * @param userName - The user's `name`, not its id.
   *
   * @remarks
   * Risk: **write**. Lets a new machine onto the tailnet.
   */
  async register(authId: string, userName: string): Promise<TailnetNode> {
    const { node } = await this.http.json<{ node: HeadscaleNode }>(
      "/auth/register",
      { method: "POST", body: { user: userName, authId } }
    )

    return toTailnetNode(node)
  }

  /**
   * Approves a waiting request, such as an SSH session under a `check` rule.
   *
   * @remarks
   * Risk: **write**. Whoever is waiting gets in.
   */
  async approve(authId: string): Promise<void> {
    await this.http.json("/auth/approve", { method: "POST", body: { authId } })
  }

  /**
   * Turns a waiting request down.
   *
   * @remarks
   * Risk: **write**. The other side has to start over.
   */
  async reject(authId: string): Promise<void> {
    await this.http.json("/auth/reject", { method: "POST", body: { authId } })
  }
}
