import { describe, expect, test } from "bun:test"
import type { ControlPlaneKind, TailnetNode, TailnetUser } from "@tailnet/core"
import type { HeadscaleApiKey } from "@tailnet/headscale"
import { toMachineViews } from "../../src/lib/tailnet/machines.ts"
import {
  type OverviewSources,
  toOverview
} from "../../src/lib/tailnet/overview.ts"
import {
  authKey,
  headscaleNode,
  inDays,
  NOW,
  tailscaleNode,
  user
} from "./fixtures.ts"

function overview(
  nodes: TailnetNode[],
  rest: Partial<OverviewSources> = {},
  kind: ControlPlaneKind = "headscale"
) {
  const users: TailnetUser[] = rest.users ?? []

  return toOverview({
    kind,
    machines: toMachineViews(nodes, { kind, users, now: NOW }),
    users,
    keys: [],
    policyUpdatedAt: null,
    now: NOW,
    ...rest
  })
}

describe("the numbers", () => {
  test("someone is connected while one of their machines is", () => {
    const { machines, people } = overview(
      [
        headscaleNode({ id: "1", online: false }),
        headscaleNode({ id: "2" }),
        headscaleNode({ id: "3", owner: null, tags: ["tag:server"] }),
        headscaleNode({
          id: "4",
          owner: { id: "2", name: "bob" },
          online: false
        })
      ],
      { users: [user("alice"), user("bob"), user("carol")] }
    )

    expect(machines).toEqual({ connected: 2, total: 4 })
    expect(people).toEqual({ connected: 1, total: 3 })
  })

  test("someone a machine is only shared with does not count", () => {
    const users = [user("alice"), user("guest", { type: "shared" })]

    expect(overview([], { users }, "tailscale").people?.total).toBe(1)
  })

  test("only keys that still work, and the first of them to run out", () => {
    const keys = [
      authKey({ id: "1", expires: inDays(9) }),
      authKey({ id: "2", expires: inDays(3) }),
      authKey({ id: "3", expires: inDays(-1), valid: false }),
      authKey({ id: "4", expires: null })
    ]

    expect(overview([], { keys }).keys).toEqual({
      active: 3,
      nextExpiry: inDays(3)
    })
  })

  test("what may not be read is not reported as zero", () => {
    const { people, keys } = overview([], { users: null, keys: null })

    expect({ people, keys }).toEqual({ people: null, keys: null })
  })

  test("both exit routes are one exit node and no network", () => {
    const { routes } = overview([
      headscaleNode({
        advertisedRoutes: ["0.0.0.0/0", "::/0", "10.0.0.0/24", "10.1.0.0/24"],
        enabledRoutes: ["0.0.0.0/0", "::/0", "10.0.0.0/24"]
      })
    ])

    expect(routes).toEqual({ approved: 1, waiting: 1, exitNodes: 1 })
  })
})

describe("the machines listed first", () => {
  const names = (nodes: TailnetNode[]) =>
    overview(nodes).roster.map(({ name }) => name)

  test("offline ones by when they left, then those with a problem", () => {
    const listed = names([
      headscaleNode({ id: "1", name: "fine" }),
      headscaleNode({ id: "2", name: "soon", expires: inDays(2) }),
      headscaleNode({
        id: "3",
        name: "long-gone",
        online: false,
        lastSeen: inDays(-9)
      }),
      headscaleNode({
        id: "4",
        name: "just-left",
        online: false,
        lastSeen: inDays(-1)
      })
    ])

    expect(listed).toEqual(["just-left", "long-gone", "soon", "fine"])
  })

  test("offline ones leave half of the places to the others", () => {
    const many = (count: number, online: boolean) =>
      Array.from({ length: count }, (_, index) =>
        headscaleNode({
          id: `${online} ${index}`,
          name: online ? "on" : "off",
          online
        })
      )
    const count = (listed: string[], name: string) =>
      listed.filter(each => each === name).length

    const crowded = names([...many(20, false), ...many(20, true)])
    expect([count(crowded, "off"), count(crowded, "on")]).toEqual([4, 4])

    const mostlyOff = names([...many(20, false), ...many(1, true)])
    expect([count(mostlyOff, "off"), count(mostlyOff, "on")]).toEqual([7, 1])
  })
})

describe("what needs attention", () => {
  test("the most pressing comes first", () => {
    const { attention } = overview(
      [
        tailscaleNode({ id: "1", name: "old" }, { updateAvailable: true }),
        tailscaleNode({ id: "2", name: "soon", expires: inDays(2) }),
        tailscaleNode({ id: "3", name: "gone", expires: inDays(-2) }),
        tailscaleNode({ id: "4", name: "fine" })
      ],
      {
        users: [
          user(
            "dave@example.com",
            { status: "needs-approval" },
            { displayName: "Dave" }
          )
        ]
      },
      "tailscale"
    )

    expect(attention.map(({ title }) => title)).toEqual([
      "gone",
      "Dave",
      "soon",
      "old"
    ])
  })

  test("the key in use, and no other", () => {
    const apiKey = (prefix: string, days: number) =>
      ({ prefix, expiration: inDays(days) }) as HeadscaleApiKey
    const secret = "hskey-api-mine-secret"
    const titles = (days: number, isServers = true) =>
      overview([], {
        ownKey: { secret, isServers },
        apiKeys: [
          apiKey("hskey-api-other-***", 1),
          apiKey("hskey-api-mine-***", days)
        ]
      }).attention.map(({ title, reasons }) => [title, reasons[0]?.label])

    expect(titles(5)).toEqual([["API key of PaneScale", "Expires in 5d"]])
    expect(titles(5, false)).toEqual([["Your API key", "Expires in 5d"]])
    expect(titles(50)).toEqual([])
  })
})

describe("recent activity", () => {
  test("is the newest first, without what has no date", () => {
    const { activity } = overview(
      [
        headscaleNode({
          name: "laptop",
          createdAt: inDays(-10),
          lastSeen: inDays(-1),
          online: false
        })
      ],
      {
        users: [
          user("alice", {}, { displayName: "Alice", createdAt: inDays(-20) }),
          user("bob", {}, { createdAt: "0001-01-01T00:00:00Z" })
        ],
        keys: [authKey({ createdAt: inDays(-5) })],
        policyUpdatedAt: inDays(-3)
      }
    )

    expect(activity.map(({ subject, event }) => `${subject} ${event}`)).toEqual(
      [
        "laptop went offline",
        "Access policy changed",
        "Auth key for Alice",
        "laptop joined",
        "Alice was added"
      ]
    )
  })

  test("many of a kind in a row are one event", () => {
    const joined = Array.from({ length: 6 }, (_, index) =>
      headscaleNode({
        id: `${index}`,
        name: `web-${index}`,
        createdAt: inDays(-1 - index / 10)
      })
    )
    const { activity } = overview(joined, {
      keys: [
        authKey({ id: "1", createdAt: inDays(-3) }),
        authKey({ id: "2", createdAt: inDays(-3.5) }),
        // too long ago to belong to the same occasion
        authKey({ id: "3", createdAt: inDays(-30) })
      ]
    })

    expect(
      activity.map(({ subject, event, href }) => `${subject} ${event} ${href}`)
    ).toEqual([
      "web-0 and 5 others joined /headscale/machines",
      "2 auth keys created /headscale/keys",
      "Auth key for alice /headscale/keys"
    ])
  })

  test("a connected machine did not go offline", () => {
    const { activity } = overview([headscaleNode()])

    expect(activity.map(({ kind }) => kind)).toEqual(["joined"])
  })
})
