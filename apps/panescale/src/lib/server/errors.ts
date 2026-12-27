import {
  ApiError,
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  ServerUnreachableError,
  TailnetError,
  TimeoutError,
  UnauthorizedError
} from "@tailnet/core"
import { DaemonUnreachableError, TailscaledError } from "@tailnet/tailscaled"

export interface ExplainedError {
  status: number
  message: string
  kind: App.Error["kind"]
}

/** An input problem the person in front of the form can fix. */
export class FormError extends Error {}

/**
 * Waits for something a page can do without, such as what the key it uses may
 * not read. Only a control plane's own refusals and failures become `null`.
 */
export async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request
  } catch (error) {
    if (error instanceof TailnetError) return null

    throw error
  }
}

/**
 * Turns a thrown error into something worth showing. Anything unrecognised is
 * a bug, so its message stays in the server log.
 */
export function explain(error: unknown): ExplainedError {
  if (error instanceof FormError) {
    return { status: 400, message: error.message, kind: "invalid" }
  }

  if (error instanceof UnauthorizedError) {
    return { status: 502, message: error.message, kind: "unauthorized" }
  }

  if (
    error instanceof ServerUnreachableError ||
    error instanceof TimeoutError ||
    error instanceof DaemonUnreachableError
  ) {
    return { status: 503, message: error.message, kind: "unreachable" }
  }

  if (error instanceof NotFoundError) {
    return { status: 404, message: error.message, kind: "missing" }
  }

  if (error instanceof InvalidRequestError) {
    return { status: 400, message: error.message, kind: "invalid" }
  }

  if (error instanceof ConflictError) {
    return { status: 409, message: error.message, kind: "invalid" }
  }

  if (
    error instanceof ApiError ||
    error instanceof TailnetError ||
    error instanceof TailscaledError
  ) {
    return { status: 502, message: error.message, kind: "server" }
  }

  return { status: 500, message: "Something went wrong", kind: "internal" }
}
