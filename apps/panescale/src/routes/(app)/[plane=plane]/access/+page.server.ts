import { fail } from "@sveltejs/kit"
import {
  ConflictError,
  type ControlPlaneKind,
  type PolicyCheck,
  UnsupportedError
} from "@tailnet/core"
import { Tailscale } from "@tailnet/tailscale"
import {
  type PolicyState,
  plainNewlines,
  readPolicyState
} from "#lib/policy/state.ts"
import { FormError } from "#lib/server/errors.ts"
import { mutate } from "#lib/server/forms.ts"
import { requirePlane } from "#lib/server/planes.ts"

/** The names a policy can use for people. Only there to help with typing. */
async function peopleOn(kind: ControlPlaneKind): Promise<string[]> {
  const users = await requirePlane(kind)
    .users.fetch()
    .catch(() => [])

  return users.map(user => {
    if (kind === "tailscale") return user.name

    // Headscale matches the email, or the name with an @ to tell it apart
    return user.email || (user.name.includes("@") ? user.name : `${user.name}@`)
  })
}

/** Where a tailnet that is managed from a repository keeps its policy. */
async function managedElsewhere(kind: ControlPlaneKind) {
  const plane = requirePlane(kind)
  if (!(plane instanceof Tailscale)) return null

  // a token without access to settings can still be allowed to edit the policy
  const settings = await plane.settings.fetch().catch(() => null)

  return settings?.aclsExternallyManagedOn
    ? { link: settings.aclsExternalLink ?? "" }
    : null
}

export async function load({ params }) {
  const [state, people, external] = await Promise.all([
    readPolicyState(requirePlane(params.plane)),
    peopleOn(params.plane),
    managedElsewhere(params.plane)
  ])

  return { state, people, external }
}

interface Submitted {
  policy: string
  /** The policy the editor was opened with, or null when there was none. */
  base: string | null
}

function submitted(form: FormData): Submitted {
  const field = (name: string) => plainNewlines(String(form.get(name) ?? ""))
  const policy = field("policy")
  if (!policy.trim()) {
    throw new FormError(
      "The policy is empty. To block everything, save a policy with an empty acls list."
    )
  }

  return { policy, base: form.has("stored") ? field("base") : null }
}

type Writable = Extract<PolicyState, { kind: "stored" | "none" }>

/** The server's current policy, when it is no longer the one being edited. */
async function currentPolicy(
  kind: ControlPlaneKind,
  base: string | null
): Promise<{ state: Writable; moved: boolean }> {
  const state = await readPolicyState(requirePlane(kind))
  if (state.kind === "file" || state.kind === "no-file") {
    throw new FormError(
      "Headscale is set to read its policy from a file, so it cannot be changed here"
    )
  }

  const current = state.kind === "stored" ? state.policy : null

  return { state, moved: current !== base }
}

/**
 * Null when the server cannot check a policy, which Headscale learned in 0.29.
 * Older ones still refuse a malformed policy when it is saved.
 */
async function tryCheck(
  kind: ControlPlaneKind,
  policy: string
): Promise<PolicyCheck | null> {
  try {
    return await requirePlane(kind).policy.check(policy)
  } catch (error) {
    if (error instanceof UnsupportedError) return null

    throw error
  }
}

const toConflict = (state: Writable) => ({
  policy: state.kind === "stored" ? state.policy : null,
  version: state.kind === "stored" ? state.version : null
})

export const actions = {
  check: ({ request, params }) =>
    mutate(async () => {
      const { policy } = submitted(await request.formData())
      const check = await requirePlane(params.plane).policy.check(policy)

      return { message: "", check }
    }),

  review: ({ request, params }) =>
    mutate(async () => {
      const { policy, base } = submitted(await request.formData())
      const { state, moved } = await currentPolicy(params.plane, base)
      if (moved) return { message: "", conflict: toConflict(state) }

      const check = await tryCheck(params.plane, policy)

      return { message: "", check, reviewed: check?.valid ?? true }
    }),

  save: async ({ request, params }) => {
    const result = await mutate(async () => {
      const { policy, base } = submitted(await request.formData())
      const plane = requirePlane(params.plane)

      // Headscale has no version to write against, so this comparison is what
      // keeps two people from overwriting each other
      const { state, moved } = await currentPolicy(params.plane, base)
      if (moved) return { message: "", conflict: toConflict(state) }

      const check = await tryCheck(params.plane, policy)
      if (check?.valid === false) return { message: "", check }

      try {
        await plane.policy.set(policy, toConflict(state).version ?? undefined)
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error

        const latest = await currentPolicy(params.plane, base)
        if (!latest.moved) throw error

        return { message: "", conflict: toConflict(latest.state) }
      }

      return { message: "Policy saved. It applies to every machine now." }
    })

    // nothing was saved, and the status is what the audit log goes by
    if ("conflict" in result) {
      return fail(409, {
        ...result,
        reason: "The policy was changed in the meantime, so it was not saved"
      })
    }
    if ("check" in result) {
      return fail(400, {
        ...result,
        reason: "The server refuses this policy, so it was not saved"
      })
    }

    return result
  }
}
