# tailnet

TypeScript clients for Tailscale, Headscale, the daemon on this machine, and
tailcat.

[Documentation](https://pleahmacaka.github.io/tailnet/start/getting-started/) ·
[API reference](https://pleahmacaka.github.io/tailnet/api/)

| Package | Version | What it is |
| --- | --- | --- |
| [`@tailnet/headscale`](https://www.npmjs.com/package/@tailnet/headscale) | [![npm](https://img.shields.io/npm/v/%40tailnet%2Fheadscale)](https://www.npmjs.com/package/@tailnet/headscale) | Headscale control plane client |
| [`@tailnet/tailscale`](https://www.npmjs.com/package/@tailnet/tailscale) | [![npm](https://img.shields.io/npm/v/%40tailnet%2Ftailscale)](https://www.npmjs.com/package/@tailnet/tailscale) | Tailscale control plane client |
| [`@tailnet/tailscaled`](https://www.npmjs.com/package/@tailnet/tailscaled) | [![npm](https://img.shields.io/npm/v/%40tailnet%2Ftailscaled)](https://www.npmjs.com/package/@tailnet/tailscaled) | LocalAPI client for the tailscaled daemon on this machine |
| [`@tailnet/tailcat`](https://www.npmjs.com/package/@tailnet/tailcat) | [![npm](https://img.shields.io/npm/v/%40tailnet%2Ftailcat)](https://www.npmjs.com/package/@tailnet/tailcat) | Client for the tailcat CLI, tunnels with no control plane |
| [`@tailnet/core`](https://www.npmjs.com/package/@tailnet/core) | [![npm](https://img.shields.io/npm/v/%40tailnet%2Fcore)](https://www.npmjs.com/package/@tailnet/core) | The shared contract behind the first two |

```typescript
import { Headscale } from "@tailnet/headscale"

const control = new Headscale({ url, apiKey })

await control.nodes.fetch()
await control.nodes.setTags(id, ["tag:server"])
```

```typescript
import { Tailscale } from "@tailnet/tailscale"

const control = new Tailscale({ apiKey })
```

```typescript
import { Tailscaled } from "@tailnet/tailscaled"

const daemon = new Tailscaled()

await daemon.status()
```

`Headscale` and `Tailscale` extend one `Tailnet` class, so code written
against it runs on either. Every method that changes something carries a
risk line in its TSDoc, `write` or `breaking`, shown on hover. No line means
it only reads.

## PaneScale

`apps/panescale` is an admin dashboard built on the same packages. It manages a
Headscale server (0.28 or newer), a Tailscale tailnet, or both side by side, and
the Tailscale daemon of the machine it runs on.

- Machines, users, auth keys, routes, tags and key expiry
- The access control policy, checked and compared before it is saved
- DNS and server settings, on Headscale through its config file
- Sign-in with an API key of either server, a password or OpenID Connect, with a
  view-only role and an audit log

```bash
docker build -f apps/panescale/Dockerfile -t panescale .
docker run -p 127.0.0.1:4270:4270 -e ORIGIN=http://localhost:4270 \
  -e HEADSCALE_URL=https://headscale.example.com panescale
```

Then sign in with a key from `headscale apikeys create`.

There is also a NixOS module in this flake. The documentation covers both under
Guides: `apps/docs/src/content/docs/guides/panescale-deployment.md`.

## Develop

```bash
nix develop
tailnet up            # a local Headscale and tailscaled
bun run dev           # PaneScale on http://127.0.0.1:4270
bun run test          # unit and live tests
bun run e2e           # PaneScale in a browser
bun run docs          # the documentation
```

## License

[MIT](./LICENSE)
