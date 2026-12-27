import { describe, expect, test } from "bun:test"
import type { KeyOps, NodeOps, PolicyOps, UserOps } from "../../src"
import {
  ApiError,
  ServerUnreachableError,
  Tailnet,
  TimeoutError,
  UnauthorizedError
} from "../../src"

class Stub extends Tailnet {
  readonly name = "headscale"

  readonly nodes = {} as NodeOps

  readonly users = {} as UserOps

  readonly keys = {} as KeyOps

  readonly policy = {} as PolicyOps

  constructor(
    private readonly failure: Error | null = null,
    private readonly versionFails = false
  ) {
    super()
  }

  async version() {
    if (this.versionFails) throw new Error("no version endpoint")

    return "v1.2.3"
  }

  protected async probe() {
    if (this.failure) throw this.failure
  }
}

describe("health", () => {
  test("is ok when the credentials are accepted", async () => {
    expect(await new Stub().health()).toEqual({
      status: "ok",
      version: "v1.2.3"
    })
    expect(await new Stub().isReachable()).toBe(true)
  })

  test("does not need the version endpoint", async () => {
    expect(await new Stub(null, true).health()).toEqual({
      status: "ok",
      version: null
    })
  })

  test.each([
    [new UnauthorizedError("bad key"), "unauthorized"],
    [new ServerUnreachableError("http://x"), "unreachable"],
    [new TimeoutError("http://x", 1000), "unreachable"],
    [new ApiError(500, "boom"), "error"]
  ] as const)("tells %p apart", async (failure, status) => {
    const control = new Stub(failure)

    expect(await control.health()).toEqual({
      status,
      version: "v1.2.3",
      message: failure.message
    })
    expect(await control.isReachable()).toBe(false)
  })
})
