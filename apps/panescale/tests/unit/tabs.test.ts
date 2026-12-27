import { expect, test } from "bun:test"
import { readTab, tabHref } from "../../src/lib/tabs.ts"
import { machineTabs } from "../../src/lib/tailnet/machineTabs.ts"

const asked = (tab: string, hasUptime: boolean) =>
  readTab(machineTabs(hasUptime), new URLSearchParams(tab && { tab }))

test("an address without a tab, or with one that is gone, opens the first", () => {
  expect(asked("", true)).toBe("overview")
  expect(asked("nonsense", true)).toBe("overview")
  expect(asked("uptime", false)).toBe("overview")
})

test("a tab is found by its name", () => {
  expect(asked("uptime", true)).toBe("uptime")
  expect(asked("settings", false)).toBe("settings")
})

test("the first tab needs no name in its address", () => {
  expect(tabHref(machineTabs(true), "overview")).toBe("?")
  expect(tabHref(machineTabs(true), "uptime")).toBe("?tab=uptime")
})
