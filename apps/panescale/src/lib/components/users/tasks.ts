import type { ControlPlaneKind } from "@tailnet/core"
import type { UserView } from "#lib/tailnet/users.ts"

/** What can be done to a user, across both control planes. */
export type UserTask =
  "rename" | "role" | "approve" | "suspend" | "restore" | "delete"

export const TASK_LABELS: Record<UserTask, string> = {
  approve: "Approve",
  role: "Change role",
  restore: "Restore",
  suspend: "Suspend",
  rename: "Rename",
  delete: "Delete"
}

/** Takes something away from someone, so it looks like it. */
export const isBreaking = (task: UserTask) =>
  task === "delete" || task === "suspend"

export function userTasks(user: UserView, kind: ControlPlaneKind): UserTask[] {
  if (kind === "headscale") {
    // the identity provider owns the name of anyone who came from one
    return user.provider ? ["delete"] : ["rename", "delete"]
  }

  if (user.role === "owner" || user.shared) return []
  if (user.status === "needs-approval") return ["approve", "delete"]

  return ["role", user.status === "suspended" ? "restore" : "suspend", "delete"]
}
