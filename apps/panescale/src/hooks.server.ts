import { error, type RequestEvent, redirect } from "@sveltejs/kit"
import type { Handle, HandleServerError, ServerInit } from "@sveltejs/kit/hooks"
import { stringify } from "devalue"
import {
  access,
  isLocalOnly,
  isSecretTemporary,
  sessions
} from "#lib/server/auth/access.ts"
import { audit } from "#lib/server/auth/audit.ts"
import { getSession } from "#lib/server/auth/cookies.ts"
import {
  isSameOrigin,
  loginPath,
  refuseRemote
} from "#lib/server/auth/requests.ts"
import { explain } from "#lib/server/errors.ts"
import { startRecorder } from "#lib/server/uptime/recorder.ts"

const LOCAL_USER: SessionUser = {
  id: "local",
  name: "local",
  role: "admin",
  via: "local"
}

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"]

export const init: ServerInit = () => {
  if (isLocalOnly) {
    console.log(
      "No sign-in is set up, so only this computer is served. Set PANESCALE_PASSWORD or OIDC_ISSUER to let others in."
    )
  } else if (isSecretTemporary) {
    console.log(
      "PANESCALE_SESSION_SECRET is not set, so everyone has to sign in again after a restart."
    )
  }

  startRecorder()
}

export const handle: Handle = async ({ event, resolve }) => {
  const { request, locals } = event
  const isChange = !SAFE_METHODS.includes(request.method)

  if (isChange && !isSameOrigin(request.headers, event.url, access.origin)) {
    error(
      403,
      "This change did not come from a PaneScale page. Behind a reverse proxy, set ORIGIN to the address people open."
    )
  }

  locals.refusal = isLocalOnly ? refuse(event) : null
  locals.user = await identify(event)

  // a remote call names its own route, so that proves nothing
  const isSignIn =
    !event.isRemoteRequest && event.route.id?.startsWith("/(auth)/")

  if (isSignIn) {
    const response = await resolve(event)

    return protect(response, locals.refusal ? 403 : response.status)
  }

  if (!locals.user) return askToSignIn(event)
  if (!isChange) return protect(await resolve(event))

  return protect(await change(event, locals.user, resolve))
}

/** Runs a request that changes something, if the user may, and records it. */
async function change(
  event: RequestEvent,
  user: SessionUser,
  resolve: (event: RequestEvent) => Promise<Response>
): Promise<Response> {
  const entry = {
    user: user.id,
    role: user.role,
    action: actionId(event),
    plane: event.params.plane
  }

  if (user.role !== "admin") {
    audit({ ...entry, outcome: "refused" })

    return refuseViewer(event)
  }

  const response = await resolve(event)
  audit({
    ...entry,
    outcome: response.status < 400 ? "ok" : "failed",
    status: response.status
  })

  return response
}

/** Who is asking, or null when they have to sign in first. */
async function identify(event: RequestEvent): Promise<SessionUser | null> {
  if (isLocalOnly) return event.locals.refusal ? null : LOCAL_USER

  const token = getSession(event)

  return token ? sessions.read(token) : null
}

function refuse({ platform, request, getClientAddress }: RequestEvent) {
  return refuseRemote({
    // the dev server has no platform, and nothing that rewrites addresses
    peer: platform ? platform.req.socket.remoteAddress : getClientAddress(),
    headers: request.headers,
    origin: access.origin
  })
}

/**
 * Pages, their data and their forms all follow a redirect to the sign-in page.
 * Anything else gets a status it can act on.
 */
function askToSignIn({ request, url, isDataRequest, locals }: RequestEvent) {
  const isPage =
    isDataRequest ||
    isEnhancedForm(request) ||
    request.headers.get("accept")?.includes("text/html")
  if (isPage) redirect(303, loginPath(url))

  return protect(
    locals.refusal
      ? Response.json(
          { message: "Only served to this computer until sign-in is set up" },
          { status: 403 }
        )
      : Response.json({ message: "Sign in first" }, { status: 401 })
  )
}

/** Answers the way a failed form action would, so the page shows a toast. */
function refuseViewer({ request }: RequestEvent): Response {
  const reason = "You can look but not change anything"
  if (!isEnhancedForm(request)) error(403, reason)

  return Response.json(
    { type: "failure", status: 403, data: stringify({ reason }) },
    { status: 403 }
  )
}

function isEnhancedForm(request: Request): boolean {
  return request.headers.get("x-sveltekit-action") === "true"
}

/** Such as `machines?/expire`, without the values in the rest of the query. */
function actionId({ route, request, url }: RequestEvent): string {
  const page =
    route.id?.replace(/^\/\(app\)(\/\[plane=plane\])?\//, "") ?? "unknown"
  const action = [...url.searchParams.keys()].find(key => key.startsWith("/"))

  return action ? `${page}?${action}` : `${request.method} ${page}`
}

function protect(response: Response, status = response.status): Response {
  const headers = new Headers(response.headers)
  headers.set("cache-control", "no-store")
  headers.set("x-content-type-options", "nosniff")
  // stricter than this and browsers stop saying where a form came from
  headers.set("referrer-policy", "same-origin")

  return new Response(response.body, { status, headers })
}

export const handleError: HandleServerError = ({ kind, error }) => {
  // the other kinds already carry a status and a message meant to be read
  if (kind !== "unknown") return

  const explained = explain(error)
  if (explained.kind === "internal") console.error(error)

  return explained
}
