# @tailnet/headscale

Headscale control plane client.

```bash
bun add @tailnet/headscale
```

```typescript
import { Headscale } from "@tailnet/headscale"

const control = new Headscale({ url: "http://127.0.0.1:8080", apiKey })

await control.nodes.fetch()
await control.nodes.setTags(id, ["tag:server"])
await control.users.create({ name: "ci" })
await control.apiKeys.fetch()
```

Needs Headscale 0.28 or newer. An older server is refused with
`UnsupportedError`, which says what it runs. On 0.28 the same error comes from
the three things its API cannot do yet: turning key expiry off, checking a
policy, and approving or rejecting a login.

A machine that ran `tailscale up` without a key waits for you. The id is at the
end of the URL it printed:

```typescript
await control.auth.register("hskey-authreq-...", "alice")
```

`Headscale` extends `Tailnet`, the contract it shares with
`@tailnet/tailscale`, so code typed against `Tailnet` runs on either. Every
method that changes something carries a risk line in its TSDoc, `write` or
`breaking`, shown on hover. No line means it only reads.

## Tests

`bun run test` runs the unit tests, then the live ones against `HEADSCALE_URL`
and `HEADSCALE_API_KEY`. Tests that change nodes or the policy start a server and
a machine of their own instead, so they need `headscale`, `tailscale` and
`tailscaled` on your `PATH`. Whatever is missing is skipped.

[Guide](https://pleahmacaka.github.io/tailnet/reference/headscale/) ·
[API](https://pleahmacaka.github.io/tailnet/api/tailnet/headscale/)
