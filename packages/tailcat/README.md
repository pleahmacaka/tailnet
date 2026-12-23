# @tailnet/tailcat

Client for the [tailcat](https://github.com/tailscale/tailcat) CLI: WireGuard
tunnels between two machines with no control plane.

```bash
bun add @tailnet/tailcat
```

```typescript
import { Tailcat } from "@tailnet/tailcat"

const tailcat = new Tailcat()

const server = await tailcat.serve([8080])
console.log(server.address)              // hand this to the other side

const tunnel = tailcat.connect(server.address, 8080)
const writer = tunnel.writable.getWriter()
await writer.write(new TextEncoder().encode("GET / HTTP/1.0\r\n\r\n"))
console.log(await new Response(tunnel.readable).text())

tunnel.close()
server.stop()
```

Anyone who has the address can connect, so treat it as a secret or name the
clients with `allow`:

```typescript
const client = await tailcat.genkey("laptop", { client: true })
const server = await tailcat.serve([8080], { allow: [client] })
```

Only a client that uses that key gets in, here `new Tailcat({ key: "laptop" })`.

A command that takes too long throws `TailcatTimeoutError`, and one that fails
throws `TailcatExitError` with everything the CLI printed in `stderr`. A tunnel
that fails ends without data, and `tunnel.log` says why.

Needs the `tailcat` binary on `PATH` and the Bun runtime. Tailcat promises no
CLI stability, so pin the version you tested against. This one was tested with
0.8.0.

[Guide](https://pleahmacaka.github.io/tailnet/reference/tailcat/) ·
[API](https://pleahmacaka.github.io/tailnet/api/tailnet/tailcat/)
