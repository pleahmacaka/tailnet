import type { Http, TailnetUser, UserOps } from "@tailnet/core"
import { toTailnetUser } from "../map"
import type { TailscaleUser, TailscaleUserRole } from "../types"

/**
 * Tailscale users.
 *
 * They arrive from whichever identity provider the tailnet uses, so none can be
 * created or renamed here. An access token cannot change the user it belongs
 * to: the server refuses with `UnauthorizedError`.
 */
export class TailscaleUserOps implements UserOps {
  constructor(
    private readonly http: Http,
    private readonly tailnet: string
  ) {}

  async fetch(): Promise<TailnetUser[]> {
    return (await this.detailed()).map(toTailnetUser)
  }

  /** The full Tailscale user records, including role, status and device count. */
  async detailed(): Promise<TailscaleUser[]> {
    const { users } = await this.http.json<{ users: TailscaleUser[] }>(
      `/tailnet/${encodeURIComponent(this.tailnet)}/users`
    )

    return users
  }

  /**
   * Lets a user who is waiting for approval onto the tailnet. Does nothing for
   * anyone already approved.
   *
   * @remarks
   * Risk: **write**. The user can add machines, with whatever access the policy
   * gives them.
   */
  approve(id: string): Promise<void> {
    return this.post(id, "approve")
  }

  /**
   * Suspends a user. {@link TailscaleUserOps.restore} undoes it.
   *
   * @remarks
   * Risk: **breaking**. Their machines lose access until they are restored.
   */
  suspend(id: string): Promise<void> {
    return this.post(id, "suspend")
  }

  /**
   * Gives a suspended user their access back.
   *
   * @remarks
   * Risk: **write**.
   */
  restore(id: string): Promise<void> {
    return this.post(id, "restore")
  }

  /**
   * Deletes a user from the tailnet.
   *
   * @remarks
   * Risk: **breaking**. Irreversible. Their machines go with them.
   */
  delete(id: string): Promise<void> {
    return this.post(id, "delete")
  }

  /**
   * Changes what a user may administer.
   *
   * @remarks
   * Risk: **write**. `admin` can change everything on the tailnet, and `owner`
   * hands the tailnet over.
   */
  setRole(id: string, role: TailscaleUserRole): Promise<void> {
    return this.post(id, "role", { role })
  }

  private async post(id: string, action: string, body?: unknown) {
    await this.http.json(`/users/${encodeURIComponent(id)}/${action}`, {
      method: "POST",
      body
    })
  }
}
