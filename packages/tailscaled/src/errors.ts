export class TailscaledError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

export class DaemonUnreachableError extends TailscaledError {
  readonly socketPath: string

  /** @param reason - Added to the message when the bare fact is not enough. */
  constructor(socketPath: string, reason?: string) {
    super(
      `Cannot reach the tailscaled daemon at ${socketPath}${reason ? `: ${reason}` : ""}`
    )
    this.socketPath = socketPath
  }
}

/** The daemon accepted the request but did not finish it in time. */
export class DaemonTimeoutError extends TailscaledError {
  constructor(milliseconds: number) {
    super(`The tailscaled daemon did not answer within ${milliseconds / 1000}s`)
  }
}

/** The daemon does not let this user do that. */
export class AccessDeniedError extends TailscaledError {}

/** Nothing in the tailnet has the address or node key asked about. */
export class PeerNotFoundError extends TailscaledError {}

export class PreconditionsFailedError extends TailscaledError {}

export class LocalApiError extends TailscaledError {
  readonly status: number

  constructor(status: number, message: string) {
    super(`HTTP ${status}: ${message}`)
    this.status = status
  }
}
