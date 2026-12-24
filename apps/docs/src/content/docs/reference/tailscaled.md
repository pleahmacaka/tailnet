---
title: "@tailnet/tailscaled"
description: LocalAPI client for the tailscaled daemon on this machine.
sidebar:
  order: 4
---

This package talks to the `tailscaled` daemon on the same machine over its
LocalAPI unix socket. It is independent of the control-plane packages and
shares no types with them. Full signatures:
[Tailscaled](../../api/tailnet/tailscaled/classes/tailscaled/).

```typescript
import { Tailscaled } from "@tailnet/tailscaled"

const daemon = new Tailscaled()
```

| Option | Default | What it does |
| --- | --- | --- |
| `socketPath` | `$TAILSCALE_LOCALAPI_SOCKET`, else `/var/run/tailscale/tailscaled.sock` | Socket path |
| `timeout` | `30000` | Milliseconds before a request aborts |
| `useCli` | `true` on Windows and macOS, unless a socket is named | Run `tailscale debug localapi` instead of opening the socket |

## Transports

On Linux the client sends HTTP over the socket with Bun's `fetch({ unix })`,
so the package requires Bun. On Windows and macOS it does not count on finding
such a socket, so the same requests go through `tailscale debug localapi`, and
the CLI must be on `PATH`. If you name a socket, with `socketPath` or `TAILSCALE_LOCALAPI_SOCKET`, it is used on every platform.

## Reading

```typescript
await daemon.status()          // with peers
await daemon.status(false)     // without peers, faster
await daemon.derpMap()         // null before the first login
await daemon.ping("100.64.0.1")
await daemon.isRunning()       // true also when the daemon refuses this user
```

A ping sends one packet once. The first to a peer can get lost while a path is
set up, and the call then waits for the whole `timeout`. Give a client that pings
a short one, and ask again.

Response keys are converted to camelCase. Acronyms are treated as words:
`TailscaleIPs` becomes `tailscaleIps` and `PeerAPIURL` becomes `peerApiUrl`.
Keys that are data, such as node keys and domains, stay as they are.

### Who has an address

```typescript
const { node, userProfile, capMap } = await daemon.whois("100.64.0.1")

console.log(node.name, node.hostinfo.os, node.hostinfo.ipnVersion)
```

`whois` takes an address, an `ip:port` or a node key. `hostinfo` is what the
machine says about its own system, and `capMap` what it may do to yours. When
nothing in the tailnet has the address, it throws `PeerNotFoundError`.

## Managers

```typescript
await daemon.prefs.fetch()
await daemon.prefs.edit({ routeAll: true })
await daemon.prefs.check(prefs)

await daemon.profiles.fetch()
await daemon.profiles.current()
await daemon.profiles.switch(id)
await daemon.profiles.delete(id)

await daemon.dns.query("example.com")
await daemon.dns.osConfig()

await daemon.metrics.daemon()
await daemon.metrics.user()
await daemon.metrics.goroutines()
```

`prefs.fetch()` returns the `ipn.Prefs` fields in camelCase: `routeAll`,
`runSsh`, `wantRunning`, `exitNodeId`, `shieldsUp`. The `metrics` methods
return Prometheus text, not JSON.

Everything that writes takes root, or the user named in
`tailscale set --operator`. Reading `profiles.fetch()` does too, and throws
`AccessDeniedError` for anyone else. `profiles.current()` returns `null` instead.

### Editing prefs

`PATCH /prefs` expects an `ipn.MaskedPrefs`, where each field is paired with
a `Set` flag:

```json
{ "RouteAll": true, "RouteAllSet": true }
```

Without the flag, the daemon accepts the request and ignores the value.
`prefs.edit()` sets the flags for the keys present in the patch.

## Session

```typescript
await daemon.login()
await daemon.start({
  authKey,
  updatePrefs: { controlUrl: "https://headscale.example.com", wantRunning: true }
})
await daemon.reloadConfig()
```

`login` returns before the login completes. Poll `status()` and open the
`authUrl` it reports.

`start` changes the prefs in `updatePrefs` and keeps the others. With an auth key
it logs in without anyone opening a URL, unless the machine is logged in already.
It only connects while `wantRunning` is on, which it is not on a machine that
never logged in.

`reloadConfig` returns `{ reloaded, err }`. `reloaded` is `false` without an
`err` when the daemon was started without a config file.

## Logout and shutdown

```typescript
await daemon.logout()
await daemon.resetAuth()
await daemon.shutdown()
```

All three are breaking. On a machine reachable only over Tailscale, `logout`
cuts off remote access. `resetAuth` also deletes every saved profile and resets
the prefs, so the next login starts from scratch. `shutdown` is refused unless
the machine's system policy sets `AllowTailscaledRestart`, and this library
cannot start the daemon again afterwards.

## Errors

All errors are subclasses of
[TailscaledError](../../api/tailnet/tailscaled/classes/tailscalederror/).

| Class | Raised when |
| --- | --- |
| `DaemonUnreachableError` | The socket refused the connection or does not exist. Carries `socketPath`. |
| `DaemonTimeoutError` | The daemon took the request but did not answer in time. |
| `AccessDeniedError` | HTTP 403. This user may not do that. |
| `PeerNotFoundError` | Only from `whois`: nothing in the tailnet has the address. |
| `PreconditionsFailedError` | HTTP 412. |
| `LocalApiError` | Any other non-2xx. Carries `status`. |

Both transports throw the same classes. When the CLI itself fails, that is a
`DaemonUnreachableError`.

## Acronyms in field names

The LocalAPI uses Go field names. Naive camel-casing breaks on plural
acronyms, so the client handles these cases explicitly. Each is covered by a
unit test:

| Wire | This client |
| --- | --- |
| `TailscaleIPs` | `tailscaleIps` |
| `AllowedIPs` | `allowedIps` |
| `MagicDNSSuffix` | `magicDnsSuffix` |
| `ExitNodeAllowLANAccess` | `exitNodeAllowLanAccess` |
| `IPv4` | `ipv4` |
| `PeerAPIURL` | `peerApiUrl` |
