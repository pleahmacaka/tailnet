import { expect, test } from "bun:test"
import { goesDown } from "../../src/lib/pages.ts"

test.each([
  ["/headscale", "/headscale/machines", true],
  ["/headscale/keys", "/headscale/uptime", true],
  ["/headscale/dns", "/headscale/uptime", false],
  ["/headscale/settings", "/tailscale", true],
  ["/tailscale/machines", "/headscale/settings", false],
  ["/headscale/dns", "/local", true],
  ["/local", "/headscale", false],
  // from a list into one of its entries and back
  ["/headscale/machines", "/headscale/machines/3", true],
  ["/headscale/machines/3", "/headscale/machines", false]
])("from %s to %s goes down: %p", (from, to, expected) => {
  expect(goesDown(from, to)).toBe(expected)
})
