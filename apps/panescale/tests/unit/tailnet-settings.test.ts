import { describe, expect, test } from "bun:test"
import { settingsPatch, toTailnetForm } from "#lib/settings/tailnet.ts"

const base = toTailnetForm({
  devicesApprovalOn: false,
  usersApprovalOn: null,
  devicesKeyDurationDays: 180
})

describe("tailnet settings", () => {
  test("keep what was not returned apart from what is off", () => {
    expect(base.devicesApprovalOn).toBe(false)
    expect(base.usersApprovalOn).toBeNull()
    expect(base.httpsEnabled).toBeNull()
  })

  test("only send what changed", () => {
    expect(settingsPatch(base, { ...base, devicesApprovalOn: true })).toEqual({
      patch: { devicesApprovalOn: true }
    })
  })

  test("never send what could not be read", () => {
    expect(settingsPatch(base, { ...base, usersApprovalOn: true })).toEqual({
      problem: "There is nothing to change"
    })
  })

  test("refuse what Tailscale would refuse", () => {
    for (const devicesKeyDurationDays of [0, 181, 1.5, null]) {
      expect(
        settingsPatch(base, { ...base, devicesKeyDurationDays })
      ).toHaveProperty("problem")
    }
  })
})
