import { afterEach, describe, expect, setSystemTime, test } from "bun:test"
import {
  InvalidRequestError,
  Tailscale,
  type TailscaleOAuthClient,
  UnauthorizedError
} from "../../src"
import { MOCK_OAUTH_CLIENT, type MockOptions, startMock } from "../mock"

let mock: ReturnType<typeof startMock>

function connect(
  options?: MockOptions,
  oauth: TailscaleOAuthClient = MOCK_OAUTH_CLIENT
) {
  mock = startMock(options)

  return new Tailscale({ oauth, baseUrl: mock.baseUrl })
}

const tokensIssued = () =>
  mock.requests.filter(line => line === "POST /oauth/token").length

afterEach(() => {
  setSystemTime()
  mock?.stop()
})

describe("an OAuth client", () => {
  test("gets one token and keeps using it", async () => {
    const control = connect()

    expect(await control.nodes.fetch()).not.toBeEmpty()
    await control.users.fetch()

    expect(tokensIssued()).toBe(1)
  })

  test("asks for one token when many requests start at once", async () => {
    const control = connect()

    await Promise.all([
      control.nodes.fetch(),
      control.users.fetch(),
      control.dns.nameservers()
    ])

    expect(tokensIssued()).toBe(1)
  })

  test("renews a token before it expires", async () => {
    const control = connect({ tokenLifetime: 3600 })
    const start = Date.now()
    await control.users.fetch()

    setSystemTime(start + 3500_000)
    await control.users.fetch()
    expect(tokensIssued()).toBe(1)

    setSystemTime(start + 3545_000)
    await control.users.fetch()
    expect(tokensIssued()).toBe(2)
  })

  test("replaces a token that is refused early, once for everyone", async () => {
    const control = connect()
    await control.users.fetch()
    mock.revokeTokens()

    const [users, nodes] = await Promise.all([
      control.users.fetch(),
      control.nodes.fetch()
    ])

    expect(users).not.toBeEmpty()
    expect(nodes).not.toBeEmpty()
    expect(tokensIssued()).toBe(2)
  })

  test("gives up when a fresh token is refused too", async () => {
    const control = connect({ tokenLifetime: 0 })

    await expect(control.users.fetch()).rejects.toThrow(UnauthorizedError)

    expect(tokensIssued()).toBe(2)
  })

  test("reports a wrong secret as unauthorized, and tries again later", async () => {
    const control = connect({}, { clientId: "mock", clientSecret: "nope" })

    expect((await control.health()).status).toBe("unauthorized")
    expect((await control.health()).status).toBe("unauthorized")
    expect(tokensIssued()).toBe(2)
  })

  test("only creates auth keys with tags, which then have no owner", async () => {
    const control = connect()

    await expect(control.keys.create({})).rejects.toThrow(InvalidRequestError)

    const key = await control.keys.create({ tags: ["tag:ci"] })
    expect(key).toMatchObject({ tags: ["tag:ci"], owner: null })
  })

  test("needs both halves", () => {
    expect(
      () => new Tailscale({ oauth: { clientId: "mock", clientSecret: "" } })
    ).toThrow("an id and a secret")
  })
})
