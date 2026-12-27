import { FormError } from "./errors.ts"

/**
 * Checks the address of a control server and returns it the way the daemon
 * compares it, without a trailing slash.
 */
export function parseControlUrl(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : null
  if (!url || !["http:", "https:"].includes(url.protocol)) {
    throw new FormError(
      `${value} is not an address like https://headscale.example.com`
    )
  }

  return url.href.replace(/\/+$/, "")
}
