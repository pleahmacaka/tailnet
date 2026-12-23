/** What can be done to a user, across both control planes. */
export type UserTask =
  "rename" | "role" | "approve" | "suspend" | "restore" | "delete"
