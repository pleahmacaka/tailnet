import {
  ServerUnreachableError,
  TimeoutError,
  UnauthorizedError
} from "./errors"
import type { KeyOps, NodeOps, PolicyOps, UserOps } from "./ops"
import type { ControlHealth, ControlPlaneKind } from "./types"

/**
 * The interface shared by every control plane.
 *
 * `Headscale` and `Tailscale` extend this, so code written against
 * `Tailnet` runs on either. Anything only one of them can do lives on the
 * subclass.
 *
 * @example
 * ```typescript
 * import { Headscale } from "@tailnet/headscale"
 *
 * const control = new Headscale({ url, apiKey })
 *
 * await control.nodes.fetch()
 * await control.apiKeys.fetch()
 * ```
 */
export abstract class Tailnet {
  /** Which control plane this is talking to. */
  abstract readonly name: ControlPlaneKind

  abstract readonly nodes: NodeOps

  abstract readonly users: UserOps

  abstract readonly keys: KeyOps

  abstract readonly policy: PolicyOps

  /** Server version, or `null` when the control plane does not publish one. */
  abstract version(): Promise<string | null>

  /** Makes the cheapest call that needs valid credentials. */
  protected abstract probe(): Promise<unknown>

  /** Says whether the server answers, and if not, why. Never throws. */
  async health(): Promise<ControlHealth> {
    const [version, failure] = await Promise.all([
      this.version().catch(() => null),
      this.probe().then(
        () => null,
        (error: unknown) => error
      )
    ])

    if (!failure) return { status: "ok", version }

    const message = failure instanceof Error ? failure.message : String(failure)

    if (failure instanceof UnauthorizedError) {
      return { status: "unauthorized", version, message }
    }

    if (
      failure instanceof ServerUnreachableError ||
      failure instanceof TimeoutError
    ) {
      return { status: "unreachable", version, message }
    }

    return { status: "error", version, message }
  }

  /** Returns `true` when the server answers and the credentials are accepted. */
  async isReachable(): Promise<boolean> {
    return (await this.health()).status === "ok"
  }
}
