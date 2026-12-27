import { describe, expect, test } from "bun:test"
import {
  type MachineQuery,
  readMachineQuery,
  selectMachines,
  writeMachineQuery
} from "../../src/lib/tailnet/machineQuery.ts"
import { toMachineViews } from "../../src/lib/tailnet/machines.ts"
import { headscaleNode, inDays } from "./fixtures.ts"

const machines = toMachineViews(
  [
    headscaleNode({ id: "1", name: "laptop", os: "macOS" }),
    headscaleNode({
      id: "2",
      name: "db",
      hostname: "postgres",
      owner: null,
      tags: ["tag:server"],
      addresses: ["100.64.0.10"],
      expires: inDays(400),
      os: "linux"
    }),
    headscaleNode({
      id: "3",
      name: "nas",
      hostname: "nas",
      owner: { id: "2", name: "bob" },
      addresses: ["100.64.0.9"],
      online: false,
      lastSeen: inDays(-4),
      os: "linux"
    })
  ],
  { kind: "headscale" }
)

const select = (query: Partial<MachineQuery>) =>
  selectMachines(machines, {
    ...readMachineQuery(new URLSearchParams()),
    ...query
  })
    .map(({ name }) => name)
    .join()

describe("search", () => {
  test("covers name, hostname, address, owner, tag and system", () => {
    expect(select({ q: "LAP" })).toBe("laptop")
    expect(select({ q: "postgres" })).toBe("db")
    expect(select({ q: "100.64.0.9" })).toBe("nas")
    expect(select({ q: "bob" })).toBe("nas")
    expect(select({ q: "tag:server" })).toBe("db")
    expect(select({ q: "macos" })).toBe("laptop")
  })

  test("every word has to match", () => {
    expect(select({ q: "linux" })).toBe("db,nas")
    expect(select({ q: "linux bob" })).toBe("nas")
  })

  test("the owner is an exact name", () => {
    expect(select({ owner: "bob" })).toBe("nas")
    expect(select({ owner: "bo" })).toBe("")
  })
})

test("filters and sorts", () => {
  expect(select({ filter: "offline" })).toBe("nas")
  expect(select({ filter: "tagged" })).toBe("db")
  expect(select({ sort: "address" })).toBe("laptop,nas,db")
  expect(select({ sort: "owner" })).toBe("laptop,nas,db")
  expect(select({ sort: "expiry" })).toBe("db,laptop,nas")
})

test("the URL carries what is not the default and nothing it does not know", () => {
  const query = {
    q: "a b",
    filter: "offline",
    sort: "seen",
    owner: ""
  } as const
  const search = writeMachineQuery(query)

  expect(search).toBe("?q=a+b&filter=offline&sort=seen")
  expect(readMachineQuery(new URLSearchParams(search))).toEqual(query)
  expect(
    writeMachineQuery(readMachineQuery(new URLSearchParams("filter=nope")))
  ).toBe("")
})
