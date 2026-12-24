import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { applyConfig } from "#lib/server/restart/apply.ts"
import { configTestProblem } from "#lib/server/restart/configtest.ts"
import { createRestarter } from "#lib/server/restart/restarter.ts"
import { splitRestartSpec } from "#lib/server/restart/spec.ts"

const options = { configPath: "/etc/headscale/config.yaml", dockerSocket: "" }

test("splitRestartSpec", () => {
  expect(splitRestartSpec("docker:headscale")).toEqual({
    kind: "docker",
    target: "headscale"
  })
  expect(splitRestartSpec("command: sh -c 'a: b'")).toEqual({
    kind: "command",
    target: "sh -c 'a: b'"
  })
  expect(splitRestartSpec("docker:")).toBeNull()
  expect(splitRestartSpec("podman:headscale")).toBeNull()
})

test("configTestProblem keeps the reason and nothing else", () => {
  const output = `2026-12-23T16:12:43Z WRN
WARN: The "x" configuration key is deprecated.

Error: configuration error: loading configuration: server_url cannot be used`

  expect(configTestProblem({ code: 1, output })).toBe(
    "server_url cannot be used"
  )
  expect(
    configTestProblem({
      code: 1,
      output: "2026-12-23T16:12:43Z FTL dns.base_domain must be set"
    })
  ).toBe("dns.base_domain must be set")
  expect(configTestProblem({ code: 0, output })).toBeNull()
  expect(configTestProblem({ code: 127, output: "not found" })).toBeNull()
  expect(configTestProblem({ code: null, output: "ENOENT" })).toBeNull()
})

describe("applyConfig", () => {
  /** A server that comes up only with the configs it is told to accept. */
  function server(accepts: string[], tested = (_config: string) => "") {
    const log: string[] = []
    const state = { file: "old", running: "old" as string | null }

    return {
      log,
      state,
      steps: {
        async write() {
          state.file = "new"
        },
        async restore() {
          state.file = "old"
        },
        restarter: {
          async restart() {
            log.push(`restart ${state.file}`)
            state.running = accepts.includes(state.file) ? state.file : null
          },
          async configTest() {
            return tested(state.file) || null
          }
        },
        comesUp: async () => state.running !== null,
        isUp: async () => state.running !== null
      }
    }
  }

  test("restarts with the new config", async () => {
    const { steps, state } = server(["old", "new"])

    expect(await applyConfig(steps)).toBe(true)
    expect(state).toEqual({ file: "new", running: "new" })
  })

  test("only saves when nothing can restart the server", async () => {
    const { steps, state } = server(["old", "new"])

    expect(await applyConfig({ ...steps, restarter: null })).toBe(false)
    expect(state).toEqual({ file: "new", running: "old" })
  })

  test("never restarts with a config that fails its test", async () => {
    const { steps, state, log } = server(["old"], file =>
      file === "new" ? "bad base domain" : ""
    )

    await expect(applyConfig(steps)).rejects.toThrow("bad base domain")
    expect(state).toEqual({ file: "old", running: "old" })
    expect(log).toEqual([])
  })

  test("ignores a test that fails for any config", async () => {
    const { steps, state } = server(["old", "new"], () => "permission denied")

    expect(await applyConfig(steps)).toBe(true)
    expect(state).toEqual({ file: "new", running: "new" })
  })

  test("goes back to the old config when the server does not come up", async () => {
    const { steps, state, log } = server(["old"])

    await expect(applyConfig(steps)).rejects.toThrow("running with it again")
    expect(state).toEqual({ file: "old", running: "old" })
    expect(log).toEqual(["restart new", "restart old"])
  })

  test("says so when even the old config does not come up", async () => {
    const { steps, state } = server([])

    await expect(applyConfig(steps)).rejects.toThrow("check its log")
    expect(state.file).toBe("old")
  })

  test("names the reason when the second restart fails", async () => {
    const { steps } = server([])
    const { restart } = steps.restarter
    let calls = 0
    steps.restarter.restart = async () => {
      calls += 1
      if (calls === 2) throw new Error("kill: no such process")
      await restart()
    }

    await expect(applyConfig(steps)).rejects.toThrow(
      "still down.\nkill: no such process"
    )
  })

  test("leaves a running server alone when the restart itself failed", async () => {
    const { steps, state, log } = server(["old", "new"])
    steps.restarter.restart = async () => {
      throw new Error("No such container: headscale")
    }

    await expect(applyConfig(steps)).rejects.toThrow("No such container")
    expect(state).toEqual({ file: "old", running: "old" })
    expect(log).toEqual([])
  })
})

