# @tailnet/tailscale

Tailscale control plane client.

```bash
bun add @tailnet/tailscale
```

```typescript
import { Tailscale } from "@tailnet/tailscale"

const control = new Tailscale({ apiKey })

await control.nodes.fetch()
await control.policy.fetch()
await control.dns.nameservers()
```

The credentials' own tailnet is used unless you pass `tailnet: "example.com"`.

An API key expires and acts as the person who made it. For something that keeps
running, make an OAuth client in the admin console under trust credentials. The
access tokens it needs are fetched and renewed for you:

```typescript
const control = new Tailscale({ oauth: { clientId, clientSecret } })
```

It can only do what its scopes allow, which the TSDoc of `TailscaleOAuthClient`
lists, and the auth keys it creates need tags.

Some things only Tailscale has:

```typescript
await control.nodes.setAuthorized(id, true)
await control.users.approve(userId)
await control.dns.updateSplitDns({ "corp.example.com": ["10.0.0.53"] })
await control.settings.update({ devicesApprovalOn: true })
```

`Tailscale` extends `Tailnet`, the contract it shares with
`@tailnet/headscale`, so code typed against `Tailnet` runs on either. Every
method that changes something carries a risk line in its TSDoc, `write` or
`breaking`, shown on hover. No line means it only reads.

## Tests

The tests run against `tests/mock.ts`, a stand-in for the API that remembers what
you change. It also runs by itself, for trying a client or the dashboard without
an account:

```bash
bun packages/tailscale/tests/mock.ts 8089
```

[Guide](https://pleahmacaka.github.io/tailnet/reference/tailscale/) ·
[API](https://pleahmacaka.github.io/tailnet/api/tailnet/tailscale/)
