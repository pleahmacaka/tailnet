import type { AuthKey, CreateAuthKeyOptions, Http, KeyOps } from "@tailnet/core"
import { toAuthKey } from "../map"
import type { TailscaleKey } from "../types"

/**
 * Tailscale auth keys.
 *
 * A key belongs to whoever the API token belongs to. One made through an OAuth
 * client belongs to the tailnet instead, and has to carry the client's tags or
 * tags those own.
 */
export class TailscaleKeyOps implements KeyOps {
  constructor(
    private readonly http: Http,
    private readonly tailnet: string
  ) {}

  private get path(): string {
    return `/tailnet/${encodeURIComponent(this.tailnet)}/keys`
  }

  /**
   * Lists auth keys, everyone's and not only the token owner's.
   *
   * The endpoint also returns API tokens and OAuth clients. Those are left out,
   * since they cannot add a machine and revoking one here could lock you out.
   */
  async fetch(): Promise<AuthKey[]> {
    const { keys } = await this.http.json<{ keys: TailscaleKey[] }>(
      `${this.path}?all=true`
    )

    // some responses only carry the id, so those are looked up one by one
    const detailed = await Promise.all(
      keys.map(key =>
        key.keyType
          ? key
          : this.http.json<TailscaleKey>(
              `${this.path}/${encodeURIComponent(key.id)}`
            )
      )
    )

    return detailed
      .filter(key => key.keyType === undefined || key.keyType === "auth")
      .map(toAuthKey)
  }

  /**
   * Issues an auth key. The secret is returned once and never again.
   *
   * Machines that join with it skip device approval. Without `expirySeconds` it
   * lasts 90 days. A description holds up to 50 letters, digits, hyphens and
   * spaces.
   *
   * Tags are optional with an API access token and required with an OAuth
   * client.
   *
   * @remarks
   * Risk: **write**. Anyone holding the secret can add a machine to the
   * tailnet with the key's tags.
   */
  async create(options: CreateAuthKeyOptions): Promise<AuthKey> {
    const created = await this.http.json<TailscaleKey>(this.path, {
      method: "POST",
      body: {
        keyType: "auth",
        description: options.description,
        expirySeconds: options.expirySeconds,
        capabilities: {
          devices: {
            create: {
              reusable: options.reusable ?? false,
              ephemeral: options.ephemeral ?? false,
              preauthorized: true,
              tags: options.tags ?? []
            }
          }
        }
      }
    })

    return toAuthKey(created)
  }

  async revoke(id: string): Promise<void> {
    await this.http.json(`${this.path}/${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
  }
}
