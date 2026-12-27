# @tailnet/tailscaled

LocalAPI client for the tailscaled daemon running on this machine.

```bash
bun add @tailnet/tailscaled
```

```typescript
import { Tailscaled } from "@tailnet/tailscaled"

const daemon = new Tailscaled()

const { self, peer } = await daemon.status()
await daemon.prefs.edit({ routeAll: true })

const { node, userProfile } = await daemon.whois("100.64.0.1")
console.log(node.hostinfo.os, node.hostinfo.ipnVersion, userProfile.loginName)
```

`whois` takes an IP, an `ip:port` or a node key. `node.hostinfo` is what that
machine reports about itself, which is the only way to get the OS and client
version of a node on Headscale.

Speaks HTTP over the LocalAPI unix socket through Bun's `fetch({ unix })`, so it
needs Bun. On Windows and macOS it runs `tailscale debug localapi` instead,
unless you name a socket with `socketPath` or `TAILSCALE_LOCALAPI_SOCKET`.

The daemon lets every user of the machine read its status. Changing it, and
listing its profiles, takes root or the user named in
`tailscale set --operator`. Anyone else gets an `AccessDeniedError`. The types
follow tailscaled 1.106.

Every method that changes something carries a risk line in its TSDoc, `write` or
`breaking`, shown on hover. No line means it only reads.

## Tests

`bun run test` reads from the daemon on `TAILSCALE_LOCALAPI_SOCKET`, or the
default one, and changes nothing there. Tests that change a daemon start their
own `tailscaled`. Whatever is not installed or running is skipped.

[Guide](https://pleahmacaka.github.io/tailnet/reference/tailscaled/) ·
[API](https://pleahmacaka.github.io/tailnet/api/tailnet/tailscaled/)
