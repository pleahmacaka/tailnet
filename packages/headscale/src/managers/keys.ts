import {
  type AuthKey,
  type CreateAuthKeyOptions,
  type Http,
  InvalidRequestError,
  type KeyOps
} from "@tailnet/core"
import { toAuthKey } from "../map"
import type { HeadscalePreAuthKey } from "../types"

const DAY = 24 * 60 * 60

/** What Headscale calls pre-auth keys. */
export class HeadscaleKeyOps implements KeyOps {
  constructor(private readonly http: Http) {}

  async fetch(): Promise<AuthKey[]> {
    const { preAuthKeys } = await this.http.json<{
      preAuthKeys: HeadscalePreAuthKey[]
    }>("/preauthkey")

    return preAuthKeys.map(toAuthKey)
  }

  /**
   * Issues an auth key. The secret is returned once and never again.
   *
   * Machines join as the user in `userId`, or as `tags` if there are any. A
   * tagged key does not need a user. Without `expirySeconds` it lasts a day.
   *
   * @remarks
   * Risk: **write**. Anyone holding the secret can add a machine to the tailnet
   * as that user, or with those tags.
   */
  async create(options: CreateAuthKeyOptions): Promise<AuthKey> {
    if (!options.userId && !options.tags?.length) {
      throw new InvalidRequestError(
        "A Headscale auth key needs a userId or tags"
      )
    }

    const seconds = options.expirySeconds ?? DAY
    const { preAuthKey } = await this.http.json<{
      preAuthKey: HeadscalePreAuthKey
    }>("/preauthkey", {
      method: "POST",
      body: {
        user: options.userId,
        reusable: options.reusable ?? false,
        ephemeral: options.ephemeral ?? false,
        expiration: new Date(Date.now() + seconds * 1000).toISOString(),
        aclTags: options.tags ?? []
      }
    })

    // the only response that carries the whole secret
    return {
      ...toAuthKey(preAuthKey),
      secret: preAuthKey.key,
      preview: `${preAuthKey.key.slice(0, 23)}-***`
    }
  }

  async revoke(id: string): Promise<void> {
    await this.http.json("/preauthkey/expire", { method: "POST", body: { id } })
  }

  /**
   * Deletes a key so it no longer appears in the list.
   *
   * Headscale only. {@link HeadscaleKeyOps.revoke} leaves an expired key
   * behind as a record; this removes the record as well.
   *
   * @remarks
   * Risk: **breaking**. Irreversible. Machines it registered stay.
   */
  async delete(id: string): Promise<void> {
    await this.http.json(`/preauthkey?id=${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
  }
}
