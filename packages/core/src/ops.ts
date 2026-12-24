import type {
  AuthKey,
  CreateAuthKeyOptions,
  PolicyCheck,
  PolicyDocument,
  TailnetNode,
  TailnetUser
} from "./types"

export interface NodeOps {
  /** Lists every node on the tailnet. */
  fetch(): Promise<TailnetNode[]>

  /** Resolves one node by id. */
  fetch(id: string): Promise<TailnetNode>

  /**
   * Replaces the node's tags. Pass the full set.
   *
   * Tagging a node hands it from its user to its tags. Headscale has no way
   * back and refuses an empty array; Tailscale accepts one.
   *
   * @remarks
   * Risk: **write**. Tags drive ACL matching, so this grants or revokes
   * access across the tailnet.
   */
  setTags(id: string, tags: string[]): Promise<void>

  /**
   * Replaces the set of approved subnet routes.
   *
   * A route only carries traffic once the node advertises it *and* an
   * administrator enables it here.
   *
   * @remarks
   * Risk: **write**. Enabling a route sends every tailnet member's traffic
   * for that subnet through this node.
   */
  setRoutes(id: string, routes: string[]): Promise<void>

  /**
   * Expires the node's key.
   *
   * @remarks
   * Risk: **breaking**. The machine drops off the tailnet and cannot rejoin
   * until someone logs in on it again.
   */
  expire(id: string): Promise<void>

  /**
   * Removes the node from the control plane.
   *
   * @remarks
   * Risk: **breaking**. Irreversible. The machine loses its addresses and has
   * to register from scratch.
   */
  delete(id: string): Promise<void>

  /**
   * Turns key expiry on or off for the node.
   *
   * Turning it on gives a Headscale node 180 days. Tailscale instead brings
   * back the expiry the key had before, which may already have passed.
   *
   * @remarks
   * Risk: **write**. A key that never expires keeps a lost machine on the
   * tailnet until someone removes it.
   */
  setKeyExpiry(id: string, enabled: boolean): Promise<void>

  /**
   * Renames a node.
   *
   * @remarks
   * Risk: **write**. The MagicDNS name changes, so anything addressing the
   * node by its old name stops resolving.
   */
  rename(id: string, newName: string): Promise<void>
}

export interface UserOps {
  /** Lists every user on the tailnet. */
  fetch(): Promise<TailnetUser[]>
}

export interface KeyOps {
  /** Lists every auth key. Secrets are never included. */
  fetch(): Promise<AuthKey[]>

  /**
   * Issues an auth key. The secret is returned once and never again.
   *
   * @remarks
   * Risk: **write**. Anyone holding the secret can add a machine to the
   * tailnet with the key's tags.
   */
  create(options: CreateAuthKeyOptions): Promise<AuthKey>

  /**
   * Revokes a key by id.
   *
   * @remarks
   * Risk: **write**. Machines already registered stay on the tailnet; only
   * new registrations are blocked.
   */
  revoke(id: string): Promise<void>
}

export interface PolicyOps {
  /** Returns the current access control policy. */
  fetch(): Promise<PolicyDocument>

  /**
   * Asks the server whether it would accept a policy, without storing it.
   *
   * Runs the policy's own `tests` too, on both control planes.
   */
  check(policy: string): Promise<PolicyCheck>

  /**
   * Replaces the entire access control policy.
   *
   * @param version - Pass the `version` from a previous {@link PolicyOps.fetch}
   * to have the server reject the write if someone else changed the policy in
   * the meantime. Control planes without a concurrency token ignore it.
   *
   * @remarks
   * Risk: **breaking**. This is the whole tailnet's firewall in one call. Both
   * control planes reject a malformed document, neither rejects a valid but wrong
   * one, and there is no automatic rollback.
   */
  set(policy: string, version?: string): Promise<PolicyDocument>
}
