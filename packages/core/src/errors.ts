export class TailnetError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

export class ServerUnreachableError extends TailnetError {
  readonly url: string

  /** @param reason - Added to the message when the bare fact is not enough. */
  constructor(url: string, reason?: string) {
    super(
      `Cannot reach the control server at ${url}${reason ? `: ${reason}` : ""}`
    )
    this.url = url
  }
}

/** The server accepted the connection but did not answer in time. */
export class TimeoutError extends TailnetError {
  readonly url: string

  constructor(url: string, milliseconds: number) {
    super(`${url} did not answer within ${milliseconds / 1000}s`)
    this.url = url
  }
}

export class UnauthorizedError extends TailnetError {}

export class NotFoundError extends TailnetError {}

export class InvalidRequestError extends TailnetError {}

export class ConflictError extends TailnetError {}

/** The server is a version that cannot do this. */
export class UnsupportedError extends TailnetError {}

/** Any other failure the server reported. */
export class ApiError extends TailnetError {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
