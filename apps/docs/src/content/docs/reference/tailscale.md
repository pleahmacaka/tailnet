---
title: "@tailnet/tailscale"
description: Tailscale control plane client and its Tailscale-only methods.
sidebar:
  order: 3
---

```typescript
import { Tailscale } from "@tailnet/tailscale"

const control = new Tailscale({ apiKey: process.env.TAILSCALE_API_KEY! })
```

Requests go to the tailnet that owns the credentials unless
`tailnet: "example.com"` is passed. `baseUrl` replaces
`https://api.tailscale.com/api/v2` for a proxy or a mock server. All methods of
the [shared interface](../tailnet/) are available. Full signatures:
[Tailscale](../../api/tailnet/tailscale/classes/tailscale/).

:::caution
This package is written against Tailscale's published OpenAPI schema and tested
with a mock server that follows it. It is not tested against Tailscale itself,
since that would require a production tailnet.
:::

## Signing in

An API access token can do what its owner can, and expires. An OAuth client
belongs to the tailnet, does not expire, and only does what its scopes allow:

```typescript
const control = new Tailscale({
  oauth: { clientId, clientSecret }
})
```

The client trades it for access tokens and renews them before they run out.
Anything outside the scopes is an `UnauthorizedError`.

| Scope | Needed for |
| --- | --- |
| `devices:core` | Nodes. `health()` needs at least `devices:core:read` |
| `devices:routes` | Approving routes |
| `users`, `auth_keys`, `policy_file`, `dns` | The parts they name |
| `feature_settings`, `logs:network`, `networking_settings`, `policy_file` | `settings`, where a field outside your scopes is missing or `null` |

An auth key made by an OAuth client needs tags, either the client's own or ones
those own.

## DNS

Tailnet-wide DNS settings. Headscale has no API for these. It reads them from
its config file.

```typescript
await control.dns.nameservers()
await control.dns.setNameservers(["1.1.1.1"])
await control.dns.preferences()
await control.dns.setPreferences({ magicDNS: true })
await control.dns.searchPaths()
await control.dns.setSearchPaths(["example.com"])
await control.dns.splitDns()
await control.dns.updateSplitDns({ "corp.example.com": ["10.0.0.53"] })
await control.dns.setSplitDns({})   // replaces the whole map
```

`configuration()` reads all of it in one call, including whether devices use the
tailnet's nameservers instead of their own. `setConfiguration()` replaces all of
it, so pass a changed copy:

```typescript
const dns = await control.dns.configuration()
dns.preferences.overrideLocalDNS = true
await control.dns.setConfiguration(dns)
```

Each write applies to every device on the tailnet. Setting an empty list of
nameservers also turns MagicDNS off.

## Settings

```typescript
await control.settings.fetch()
await control.settings.update({ devicesApprovalOn: true })
```

Approval of devices and users, key lifetime, client updates, HTTPS certificates
and the rest of what applies to the whole tailnet. `update` leaves everything
alone that is not in the patch.

## Device authorization

Applies only to tailnets with device approval enabled.

```typescript
await control.nodes.setAuthorized(id, true)
await control.nodes.routes(id)
```

## Users

The shared `users.fetch()` returns the common type. `users.detailed()`
returns Tailscale's full user record:

```typescript
for (const user of await control.users.detailed()) {
  console.log(user.loginName, user.role, user.status, user.deviceCount)
}
```

People come from an identity provider, so none can be created or renamed here.
The rest can be changed:

```typescript
await control.users.approve(id)
await control.users.suspend(id)
await control.users.restore(id)
await control.users.setRole(id, "network-admin")
await control.users.delete(id)
```

An access token cannot change the user it belongs to.

## Keys

`keys.create()` always creates a pre-authorized auth key, so machines that
join with it skip device approval. `userId` is ignored: the key belongs to
the owner of the API token, or to the tailnet with an OAuth client.
`description` is stored. Without `expirySeconds` a key lasts 90 days.

`keys.fetch()` lists everyone's auth keys. The endpoint returns API tokens and
OAuth clients too, which are left out, because they cannot add a machine and
revoking one here could lock you out.

## Differences from Headscale

| | Tailscale | Headscale |
| --- | --- | --- |
| Node owner | login name, no separate id | a user record with an id |
| Remove a node's last tag | possible | refused |
| Key expiry | on or off | on, off or a set date |
| Auth keys | belong to the token's owner | belong to a user or to tags |
| Policy concurrency | `ETag` and `If-Match` | none |
| DNS and settings | an API | a config file |
| Users | approve, suspend, change the role, delete | create, rename, delete |
| API keys | admin console | `apiKeys` |

## Mock server

The mock the tests use keeps state, checks what it is sent and answers like
Tailscale, as far as the schema says. It also runs on its own, for trying
something that would be risky on a real tailnet:

```bash
bun packages/tailscale/tests/mock.ts 8089
```

## Raw types

`raw` holds the device, user or key as the API returned it:
[TailscaleDevice](../../api/tailnet/tailscale/interfaces/tailscaledevice/),
[TailscaleUser](../../api/tailnet/tailscale/interfaces/tailscaleuser/),
[TailscaleKey](../../api/tailnet/tailscale/interfaces/tailscalekey/).
