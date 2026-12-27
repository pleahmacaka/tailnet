import { expect, test } from "bun:test"
import { parseAuthId } from "../../src/lib/tailnet/authId.ts"

const ID = "hskey-authreq-1MKK9bmvgQ4F1ZUv_EWTtRhf"

test("the URL says what is waiting", () => {
  expect(parseAuthId(`https://hs.example.com/register/${ID}`)).toEqual({
    id: ID,
    kind: "machine"
  })
  expect(parseAuthId(`https://hs.example.com/auth/${ID}`)).toEqual({
    id: ID,
    kind: "ssh"
  })
  expect(parseAuthId(`/register/confirm/${ID}`)?.kind).toBe("machine")
})

test("an id alone is accepted without a guess at its kind", () => {
  expect(parseAuthId(`  ${ID}\n`)).toEqual({ id: ID, kind: null })
})

test("the URL is found in everything tailscale up prints", () => {
  const output = `\nTo authenticate, visit:\n\n\thttp://127.0.0.1:8080/register/${ID}\n\n`

  expect(parseAuthId(output)).toEqual({ id: ID, kind: "machine" })
})

test("ids from Headscale 0.28 have no prefix", () => {
  const id = "1MKK9bmvgQ4F1ZUv_EWTtRhf"

  expect(parseAuthId(`https://hs.example.com/register/${id}`)).toEqual({
    id,
    kind: "machine"
  })
  expect(parseAuthId(id)).toEqual({ id, kind: null })
})

test("anything else is not an id", () => {
  for (const text of [
    "",
    "https://hs.example.com/register/",
    "hskey-authreq-tooshort",
    `${ID}andmore`,
    "hskey-auth-ceZfn468UPI-R2dMRewGEb485zBY5Ot4msYVamGLVCv5G1x3vKlUl7Q6k6"
  ]) {
    expect(parseAuthId(text)).toBe(null)
  }
})
