import { isIP } from "node:net"
import { FormError } from "./errors.ts"

const toHextets = (part: string) => (part ? part.split(":") : [])

/** An address as one big number, so a mask can be applied to it. */
function toNumber(address: string, family: 4 | 6): bigint {
  if (family === 4) {
    return address
      .split(".")
      .reduce((sum, octet) => (sum << 8n) | BigInt(octet), 0n)
  }

  const [head = "", tail] = address.split("::")
  const left = toHextets(head)
  const right = toHextets(tail ?? "")
  const gap = Array(8 - left.length - right.length).fill("0")

  return [...left, ...gap, ...right].reduce(
    (sum, hextet) => (sum << 16n) | BigInt(`0x${hextet}`),
    0n
  )
}

/**
 * Checks a subnet route the way `tailscale set --advertise-routes` does. The
 * daemon itself accepts `10.0.0.1/24` and then advertises something nobody can
 * approve.
 */
export function parseRoute(text: string): string {
  const [address = "", length = "", ...rest] = text.split("/")
  const family = isIP(address)
  const bits = family === 4 ? 32 : 128

  if (
    rest.length ||
    (family !== 4 && family !== 6) ||
    !/^\d{1,3}$/.test(length) ||
    Number(length) > bits ||
    address.includes("%") ||
    (family === 6 && address.includes("."))
  ) {
    throw new FormError(`${text} is not a subnet, like 192.168.1.0/24`)
  }

  const hostBits = BigInt(bits - Number(length))
  if (toNumber(address, family) & ((1n << hostBits) - 1n)) {
    throw new FormError(
      `${text} is an address inside a subnet. Use the address the subnet starts with.`
    )
  }

  return `${address.toLowerCase()}/${Number(length)}`
}