describe("command", () => {
  test("reports what the command printed when it fails", async () => {
    const restarter = createRestarter("command:echo nope >&2; exit 3", options)

    await expect(restarter.restart()).rejects.toThrow("nope")
  })

  test("does not wait for a server left running in the background", async () => {
    const started = Date.now()
    await createRestarter("command:sleep 5 & exit 0", options).restart()

    expect(Date.now() - started).toBeLessThan(2000)
  })
})

describe("docker", () => {
  const calls: { method: string; path: string; body: unknown }[] = []
  let folder = ""
  let socket = ""
  let configTest = { code: 0, output: "" }
  let server: ReturnType<typeof Bun.serve>

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "panescale-"))
    socket = join(folder, "docker.sock")
    server = Bun.serve({
      unix: socket,
      async fetch(request) {
        const { pathname, search } = new URL(request.url)
        const body = request.method === "POST" ? await request.json() : null
        calls.push({ method: request.method, path: pathname + search, body })

        if (!/^\/(?:containers\/headscale|exec\/e1)\//.test(pathname)) {
          return Response.json(
            { message: "No such container: other" },
            { status: 404 }
          )
        }
        if (pathname === "/containers/headscale/restart") {
          return new Response(null, { status: 204 })
        }
        if (pathname === "/containers/headscale/exec") {
          return Response.json({ Id: "e1" }, { status: 201 })
        }
        if (pathname === "/exec/e1/start") {
          return new Response(configTest.output)
        }
        if (pathname === "/exec/e1/json") {
          return Response.json({ ExitCode: configTest.code })
        }

        return Response.json({
          Args: ["--config", "/config/headscale.yaml", "serve"],
          State: { Running: true, StartedAt: "2026-12-23T10:00:00.5Z" }
        })
      }
    })
  })

  afterAll(async () => {
    await server.stop(true)
    await rm(folder, { recursive: true })
  })

  const docker = (name: string) =>
    createRestarter(`docker:${name}`, { ...options, dockerSocket: socket })

  test("restarts the container", async () => {
    calls.length = 0
    await docker("headscale").restart()

    expect(calls).toEqual([
      { method: "POST", path: "/containers/headscale/restart?t=10", body: {} }
    ])
  })

  test("runs configtest in it, with the config file the server uses", async () => {
    configTest = {
      code: 1,
      output:
        "\u001b[31mError: configuration error: bad base domain\u001b[0m\r\n"
    }
    calls.length = 0

    expect(await docker("headscale").configTest()).toBe("bad base domain")
    expect(calls[1]?.body).toMatchObject({
      Cmd: ["headscale", "--config", "/config/headscale.yaml", "configtest"]
    })

    configTest = { code: 0, output: "" }
    expect(await docker("headscale").configTest()).toBeNull()
  })

  test("knows when the container started", async () => {
    expect(await docker("headscale").startedAt()).toEqual(
      new Date("2026-12-23T10:00:00.5Z")
    )
  })

  test("passes on what Docker says", async () => {
    await expect(docker("other").restart()).rejects.toThrow(
      "Docker says: No such container: other"
    )
    await expect(
      createRestarter("docker:headscale", {
        ...options,
        dockerSocket: join(folder, "missing.sock")
      }).restart()
    ).rejects.toThrow("Docker did not answer")
  })
})
