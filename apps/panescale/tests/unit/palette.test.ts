import { describe, expect, test } from "bun:test"
import { findEntries, toEntries } from "../../src/lib/palette.ts"
import { isShortcut, shortcutLabel } from "../../src/lib/shortcuts.ts"
import { readView } from "../../src/lib/view.svelte.ts"

const person = (name: string, label: string) => ({
  plane: "tailscale" as const,
  person: { name, label, picture: "" },
  email: name
})

const machine = (name: string, words: string[] = []) => ({
  plane: "headscale" as const,
  id: name,
  name,
  owner: "alice",
  address: "100.64.0.1",
  words,
  online: true
})

const entries = [
  {
    id: "machines",
    group: "Pages" as const,
    label: "Machines",
    details: [],
    plane: "headscale" as const,
    href: "/headscale/machines"
  },
  ...toEntries({
    machines: [
      machine("backup-db"),
      machine("db", ["tag:server"]),
      machine("router")
    ],
    people: [person("alice@example.com", "Alice Example")],
    missing: []
  })
]

const find = (query: string) =>
  findEntries(entries, query).map(({ label }) => label)

describe("the search", () => {
  test("lists only pages until something is typed", () => {
    expect(find("  ")).toEqual(["Machines"])
  })

  test("puts names that start with it first", () => {
    expect(find("db")).toEqual(["db", "backup-db"])
  })

  test("finds by tag, address, login and server, in any order", () => {
    expect(find("tag:server")).toEqual(["db"])
    expect(find("100.64 router")).toEqual(["router"])
    expect(find("alice@example")).toEqual(["Alice Example"])
    expect(find("tails alice")).toEqual(["Alice Example"])
    expect(find("nothing")).toEqual([])
  })

  test("does not match the middle of a server's name", () => {
    // every machine here has an owner called alice
    expect(find("al machines")).toEqual([])
    expect(find("heads machines")).toEqual(["Machines"])
  })

  test("a person comes with what opens their card, a machine with a page", () => {
    const [alice] = findEntries(entries, "alice example")
    const [router] = findEntries(entries, "router")

    expect(alice?.person?.name).toBe("alice@example.com")
    expect(router?.href).toBe("/headscale/machines/router")
  })
})

describe("a shortcut", () => {
  const press = (key: string, code: string, held: object = { ctrlKey: true }) =>
    ({
      key,
      code,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      ...held
    }) as const

  test("needs Ctrl, or Command on a Mac, and nothing else", () => {
    const command = { metaKey: true }

    expect(isShortcut(press("k", "KeyK"), "k", false)).toBe(true)
    expect(isShortcut(press("k", "KeyK", command), "k", true)).toBe(true)
    expect(isShortcut(press("k", "KeyK"), "k", true)).toBe(false)
    expect(isShortcut(press("k", "KeyK", {}), "k", false)).toBe(false)
    expect(
      isShortcut(
        press("K", "KeyK", { ctrlKey: true, shiftKey: true }),
        "k",
        false
      )
    ).toBe(false)
  })

  test("works while a Korean layout is on, and follows a Latin one", () => {
    expect(isShortcut(press("ㅏ", "KeyK"), "k", false)).toBe(true)
    // the key in the place of k types t on Dvorak
    expect(isShortcut(press("t", "KeyK"), "k", false)).toBe(false)
    expect(isShortcut(press(",", "KeyW"), ",", false)).toBe(true)
  })

  test("is written the way the keyboard does", () => {
    expect(shortcutLabel("k", false)).toBe("Ctrl K")
    expect(shortcutLabel(",", true)).toBe("⌘ ,")
  })
})

test("an unknown view falls back to the list", () => {
  expect(readView("grid")).toBe("grid")
  expect(readView("spreadsheet")).toBe("list")
  expect(readView(undefined)).toBe("list")
})
