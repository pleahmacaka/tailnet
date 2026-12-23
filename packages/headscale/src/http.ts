import {
  Http,
  type HttpOptions,
  type HttpResponse,
  type RequestOptions,
  ServerUnreachableError,
  TimeoutError,
  UnsupportedError
} from "@tailnet/core"
import type { HeadscaleVersion } from "./types"

/** 0.28 gave nodes and auth keys the shape this client reads. */
const OLDEST_MINOR = 28

/** `null` for a build that carries no release number. */
function minorOf(version: string | null): number | null {
  const [, major, minor] = /^v?(\d+)\.(\d+)/.exec(version ?? "") ?? []
  if (!major || !minor) return null

  return major === "0" ? Number(minor) : Number.POSITIVE_INFINITY
}

/**
 * The Headscale API, for servers this client understands.
 *
 * The first request also asks for the version, so a server that is too old says
 * so instead of failing later on a field it does not have.
 *
 * @internal
 */
export class HeadscaleHttp extends Http {
  private readonly root: Http

  private supported: Promise<void> | undefined

  constructor(options: HttpOptions) {
    super({ ...options, baseUrl: `${options.baseUrl}/api/v1` })
    this.root = new Http({ ...options, apiKey: null })
  }

  override async request<T>(
    path: string,
    options?: RequestOptions
  ): Promise<HttpResponse<T>> {
    // only success is remembered, so an upgraded server is noticed
    this.supported ??= this.require(OLDEST_MINOR, "This client").catch(
      error => {
        this.supported = undefined
        throw error
      }
    )
    await this.supported

    return super.request<T>(path, options)
  }

  version(): Promise<HeadscaleVersion> {
    return this.root.json<HeadscaleVersion>("/version")
  }

  /**
   * Whether the server is older than `0.<minor>`. A server that does not give a
   * version counts as new enough: a proxy can hide the endpoint, and builds from
   * source have no number.
   */
  async isOlderThan(minor: number): Promise<boolean> {
    return isOlder(await this.releaseOrNull(), minor)
  }

  /** Throws when the server is older than `0.<minor>`. */
  async require(minor: number, what: string): Promise<void> {
    const release = await this.releaseOrNull()

    if (isOlder(release, minor)) {
      throw new UnsupportedError(
        `${what} needs Headscale 0.${minor} or newer, but the server runs ${release}`
      )
    }
  }

  private async releaseOrNull(): Promise<string | null> {
    try {
      return (await this.version()).version
    } catch (error) {
      if (
        error instanceof ServerUnreachableError ||
        error instanceof TimeoutError
      ) {
        throw error
      }

      return null
    }
  }
}

function isOlder(release: string | null, minor: number): boolean {
  const actual = minorOf(release)

  return actual !== null && actual < minor
}
