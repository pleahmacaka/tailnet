import { describe, expect, test } from "bun:test"
import { breakingAllowed, control } from "../harness"

/** These write to your own server. They should change nothing on a healthy one. */
describe.skipIf(!breakingAllowed)("your own server", () => {
  test("has no node that is missing an address", async () => {
    expect(await control.nodes.backfillAddresses()).toEqual([])
  })

  test("takes its own policy back", async () => {
    const { policy } = await control.policy.fetch()
    if (!policy) return

    expect((await control.policy.set(policy)).policy).toBe(policy)
  })
})
