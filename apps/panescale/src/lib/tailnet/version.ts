/**
 * Whether a Headscale server is older than `0.<minor>`, for controls it could
 * not carry out. A server without a release number counts as new enough, the way
 * the client package treats it.
 */
export function isHeadscaleBefore(
  version: string | null,
  minor: number
): boolean {
  const [, actual] = /^v?0\.(\d+)/.exec(version ?? "") ?? []

  return actual !== undefined && Number(actual) < minor
}
