---
title: Advanced usage
description: Writing against Tailnet, narrowing to one control plane, error handling, and daemon options.
sidebar:
  order: 1
---

## Narrowing to one control plane

Write against `Tailnet` for shared operations. When a code path needs a
method that exists on only one control plane, narrow with `instanceof`:

```typescript
import { Headscale, type Tailnet } from "@tailnet/headscale"
import { Tailscale } from "@tailnet/tailscale"

async function nameservers(control: Tailnet) {
  if (control instanceof Tailscale) return control.dns.nameservers()

  return null
}

function requireHeadscale(control: Tailnet): Headscale {
  if (!(control instanceof Headscale)) throw new Error("Headscale only")

  return control
}
```

`control.name` is `"headscale"` or `"tailscale"`.

## Choosing the control plane from the environment

```typescript
function fromEnv(): Tailnet {
  const { env } = process

  if (env.HEADSCALE_API_KEY) {
    return new Headscale({
      url: env.HEADSCALE_URL ?? "http://127.0.0.1:8080",
      apiKey: env.HEADSCALE_API_KEY
    })
  }

  if (env.TAILSCALE_OAUTH_CLIENT_ID && env.TAILSCALE_OAUTH_CLIENT_SECRET) {
    return new Tailscale({
      tailnet: env.TAILSCALE_TAILNET,
      oauth: {
        clientId: env.TAILSCALE_OAUTH_CLIENT_ID,
        clientSecret: env.TAILSCALE_OAUTH_CLIENT_SECRET
      }
    })
  }

  return new Tailscale({
    tailnet: env.TAILSCALE_TAILNET,
    apiKey: env.TAILSCALE_API_KEY ?? ""
  })
}
```

An empty key throws right away, so a missing variable shows up at startup.

## Error classes

Every error thrown by a control plane client extends `TailnetError`, so one
`instanceof` check separates API errors from other exceptions:

```typescript
import { ConflictError, NotFoundError, TailnetError } from "@tailnet/headscale"

try {
  await control.nodes.delete(id)
} catch (error) {
  if (error instanceof NotFoundError) return
  if (error instanceof TailnetError) console.error(error.message)
  else throw error
}
```

`ServerUnreachableError` and `TimeoutError` have a `url` field and `ApiError` has
`status`. `UnsupportedError` means the server is too old or not set up for what
was asked, so trying again does not help. The daemon client has a separate
hierarchy under `TailscaledError`.

To show whether a control plane is there at all, use `health()`. It never throws:

```typescript
const health = await control.health()
if (health.status === "unauthorized") console.error("The API key is refused")
```

## Policy versioning

Tailscale returns an `ETag` with the policy and rejects a write whose
`If-Match` header is stale. Pass `version` from the fetched document back to
`set`, after asking the server whether it would take the new text:

```typescript
const current = await control.policy.fetch()
const next = current.policy.replace("tag:old", "tag:new")

const check = await control.policy.check(next)
if (!check.valid) throw new Error(check.message)

try {
  await control.policy.set(next, current.version ?? undefined)
} catch (error) {
  if (error instanceof ConflictError) {
    // the policy changed since fetch; fetch again and retry
  }
}
```

Headscale has no version token and ignores the argument, so there the last write
wins. Fetch the policy again right before writing to notice someone else's change.
`check` needs Headscale 0.29.

## Raw server objects

Every node, user and key has the server's original object on `raw`. Cast it
to the package's type to read fields the shared type does not include:

```typescript
import type { HeadscaleNode } from "@tailnet/headscale"

const node = await control.nodes.fetch(id)
const registered = (node.raw as HeadscaleNode).registerMethod
```

## Timeouts, proxies, mocks

Both constructors take `timeout` in milliseconds, default 15 seconds.
`Tailscale` also takes `baseUrl` for a proxy or a stub server:

```typescript
new Tailscale({ apiKey, baseUrl: "http://127.0.0.1:9999/api/v2" })
```

`packages/tailscale/tests/mock.ts` is such a server. See
[Mock server](../../reference/tailscale/#mock-server).

## Daemon client

### Logging in

`login()` returns immediately. The URL to open is reported by `status()` a moment
later:

```typescript
await daemon.start({
  updatePrefs: { controlUrl: "https://headscale.example.com", wantRunning: true }
})
await daemon.login()

let authUrl: string | undefined
for (let attempt = 0; attempt < 50 && !authUrl; attempt++) {
  await Bun.sleep(200)
  authUrl = (await daemon.status(false)).authUrl
}
console.log(authUrl)
```

Name the control server even if the machine was on it before: logging out sets a
daemon back to Tailscale's own. With an auth key there is no interactive step:

```typescript
await daemon.start({
  authKey,
  updatePrefs: { controlUrl: "https://headscale.example.com", wantRunning: true }
})
```

### Editing one preference

Pass only the fields to change. The `Set` mask the daemon requires is
generated from the keys in the patch:

```typescript
await daemon.prefs.edit({ exitNodeId: peer.id, exitNodeAllowLanAccess: true })
```

### Forcing the CLI transport

`useCli: true` runs `tailscale debug localapi` on every platform, for a daemon
whose socket this process cannot open:

```typescript
const daemon = new Tailscaled({ useCli: true })
```

### Checking that the daemon is running

`isRunning()` returns `false` instead of throwing when the connection fails, and
`true` when a daemon is there but refuses this user:

```typescript
if (!(await daemon.isRunning())) return "stopped"
```
