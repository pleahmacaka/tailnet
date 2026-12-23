import { describe, expect, test } from "bun:test"
import { toMachineViews } from "../../src/lib/tailnet/machines.ts"
import { toRouteViews, withRoutes } from "../../src/lib/tailnet/routes.ts"
import { headscaleNode } from "./fixtures.ts"

const EXIT = ["0.0.0.0/0", "::/0"]

const node = (advertised: string[], approved: string[], online = true) => ({
  advertisedRoutes: advertised,
  enabledRoutes: approved,
  online
})

describe("grouping", () => {
  test("both exit routes are one decision, ahead of the subnets", () => {
    const views = toRouteViews(
      node(["10.0.0.0/24", "::/0", "0.0.0.0/0"], []),
      null
    )

    expect(views.map(({ key, prefixes }) => [key, prefixes])).toEqual([
      ["exit", EXIT],
      ["10.0.0.0/24", ["10.0.0.0/24"]]
    ])
  })

  test("half an approved exit node still waits", () => {
    const [exit] = toRouteViews(node(EXIT, ["0.0.0.0/0"]), null)

    expect(exit).toMatchObject({ approved: false, state: "waiting" })
  })

  test("a route that is approved but no longer advertised stays visible", () => {
    const [route] = toRouteViews(node([], ["10.0.0.0/24"]), null)

    expect(route).toMatchObject({ approved: true, state: "withdrawn" })
  })

  test("without word on who serves, approved is all there is to say", () => {
    const [route] = toRouteViews(node(["10.0.0.0/24"], ["10.0.0.0/24"]), null)

    expect(route?.state).toBe("approved")
  })
})

describe("who serves a route on Headscale", () => {
  const route = ["10.0.0.0/24"]
  const router = (id: string, name: string, serves: string[], online = true) =>
    headscaleNode(
      { id, name, online, advertisedRoutes: route, enabledRoutes: route },
      { subnetRoutes: serves }
    )

  test("the standby machine points at the one that carries the traffic", () => {
    const views = toMachineViews(
      [router("1", "first", route), router("2", "second", [])],
      { kind: "headscale" }
    )

    expect(views.map(({ routes }) => routes[0])).toMatchObject([
      { state: "serving", servedBy: null },
      { state: "standby", servedBy: { id: "1", name: "first" } }
    ])
  })

  test("an exit node that is off does not serve, whatever the server lists", () => {
    const [view] = toMachineViews(
      [
        headscaleNode(
          { online: false, advertisedRoutes: EXIT, enabledRoutes: EXIT },
          { subnetRoutes: EXIT }
        )
      ],
      { kind: "headscale" }
    )

    expect(view?.routes[0]).toMatchObject({ state: "standby", servedBy: null })
  })
})

test("switching a route keeps the others", () => {
  expect(withRoutes(["10.0.0.0/24"], EXIT, true)).toEqual([
    "10.0.0.0/24",
    ...EXIT
  ])
  expect(withRoutes(["10.0.0.0/24", ...EXIT], EXIT, false)).toEqual([
    "10.0.0.0/24"
  ])
})
