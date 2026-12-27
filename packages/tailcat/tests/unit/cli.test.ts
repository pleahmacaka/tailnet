import { describe, expect, test } from "bun:test"
import { firstLine, goDurationToMs, parsePong, rootArgs } from "../../src/cli"
import { TailcatExitError } from "../../src/errors"

describe("go durations", () => {
  test.each([
    ["42.1ms", 42.1],
    ["1.2ms", 1.2],
    ["1.003s", 1003],
    ["500µs", 0.5],
    ["1m30s", 90_000]
  ])("%s is %d ms", (text, ms) => {
    expect(goDurationToMs(text)).toBeCloseTo(ms, 6)
  })

  test("rejects anything else", () => {
    expect(() => goDurationToMs("soon")).toThrow()
  })
})

describe("pong lines", () => {
  test("reads a relayed pong", () => {
    expect(parsePong("pong in 42.1ms via DERP(sfo)")).toEqual({
      via: "derp",
      relay: "sfo",
      latencyMs: 42.1
    })
  })

  test("reads a direct pong", () => {
    expect(parsePong("pong in 1.2ms via 203.0.113.7:41641")).toEqual({
      via: "direct",
      endpoint: "203.0.113.7:41641",
      latencyMs: 1.2
    })
  })

  test("ignores other output", () => {
    expect(parsePong("# Selected bootstrap relay region 302")).toBeNull()
  })
})

describe("root flags", () => {
  test("stay empty by default", () => {
    expect(rootArgs({})).toEqual([])
  })

  test("carry the key and derp map", () => {
    expect(
      rootArgs({ key: "new", derpMapUrl: "https://x/derpmap.json" })
    ).toEqual(["--key=new", "--derpmap-url=https://x/derpmap.json"])
  })
})

describe("firstLine", () => {
  const streamOf = (...chunks: string[]) =>
    new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of chunks) {
            controller.enqueue(new TextEncoder().encode(chunk))
          }
          controller.close()
        }
      })
    ).body as ReadableStream<Uint8Array>

  test("puts a line together that comes in pieces", async () => {
    expect(await firstLine(streamOf('{"a"', ":1}\nhel", "lo\n"))).toBe(
      '{"a":1}'
    )
  })

  test("takes what there is when the stream ends", async () => {
    expect(await firstLine(streamOf("no newline"))).toBe("no newline")
  })
})

test("an error is the last thing the CLI says, not its whole usage text", () => {
  const stderr =
    "USAGE\n  tailcat ping\n\n2026/12/23 16:36:01 ping: context deadline exceeded\n"
  const error = new TailcatExitError(1, stderr)

  expect(error.message).toBe("ping: context deadline exceeded")
  expect(error.stderr).toBe(stderr)
  expect(new TailcatExitError(143, "").message).toBe("tailcat exited with 143")
})
