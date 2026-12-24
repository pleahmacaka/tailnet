import { afterEach, describe, expect, test } from "bun:test"
import {
  ConflictError,
  Http,
  InvalidRequestError,
  NotFoundError,
  ServerUnreachableError,
  TimeoutError,
  UnauthorizedError
} from "../../src"

const realFetch = globalThis.fetch

function stub(
  status: number,
  body: string,
  headers: Record<string, string> = {}
) {
  globalThis.fetch = (async () =>
    new Response(body, { status, headers })) as unknown as typeof fetch
}

afterEach(() => {
  globalThis.fetch = realFetch
})

describe("Http", () => {
  test("rejects missing credentials", () => {
    expect(() => new Http({ baseUrl: "", apiKey: "k" })).toThrow("base url")
    expect(() => new Http({ baseUrl: "http://x", apiKey: "" })).toThrow(
      "api key"
    )
  })

  test("trims trailing slashes off the base url", () => {
    expect(new Http({ baseUrl: "http://x:8080///", apiKey: "k" }).baseUrl).toBe(
      "http://x:8080"
    )
  })

  test.each([
    [401, UnauthorizedError],
    [403, UnauthorizedError],
    [404, NotFoundError],
    [400, InvalidRequestError],
    [409, ConflictError],
    [412, ConflictError]
  ])("maps HTTP %i onto a typed error", async (status, expected) => {
    stub(status, JSON.stringify({ message: "nope" }))
    const http = new Http({
      baseUrl: "http://x",
      apiKey: "k",
      readErrorMessage: body => (body as { message: string }).message
    })

    await expect(http.json("/thing")).rejects.toBeInstanceOf(expected)
  })

  test("carries the server's message through", async () => {
    stub(500, JSON.stringify({ message: "user not empty" }))
    const http = new Http({
      baseUrl: "http://x",
      apiKey: "k",
      readErrorMessage: body => (body as { message: string }).message
    })

    await expect(http.json("/thing")).rejects.toThrow("user not empty")
  })

  test("returns raw text when asked, with headers", async () => {
    stub(200, "{ // hujson\n}", { etag: '"abc"' })
    const http = new Http({ baseUrl: "http://x", apiKey: "k" })

    const response = await http.request<string>("/acl", { asText: true })

    expect(response.data).toContain("hujson")
    expect(response.headers.get("etag")).toBe('"abc"')
  })

  test("keeps the status when the error body is not JSON", async () => {
    stub(404, "404 page not found\n")
    const http = new Http({ baseUrl: "http://x", apiKey: "k" })

    const failure = http.json("/x")
    await expect(failure).rejects.toBeInstanceOf(NotFoundError)
    await expect(failure).rejects.toThrow("404 page not found")
  })

  test("does not pass a proxy's error page off as a message", async () => {
    stub(502, "<html><h1>Bad Gateway</h1></html>")
    const http = new Http({ baseUrl: "http://x", apiKey: "k" })

    await expect(http.json("/x")).rejects.toThrow("HTTP 502 from http://x")
  })

  test("treats an empty body as an empty object", async () => {
    stub(200, "")

    expect(
      await new Http({ baseUrl: "http://x", apiKey: "k" }).json<object>("/x")
    ).toEqual({})
  })

  test("reports a refused connection", async () => {
    const http = new Http({ baseUrl: "http://127.0.0.1:1", apiKey: "k" })

    await expect(http.json("/x")).rejects.toBeInstanceOf(ServerUnreachableError)
  })

  test("says why when it is more than a refused connection", async () => {
    const http = new Http({ baseUrl: "http://x", apiKey: "two\nlines" })

    await expect(http.json("/x")).rejects.toThrow(/^Cannot reach .*: .+/)
  })

  test("explains an answer that is not JSON, like a proxy's login page", async () => {
    stub(200, "<!doctype html>")
    const http = new Http({ baseUrl: "http://x", apiKey: "k" })

    await expect(http.json("/x")).rejects.toThrow("other than JSON")
  })

  test("reports a server that hangs up halfway through the body", async () => {
    const server = Bun.listen({
      hostname: "127.0.0.1",
      port: 0,
      socket: {
        data(socket) {
          socket.end("HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\n{")
        }
      }
    })
    const http = new Http({
      baseUrl: `http://127.0.0.1:${server.port}`,
      apiKey: "k"
    })

    try {
      await expect(http.json("/x")).rejects.toBeInstanceOf(
        ServerUnreachableError
      )
    } finally {
      server.stop(true)
    }
  })

  test("reports a server that never answers", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: () => new Promise<Response>(() => {})
    })
    const http = new Http({
      baseUrl: server.url.origin,
      apiKey: "k",
      timeout: 50
    })

    try {
      await expect(http.json("/x")).rejects.toBeInstanceOf(TimeoutError)
    } finally {
      server.stop(true)
    }
  })
})
