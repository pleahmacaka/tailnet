import { error } from "@sveltejs/kit"
import type { ControlHealth, ControlPlaneKind, Tailnet } from "@tailnet/core"
import { Headscale } from "@tailnet/headscale"
import { Tailscale } from "@tailnet/tailscale"
import { PLANE_KINDS, PLANE_LABELS, type PlaneView } from "#lib/planes.ts"
import {
  HEADSCALE_API_KEY,
  HEADSCALE_URL,
  TAILSCALE_API_KEY,
  TAILSCALE_API_URL,
  TAILSCALE_OAUTH_CLIENT_ID,
  TAILSCALE_OAUTH_CLIENT_SECRET,
  TAILSCALE_TAILNET
} from "$app/env/private"
import { getRequestEvent } from "$app/server"
import { DEFAULT_HEADSCALE_URL } from "./auth/config.ts"
import type { HeldKeys } from "./auth/keys.ts"

export interface Plane {
  client: Tailnet
  /** The server's address, or the tailnet's name. */
  target: string
  /** What the client signs in with, unless that is an OAuth client. */
  apiKey?: string
  checked?: { at: number; health: Promise<ControlHealth> }
}

export type Planes = ReadonlyMap<ControlPlaneKind, Plane>

const HEALTH_TTL = 5000
const MAX_HELD = 100

export const headscaleUrl = HEADSCALE_URL ?? DEFAULT_HEADSCALE_URL

const tailscaleTarget =
  TAILSCALE_TAILNET === "-" ? "Default tailnet" : TAILSCALE_TAILNET

/** A client that uses the given API key. */
export function connect(kind: ControlPlaneKind, apiKey: string): Plane {
  return kind === "headscale"
    ? {
        client: new Headscale({ url: headscaleUrl, apiKey }),
        target: headscaleUrl,
        apiKey
      }
    : {
        client: new Tailscale({
          apiKey,
          tailnet: TAILSCALE_TAILNET,
          baseUrl: TAILSCALE_API_URL
        }),
        target: tailscaleTarget,
        apiKey
      }
}

/**
 * What the keys in the environment open. Everyone who signed in without a key
 * of their own uses these, and so does the uptime history.
 */
export const serverPlanes: Planes = readServerPlanes()

function readServerPlanes(): Planes {
  const planes = new Map<ControlPlaneKind, Plane>()

  if (HEADSCALE_API_KEY) {
    planes.set("headscale", connect("headscale", HEADSCALE_API_KEY))
  }

  if (!TAILSCALE_OAUTH_CLIENT_ID !== !TAILSCALE_OAUTH_CLIENT_SECRET) {
    throw new Error(
      "Set both TAILSCALE_OAUTH_CLIENT_ID and TAILSCALE_OAUTH_CLIENT_SECRET, or neither"
    )
  }

  if (TAILSCALE_OAUTH_CLIENT_ID && TAILSCALE_OAUTH_CLIENT_SECRET) {
    planes.set("tailscale", {
      client: new Tailscale({
        oauth: {
          clientId: TAILSCALE_OAUTH_CLIENT_ID,
          clientSecret: TAILSCALE_OAUTH_CLIENT_SECRET
        },
        tailnet: TAILSCALE_TAILNET,
        baseUrl: TAILSCALE_API_URL
      }),
      target: tailscaleTarget
    })
  } else if (TAILSCALE_API_KEY) {
    planes.set("tailscale", connect("tailscale", TAILSCALE_API_KEY))
  }

  return planes
}

/** Kept between requests, so that what is known about their health is too. */
const held = new Map<string, Plane>()

function planeOf(kind: ControlPlaneKind, apiKey: string): Plane {
  const plane = held.get(apiKey) ?? connect(kind, apiKey)

  // reinserting keeps the map ordered from longest unused to last used
  held.delete(apiKey)
  held.set(apiKey, plane)
  const [oldest] = held.keys()
  if (held.size > MAX_HELD && oldest) held.delete(oldest)

  return plane
}

/**
 * What the keys of a session open right now. One that has expired or was
 * revoked opens nothing. A server that is down gets the benefit of the doubt,
 * or a restart of Headscale would sign everybody out.
 */
export async function openPlanes(
  keys: HeldKeys
): Promise<{ planes: Planes; refused: ControlPlaneKind[] }> {
  const all = PLANE_KINDS.flatMap(kind => {
    const apiKey = keys[kind]

    return apiKey ? [{ kind, plane: planeOf(kind, apiKey) }] : []
  })
  const answers = await Promise.all(all.map(({ plane }) => healthOf(plane)))
  const isRefused = (index: number) => answers[index]?.status === "unauthorized"

  return {
    planes: new Map(
      all
        .filter((_, index) => !isRefused(index))
        .map(({ kind, plane }) => [kind, plane])
    ),
    refused: all.filter((_, index) => isRefused(index)).map(({ kind }) => kind)
  }
}

/** Every page asks for this, so a short cache keeps navigation off the API. */
function healthOf(plane: Plane): Promise<ControlHealth> {
  const { checked } = plane
  if (checked && Date.now() - checked.at < HEALTH_TTL) return checked.health

  const health = plane.client.health()
  plane.checked = { at: Date.now(), health }

  return health
}

/** The servers that whoever sent this request may use. */
const currentPlanes = (): Planes => getRequestEvent().locals.planes

export const planeKinds = (): ControlPlaneKind[] => [...currentPlanes().keys()]

/** Those servers, with whether each one answers right now. */
export function planeViews(): Promise<PlaneView[]> {
  return Promise.all(
    [...currentPlanes()].map(async ([kind, plane]) => ({
      kind,
      label: PLANE_LABELS[kind],
      target: plane.target,
      health: await healthOf(plane)
    }))
  )
}

/** The API key in use for a server, if it is one. An OAuth client has none. */
export function apiKeyOf(kind: ControlPlaneKind): string | undefined {
  return currentPlanes().get(kind)?.apiKey
}

/** The client behind the `[plane]` part of the URL. */
export function requirePlane(kind: ControlPlaneKind): Tailnet {
  const plane = currentPlanes().get(kind)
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
