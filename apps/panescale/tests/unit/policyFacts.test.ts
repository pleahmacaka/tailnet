import { expect, test } from "bun:test"
import { readPolicyFacts } from "../../src/lib/tailnet/policy.ts"

test("tags come out of a policy with comments and trailing commas", () => {
  const facts = readPolicyFacts(`{
    // who may use which tag
    "tagOwners": { "tag:web": ["alice@"], "tag:db": ["alice@"], },
  }`)

  expect(facts).toEqual({
    tags: ["tag:db", "tag:web"],
    autoApprovesRoutes: false
  })
})

test("field names are not case sensitive, as on the server", () => {
  const facts = readPolicyFacts(
    `{"TagOwners": {"tag:a": []}, "autoapprovers": {"exitnode": ["tag:a"]}}`
  )

  expect(facts).toEqual({ tags: ["tag:a"], autoApprovesRoutes: true })
})

test("a policy that cannot be read has nothing to offer", () => {
  const nothing = { tags: [], autoApprovesRoutes: false }

  for (const policy of ["", "{", "null", "[]", `{"tagOwners": null}`]) {
    expect(readPolicyFacts(policy)).toEqual(nothing)
  }
})
