import type { ControlPlaneKind, TailnetNode } from "@tailnet/core"
import { toMachineViews } from "#lib/tailnet/machines.ts"
import { type PolicyFacts, readPolicyFacts } from "#lib/tailnet/policy.ts"
import { explain, FormError, orNull } from "./errors.ts"
import { list } from "./forms.ts"
import { localHosts, localHostsWithVersions } from "./hostinfo.ts"
import { requirePlane } from "./planes.ts"

/** Every machine as the control plane reports it, completed by the daemon. */
export async function loadMachines(kind: ControlPlaneKind) {
  const plane = requirePlane(kind)
  const [nodes, users, hosts] = await Promise.all([
    plane.nodes.fetch(),
    // a Tailscale token can be allowed to read machines and not users, which
    // only costs the names of the owners
    orNull(plane.users.fetch()),
    kind === "headscale" ? localHostsWithVersions() : localHosts()
  ])
  const machines = toMachineViews(nodes, { kind, hosts, users: users ?? [] })

  return { nodes, users, hosts, machines }
}

/** What the policy says about tags and routes. A missing policy says nothing. */
export async function loadPolicyFacts(
  kind: ControlPlaneKind
): Promise<PolicyFacts> {
  const policy = await requirePlane(kind)
    .policy.fetch()
    .catch(() => null)

  return readPolicyFacts(policy?.policy ?? "")
}

/**
 * Makes the same change to every machine the form names with `id`. One refusal
 * does not stop the others: it comes back in `problems`, unless nothing worked.
 *
 * @param outcome - What happened to them, as in "3 machines `deleted`".
 */
export async function changeMachines(
  kind: ControlPlaneKind,
  form: FormData,
  outcome: string,
  change: (node: TailnetNode) => Promise<void>
): Promise<{ message: string; problems: string[] }> {
  const ids = new Set(list(form, "id"))
  const nodes = await requirePlane(kind).nodes.fetch()
  const chosen = nodes.filter(node => ids.has(node.id))
  if (!chosen.length) throw new FormError("Pick at least one machine")

  const changed: string[] = []
  const problems: string[] = []
  for (const node of chosen) {
    try {
      await change(node)
      changed.push(node.name)
    } catch (error) {
      problems.push(`${node.name}: ${explain(error).message}`)
    }
  }

  if (!changed.length) throw new FormError(problems.join("\n"))

  const subject =
    changed.length === 1 ? changed[0] : `${changed.length} machines`

  return { message: `${subject} ${outcome}`, problems }
}
