import {
  ApiError,
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  ServerUnreachableError,
  TimeoutError,
  UnauthorizedError
} from "./errors"

const DEFAULT_TIMEOUT = 15_000

/** @internal */
export interface HttpOptions {
  baseUrl: string
  apiKey: string
  timeout?: number
  /** Pulls a human message out of whatever error body the server returns. */
  readErrorMessage?: (body: unknown, raw: string) => string
}

/** @internal */
export interface RequestOptions {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  accept?: string
  /** Return the raw text instead of parsing it, for HuJSON policy documents. */
  asText?: boolean
}

/** @internal */
export interface HttpResponse<T> {
  data: T
  headers: Headers
}

const CONNECTION_ERRORS = new Set([
  "ConnectionRefused",
  "ConnectionClosed",
  "FailedToOpenSocket",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_CONNECT_TIMEOUT"
])

/**
 * Says nothing for a plain connection failure, whose message only repeats that,
 * and passes everything else on, such as a certificate that is not trusted.
 */
function describeFailure(error: unknown): string | undefined {
  // Bun puts the code on the error itself, Node on its `cause`
  const { code, cause, message } = (error ?? {}) as {
    code?: string
    cause?: { code?: string; message?: string }
    message?: string
  }

  if (
    CONNECTION_ERRORS.has(code ?? "") ||
    CONNECTION_ERRORS.has(cause?.code ?? "")
  ) {
    return
  }

  return cause?.message ?? message
}

function parseOrNull(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/** @internal */
export function trimTrailingSlash(value: string): string {
  let end = value.length
  while (end > 0 && value[end - 1] === "/") end -= 1

  return value.slice(0, end)
}

function toError(status: number, message: string): Error {
  if (status === 401 || status === 403) return new UnauthorizedError(message)
  if (status === 404) return new NotFoundError(message)
  if (status === 400 || status === 422) return new InvalidRequestError(message)
  if (status === 409 || status === 412) return new ConflictError(message)

  return new ApiError(status, message)
}

/**
 * Bearer-authenticated JSON over HTTP, shared by both control planes.
 *
 * @internal
 */
export class Http {
  readonly baseUrl: string

  private readonly apiKey: string

  private readonly timeout: number

  private readonly readErrorMessage: (body: unknown, raw: string) => string

  constructor(options: HttpOptions) {
    if (!options.baseUrl) throw new Error("A control plane needs a base url")
    if (!options.apiKey) throw new Error("A control plane needs an api key")

    this.baseUrl = trimTrailingSlash(options.baseUrl)
    this.apiKey = options.apiKey
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT
    this.readErrorMessage =
      options.readErrorMessage ?? ((_body, raw) => raw.trim())
  }

  async request<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<HttpResponse<T>> {
    const signal = AbortSignal.timeout(this.timeout)

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      ...options.headers
    }
    if (options.accept) headers.Accept = options.accept
    if (options.body !== undefined && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json"
    }

    const body =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body)

    let response: Response
    let raw: string
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        body,
        signal
      })
      raw = await response.text()
    } catch (error) {
      if (signal.aborted) throw new TimeoutError(this.baseUrl, this.timeout)

      throw new ServerUnreachableError(this.baseUrl, describeFailure(error))
    }

    if (!response.ok) {
      // a reverse proxy's error page is markup, not a message
      const text = raw.trimStart().startsWith("<") ? "" : raw

      throw toError(
        response.status,
        this.readErrorMessage(parseOrNull(text), text) ||
          `HTTP ${response.status} from ${this.baseUrl}`
      )
    }

    if (options.asText) return { data: raw as T, headers: response.headers }

    try {
      return { data: JSON.parse(raw || "{}") as T, headers: response.headers }
    } catch {
      throw new ApiError(
        response.status,
        `${this.baseUrl} answered with something other than JSON. Is the address right?`
      )
    }
  }

  async json<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return (await this.request<T>(path, options)).data
  }
}
