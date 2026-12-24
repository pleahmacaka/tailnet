import { error } from "@sveltejs/kit"
import type { ControlHealth, ControlPlaneKind, Tailnet } from "@tailnet/core"
import { Headscale } from "@tailnet/headscale"
import { Tailscale } from "@tailnet/tailscale"
import { PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import { isRecorded } from "#lib/server/uptime/history.ts"
import {
  HEADSCALE_API_KEY,
  HEADSCALE_URL,
  TAILSCALE_API_KEY,
  TAILSCALE_API_URL,
  TAILSCALE_OAUTH_CLIENT_ID,
  TAILSCALE_OAUTH_CLIENT_SECRET,
  TAILSCALE_TAILNET
} from "$app/env/private"

interface Plane {
  client: Tailnet
  target: string
}

const HEALTH_TTL = 5000

const planes = new Map<ControlPlaneKind, Plane>()

if (HEADSCALE_API_KEY) {
  planes.set("headscale", {
    client: new Headscale({ url: HEADSCALE_URL, apiKey: HEADSCALE_API_KEY }),
    target: HEADSCALE_URL
  })
}

if (!TAILSCALE_OAUTH_CLIENT_ID !== !TAILSCALE_OAUTH_CLIENT_SECRET) {
  throw new Error(
    "Set both TAILSCALE_OAUTH_CLIENT_ID and TAILSCALE_OAUTH_CLIENT_SECRET, or neither"
  )
}

const tailscaleAuth =
  TAILSCALE_OAUTH_CLIENT_ID && TAILSCALE_OAUTH_CLIENT_SECRET
    ? {
        oauth: {
          clientId: TAILSCALE_OAUTH_CLIENT_ID,
          clientSecret: TAILSCALE_OAUTH_CLIENT_SECRET
        }
      }
    : TAILSCALE_API_KEY
      ? { apiKey: TAILSCALE_API_KEY }
      : null

if (tailscaleAuth) {
  planes.set("tailscale", {
    client: new Tailscale({
      ...tailscaleAuth,
      tailnet: TAILSCALE_TAILNET,
      baseUrl: TAILSCALE_API_URL
    }),
    target: TAILSCALE_TAILNET === "-" ? "Default tailnet" : TAILSCALE_TAILNET
  })
}

const healthCache = new Map<
  ControlPlaneKind,
  { at: number; health: Promise<ControlHealth> }
>()

/** Every page asks for this, so a short cache keeps navigation off the API. */
function health(kind: ControlPlaneKind, client: Tailnet) {
  const cached = healthCache.get(kind)
  if (cached && Date.now() - cached.at < HEALTH_TTL) return cached.health

  const fresh = client.health()
  healthCache.set(kind, { at: Date.now(), health: fresh })

  return fresh
}

export const planeKinds = (): ControlPlaneKind[] => [...planes.keys()]

/** The configured control planes, with whether each one answers right now. */
export function planeViews(): Promise<PlaneView[]> {
  return Promise.all(
    [...planes].map(async ([kind, plane]) => ({
      kind,
      label: PLANE_LABELS[kind],
      target: plane.target,
      health: await health(kind, plane.client),
      hasUptime: isRecorded(kind)
    }))
  )
}

/** The client behind the `[plane]` part of the URL. */
export function requirePlane(kind: ControlPlaneKind): Tailnet {
  const plane = planes.get(kind)
  if (!plane) error(404, `${PLANE_LABELS[kind]} is not configured`)

  return plane.client
}

/** Narrows to Headscale, for the things only it can do. */
export function requireHeadscale(kind: ControlPlaneKind): Headscale {
  const client = requirePlane(kind)
  if (!(client instanceof Headscale)) error(404, "Only Headscale can do this")

  return client
}

/** Narrows to Tailscale, for the things only it can do. */
export function requireTailscale(kind: ControlPlaneKind): Tailscale {
  const client = requirePlane(kind)
  if (!(client instanceof Tailscale)) error(404, "Only Tailscale can do this")

  return client
}
