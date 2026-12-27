---
title: "@tailnet/core"
description: The shared interface every control plane implements.
sidebar:
  order: 1
---

`Tailnet` is the abstract class that `Headscale` and `Tailscale` extend.
Code typed against `Tailnet` accepts either. This package is not installed
directly. Everything in it is re-exported from `@tailnet/headscale` and
`@tailnet/tailscale`.

```typescript
import type { Tailnet } from "@tailnet/headscale"

function offline(control: Tailnet) {
  return control.nodes.fetch().then(nodes => nodes.filter(n => !n.online))
}
```

```typescript
control.name           // "headscale" or "tailscale"
control.nodes          // NodeOps
control.users          // UserOps
control.keys           // KeyOps
control.policy         // PolicyOps
control.health()       // whether the server answers, and if not, why
control.isReachable()  // the same as a boolean
control.version()      // the server's version, null on Tailscale
```

Full signatures: [Tailnet](../../api/tailnet/core/classes/tailnet/),
[NodeOps](../../api/tailnet/core/interfaces/nodeops/),
[UserOps](../../api/tailnet/core/interfaces/userops/),
[KeyOps](../../api/tailnet/core/interfaces/keyops/),
[PolicyOps](../../api/tailnet/core/interfaces/policyops/).

## Health

```typescript
const health = await control.health()

if (health.status !== "ok") console.error(health.status, health.message)
```

`health` never throws. `status` is one of:

| Status | Meaning |
| --- | --- |
| `ok` | The server answers and accepts the credentials. |
| `unauthorized` | The server answers and refuses the credentials. |
| `unreachable` | Nothing answered, or not in time. |
| `error` | Anything else. `message` says what. |

## Nodes

```typescript
await control.nodes.fetch()
await control.nodes.fetch(id)
await control.nodes.rename(id, "build-box")
await control.nodes.setTags(id, ["tag:server"])
await control.nodes.setRoutes(id, ["10.0.0.0/8"])
await control.nodes.setKeyExpiry(id, false)
await control.nodes.expire(id)
await control.nodes.delete(id)
```

Both control planes return the same
[TailnetNode](../../api/tailnet/core/interfaces/tailnetnode/) type. Its
`raw` field holds the server's original object, including fields the shared
type omits.

`owner` is `null` on a tagged node, because tags replace the user. Headscale
cannot take the last tag away again and refuses an empty array. Tailscale
accepts one.

`os` and `clientVersion` are empty on Headscale, whose API does not report them.
The [local daemon](../tailscaled/#who-has-an-address) knows both for machines it
can see.

Routes have two sides. A route carries traffic only when the node advertises
it and an administrator enables it. `advertisedRoutes` is set on the machine
and cannot be changed through any API. `setRoutes` controls `enabledRoutes`.

`setKeyExpiry(id, true)` gives a Headscale node 180 days. Tailscale brings back
the date the key had before, which may already have passed.

## Users

```typescript
await control.users.fetch()
```

Only the list is shared. What can be done to a user differs too much:
[Headscale](../headscale/#users) creates, renames and deletes them, and
[Tailscale](../tailscale/#users) approves, suspends and assigns roles to people
who come from an identity provider.

## Keys

```typescript
const key = await control.keys.create({ userId, reusable: true })
key.secret   // returned only at creation

await control.keys.fetch()
await control.keys.revoke(key.id)
```

`fetch` lists every auth key, whoever it belongs to. `secret` is `null` there,
and `preview` holds something recognisable to list the key by. Revoking a key
blocks new registrations. Machines already registered with it stay on the
tailnet.

Machines join as the key's tags when it has any, and as its user otherwise. On
Headscale, pass a `userId` or `tags`. Tailscale ignores `userId`.

`used` is `null` when the server does not say whether a key was used: always on
Tailscale, and for reusable keys on Headscale.

## Policy

```typescript
const current = await control.policy.fetch()

const check = await control.policy.check(document)
if (!check.valid) console.error(check.message)

await control.policy.set(document, current.version ?? undefined)
```

`check` asks the server whether it would accept a policy without storing it, and
runs the policy's own `tests`. It needs Headscale 0.29.

`set` replaces the whole policy. `version` is Tailscale's `ETag`, sent back as
`If-Match` so a concurrent edit is rejected instead of overwritten. Headscale
has no version token and ignores the argument. Both control planes reject a
malformed document. Neither rejects a valid document with wrong rules.

## Errors

All errors are subclasses of
[TailnetError](../../api/tailnet/core/classes/tailneterror/).

| Class | Raised when |
| --- | --- |
| `ServerUnreachableError` | No connection. Carries `url`. |
| `TimeoutError` | Connected, but no answer in time. Carries `url`. |
| `UnauthorizedError` | 401 or 403. Bad or insufficient credentials. |
| `NotFoundError` | 404. |
| `InvalidRequestError` | 400 or 422. The server rejected the request body. |
| `ConflictError` | 409 or 412. Usually a stale policy version. |
| `UnsupportedError` | The server's version or its setup cannot do this. |
| `ApiError` | Anything else. Carries `status`. |
