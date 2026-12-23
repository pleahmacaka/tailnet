declare global {
  namespace App {
    interface Error {
      /** What went wrong, so the error page can suggest the right fix. */
      kind?:
        | "unauthorized"
        | "unreachable"
        | "missing"
        | "invalid"
        | "server"
        | "internal"
    }

    interface Locals {
      user: SessionUser
    }
  }

  interface SessionUser {
    name: string
    /** `viewer` can look at everything and change nothing. */
    role: "admin" | "viewer"
  }
}

export {}
