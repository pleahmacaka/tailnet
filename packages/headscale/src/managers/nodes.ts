import type { NodeOps, TailnetNode } from "@tailnet/core"
import type { HeadscaleHttp } from "../http"
import { toTailnetNode } from "../map"
import type { HeadscaleNode } from "../types"

const DEFAULT_KEY_LIFETIME = 180 * 24 * 60 * 60 * 1000

/** Headscale's node endpoints. */
export class HeadscaleNodeOps implements NodeOps {
  constructor(private readonly http: HeadscaleHttp) {}

  async fetch(): Promise<TailnetNode[]>
  async fetch(id: string): Promise<TailnetNode>
  async fetch(id?: string): Promise<TailnetNode[] | TailnetNode> {
    if (id === undefined) {
      const { nodes } = await this.http.json<{ nodes: HeadscaleNode[] }>(
        "/node"
      )

      return nodes.map(toTailnetNode)
    }

    const { node } = await this.http.json<{ node: HeadscaleNode }>(
      `/node/${encodeURIComponent(id)}`
    )

    return toTailnetNode(node)
  }

  /**
   * Lists the nodes owned by one user.
   *
   * @param userName - The user's `name`, not its id. This endpoint is the one
   * place in the Headscale API that filters by name, and passing an id fails
   * with "user not found".
   */
  async byUser(userName: string): Promise<TailnetNode[]> {
    const { nodes } = await this.http.json<{ nodes: HeadscaleNode[] }>(
      `/node?user=${encodeURIComponent(userName)}`
    )

    return nodes.map(toTailnetNode)
  }

  /**
   * Replaces the node's tags. Pass the full set.
   *
   * The policy has to list each one under `tagOwners`. The server refuses an
   * empty array: a tagged node only goes back to a user when someone logs in on
   * it again with `tailscale up --force-reauth --advertise-tags=`.
   *
   * @remarks
   * Risk: **write**. The first tag takes the node away from its user for good,
   * and tags decide what the policy lets it reach.
   */
  async setTags(id: string, tags: string[]): Promise<void> {
    await this.http.json(`/node/${encodeURIComponent(id)}/tags`, {
      method: "POST",
      body: { tags }
    })
  }

  /**
   * Replaces the set of approved subnet routes.
   *
   * Approving `0.0.0.0/0` or `::/0` approves both, which is what makes a node an
   * exit node. A route the policy auto-approves comes back after it is removed.
   *
   * @remarks
   * Risk: **write**. Enabling a route sends every tailnet member's traffic
   * for that subnet through this node.
   */
  async setRoutes(id: string, routes: string[]): Promise<void> {
    await this.http.json(`/node/${encodeURIComponent(id)}/approve_routes`, {
      method: "POST",
      body: { routes }
    })
  }

  async rename(id: string, newName: string): Promise<void> {
    const path = `/node/${encodeURIComponent(id)}/rename/${encodeURIComponent(newName)}`

    await this.http.json(path, { method: "POST" })
  }

  async expire(id: string): Promise<void> {
    await this.http.json(`/node/${encodeURIComponent(id)}/expire`, {
      method: "POST"
    })
  }

  async delete(id: string): Promise<void> {
    await this.http.json(`/node/${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
  }

  /**
   * Turns key expiry on, for 180 days from now, or off. Turning it off needs
   * Headscale 0.29.
   *
   * @remarks
   * Risk: **write**. A key that never expires keeps a lost machine on the
   * tailnet until someone removes it.
   */
  async setKeyExpiry(id: string, enabled: boolean): Promise<void> {
    if (enabled) {
      await this.expireAt(id, new Date(Date.now() + DEFAULT_KEY_LIFETIME))

      return
    }

    // 0.28 ignores the parameter it does not know and expires the key on the spot
    await this.http.require(29, "Turning key expiry off")
    await this.http.json(
      `/node/${encodeURIComponent(id)}/expire?disableExpiry=true`,
      { method: "POST" }
    )
  }

  /**
   * Sets the exact moment the node's key expires.
   *
   * Headscale only. Tailscale offers expiry on or off.
   *
   * @remarks
   * Risk: **breaking** for a date in the past, which is the same as
   * {@link HeadscaleNodeOps.expire}. Otherwise **write**.
   */
  async expireAt(id: string, when: Date): Promise<void> {
    const params = new URLSearchParams({ expiry: when.toISOString() })

    await this.http.json(`/node/${encodeURIComponent(id)}/expire?${params}`, {
      method: "POST"
    })
  }

  /**
   * Gives every node the addresses it is missing after a prefix was added to
   * the config, and returns what changed.
   *
   * Headscale only.
   *
   * @remarks
   * Risk: **write**. Nodes also lose addresses from a prefix that was removed.
   */
  async backfillAddresses(): Promise<string[]> {
    const { changes } = await this.http.json<{ changes: string[] }>(
      "/node/backfillips?confirmed=true",
      { method: "POST" }
    )

    return changes
  }
}
