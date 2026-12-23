import { describe, expect, test } from "bun:test"
import { toMaskedPrefs } from "../../src/managers/prefs"

describe("masked prefs", () => {
  test("pairs every field with its Set flag", () => {
    expect(toMaskedPrefs({ routeAll: true, hostname: "box" })).toEqual({
      RouteAll: true,
      RouteAllSet: true,
      Hostname: "box",
      HostnameSet: true
    })
  })

  test("says which part of the update settings is meant", () => {
    expect(toMaskedPrefs({ autoUpdate: { check: false } })).toEqual({
      AutoUpdate: { check: false },
      AutoUpdateSet: { CheckSet: true, ApplySet: false }
    })
  })

  test("does not clear a field that is undefined", () => {
    expect(toMaskedPrefs({ hostname: undefined })).toEqual({})
  })

  test("stays empty for an empty patch", () => {
    expect(toMaskedPrefs({})).toEqual({})
  })
})
