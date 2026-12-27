import { isIPv6 } from "node:net"

const FREE_FAILURES = 5
const FIRST_DELAY = 5
const LONGEST_DELAY = 15 * 60
const FORGET_AFTER = 60 * 60
const MAX_ADDRESSES = 10_000

interface Attempts {
  failures: number
  /** No attempt is looked at before this time, in milliseconds. */
  until: number
  /** When the failures stop counting, in milliseconds. */
  forgetAt: number
}

/** Slows down password guessing, separately for each client address. */
export class Throttle {
  private readonly records = new Map<string, Attempts>()

  /**
   * Seconds to wait, or 0 when the attempt may go ahead.
   *
   * An attempt counts as failed from the start, so sending many at once gains
   * nothing. Call `forgive` or `clear` when it turns out to be right.
   */
  attempt(address: string, now = Date.now()): number {
    const key = network(address)
    const known = this.records.get(key)
    const record = known && known.forgetAt > now ? known : null

    if (record && record.until > now) {
      return Math.ceil((record.until - now) / 1000)
    }

    const failures = (record?.failures ?? 0) + 1
    const until = now + delay(failures) * 1000

    // reinserting keeps the map ordered from oldest to newest
    this.records.delete(key)
    this.records.set(key, {
      failures,
      until,
      forgetAt: until + FORGET_AFTER * 1000
    })
    this.prune()

    return 0
  }

  /**
   * Takes back one attempt and leaves the rest. A viewer who signs in must not
   * wipe the record of someone guessing the admin password.
   */
  forgive(address: string) {
    const record = this.records.get(network(address))
    if (!record) return

    record.failures -= 1
    record.until = 0
  }

  clear(address: string) {
    this.records.delete(network(address))
  }

  private prune() {
    if (this.records.size <= MAX_ADDRESSES) return

    const [oldest] = this.records.keys()
    if (oldest) this.records.delete(oldest)
  }
}

function delay(failures: number): number {
  if (failures < FREE_FAILURES) return 0

  return Math.min(FIRST_DELAY * 2 ** (failures - FREE_FAILURES), LONGEST_DELAY)
}

/** One IPv6 customer usually holds a whole /64, so that counts as one client. */
function network(address: string): string {
  if (!isIPv6(address) || address.toLowerCase().startsWith("::ffff:")) {
    return address
  }

  const [head = "", tail] = address.toLowerCase().split("::")
  const start = head.split(":").filter(Boolean)
  const end = tail?.split(":").filter(Boolean) ?? []
  const missing = Math.max(0, 8 - start.length - end.length)
  const groups = [...start, ...Array(missing).fill("0"), ...end]

  return groups
    .slice(0, 4)
    .map(group => Number.parseInt(group, 16).toString(16))
    .join(":")
}
