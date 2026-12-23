import type { Http, NodeOps, TailnetNode } from "@tailnet/core"
import { toTailnetNode } from "../map"
import type { HeadscaleNode } from "../types"

const DEFAULT_KEY_LIFETIME = 180 * 24 * 60 * 60 * 1000

/** Headscale's node endpoints. */
export class HeadscaleNodeOps implements NodeOps {
  constructor(private readonly http: Http) {}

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

  async setTags(id: string, tags: string[]): Promise<void> {
    await this.http.json(`/node/${encodeURIComponent(id)}/tags`, {
      method: "POST",
      body: { tags }
    })
  }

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

  async setKeyExpiry(id: string, enabled: boolean): Promise<void> {
    if (enabled) {
      await this.expireAt(id, new Date(Date.now() + DEFAULT_KEY_LIFETIME))

      return
    }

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
