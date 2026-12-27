/** What can be done to machines from the list, one or many at a time. */
export type MachineTask =
  "authorize" | "routes" | "tag" | "untag" | "expire" | "delete"
