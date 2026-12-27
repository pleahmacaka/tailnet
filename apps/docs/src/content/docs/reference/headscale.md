---
title: "@tailnet/headscale"
description: Headscale control plane client and its Headscale-only methods.
sidebar:
  order: 2
---

```typescript
import { Headscale } from "@tailnet/headscale"

const control = new Headscale({ url: "http://127.0.0.1:8080", apiKey })
```

`url` is the server root. The client adds the `/api/v1` prefix. All methods
of the [shared interface](../tailnet/) are available. This page covers the
methods specific to Headscale. Full signatures:
[Headscale](../../api/tailnet/headscale/classes/headscale/).

## Supported versions

Headscale 0.28 or newer. The first request also asks for the version, and an
older server is refused with `UnsupportedError`. Version 0.29 is recommended,
because 0.28 cannot do these, which throw the same error:

- turn key expiry off with `nodes.setKeyExpiry(id, false)`
- check a policy with `policy.check`
- answer a login with `auth.approve` and `auth.reject`

Headscale 0.28 also removed things that earlier versions of this package had:

- A node cannot be moved to another user, so `nodes.moveToUser` is gone.
- Auth keys are listed all at once and revoked by id. `keys.fetch` takes no
  user, and `keys.revoke` takes the id.
- A node has one list of `tags` in place of separate forced and valid ones.

## Nodes

```typescript
await control.nodes.byUser("dev")
await control.nodes.expireAt(id, new Date("2027-01-01"))
await control.nodes.backfillAddresses()
```

`expireAt` sets the date a node's key expires. `backfillAddresses` gives nodes
the addresses they lack after a prefix was added to the config, and takes away
those from a prefix that was removed.

Approving `0.0.0.0/0` or `::/0` with `setRoutes` approves both, which makes the
node an exit node.

## Waiting logins

A machine that joins without an auth key prints a URL. The id at its end
identifies the login:

```typescript
await control.auth.register(authId, "alice")  // a machine, by user name
await control.auth.approve(authId)            // an SSH session a policy holds for a check
await control.auth.reject(authId)             // turns either away
```

Use `register` for a machine. `approve` would end its login without adding it.
Headscale has no endpoint that lists what is waiting, so the id has to come from
the machine.

## Users

```typescript
await control.users.create({ name: "ci" })
await control.users.rename(id, "ci-runner")
await control.users.byId(id)
await control.users.byName("ci")
await control.users.delete(id)
```

`byId` and `byName` return `null` when there is no such user. `delete` fails
while the user still owns nodes, so delete those first. It takes the user's auth
keys with it. Renaming a user breaks policy rules that reference the old name, so
update the policy at the same time.

## API keys

Keys for the Headscale API itself. Tailscale manages its own in the admin
console.

```typescript
await control.apiKeys.fetch()          // prefixes only, no secrets
await control.apiKeys.create(seconds)  // returned once, default 90 days
await control.apiKeys.expire(prefix)
await control.apiKeys.delete(prefix)
```

Expiring the key the client is using makes every following request fail.

## Pre-auth keys

```typescript
await control.keys.create({ userId, reusable: true })
await control.keys.create({ tags: ["tag:edge"] })
await control.keys.delete(id)
```

A key belongs to a user, or to tags without one. Without `expirySeconds` it
expires after 24 hours. `revoke` leaves an expired key in the list, and `delete`
removes it from there as well.

## Policy

```typescript
const { policy, mode } = await control.policy.fetch()
```

`mode` is where the server keeps the policy. Only `database` can be written. With
Headscale's default, `file`, the policy can be read and checked, and `set` throws
`UnsupportedError`. Set the mode in the config:

```yaml
policy:
  mode: database
```

On a server that has no policy, `policy` is an empty string. Every node can then
reach every other.

## Server

```typescript
await control.version()          // "v0.29.9"
await control.databaseHealthy()  // whether the server reaches its database
```

## Known pitfalls

**`nodes.byUser` takes a user name, not an id.** Passing an id fails with
`user not found`. `auth.register` takes a name as well.

**Many bad requests arrive as `ApiError`.** Headscale answers 500 where another
server would say 400 or 409, for example for a name that is taken. The error's
`message` is Headscale's own.

## Raw types

`raw` on every node, user and key holds the server's original object:
[HeadscaleNode](../../api/tailnet/headscale/interfaces/headscalenode/),
[HeadscaleUser](../../api/tailnet/headscale/interfaces/headscaleuser/),
[HeadscalePreAuthKey](../../api/tailnet/headscale/interfaces/headscalepreauthkey/).
These types were captured from a running server, not derived from the
protobuf definitions, so the field names match what the JSON gateway emits.
