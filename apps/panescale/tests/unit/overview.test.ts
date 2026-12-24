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

  test("the key PaneScale signs in with, and no other", () => {
    const apiKey = (prefix: string, days: number) =>
      ({ prefix, expiration: inDays(days) }) as HeadscaleApiKey
    const ownSecret = "hskey-api-mine-secret"
    const titles = (days: number) =>
      overview([], {
        ownSecret,
        apiKeys: [
          apiKey("hskey-api-other-***", 1),
          apiKey("hskey-api-mine-***", days)
        ]
      }).attention.map(({ reasons }) => reasons[0]?.label)

    expect(titles(5)).toEqual(["Expires in 5 days"])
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
        "Auth key created for Alice",
        "laptop joined",
        "Alice was added"
      ]
    )
  })

  test("a connected machine did not go offline", () => {
    const { activity } = overview([headscaleNode()])

    expect(activity.map(({ kind }) => kind)).toEqual(["joined"])
  })
})
