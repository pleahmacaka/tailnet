---
title: "@tailnet/tailcat"
description: Client for the tailcat CLI, which opens tunnels between two machines with no control plane.
sidebar:
  order: 5
---

[Tailcat](https://github.com/tailscale/tailcat) is a Tailscale tool that
opens a WireGuard tunnel between two machines through a DERP relay. One side
serves and receives a connection address, the other side connects with it.
It needs no account, no control plane and no root. This package runs the
`tailcat` binary, which must be on `PATH` or given in `binary`, and needs Bun.
Full signatures: [Tailcat](../../api/tailnet/tailcat/classes/tailcat/).

```typescript
import { Tailcat } from "@tailnet/tailcat"

const tailcat = new Tailcat()
```

| Option | Default | What it does |
| --- | --- | --- |
| `binary` | `tailcat` | Path to the CLI |
| `key` | the CLI's own default | `new` for ephemeral, a saved key name, or a path |
| `derpMapUrl` | Tailscale's public tailcat relays | Which DERP map to pick a region from |
| `timeout` | `30000` | Milliseconds before a one-shot command is killed |

## Serve and connect

```typescript
const server = await tailcat.serve([8080])
console.log(server.address)   // tc..., give this to the client

const tunnel = tailcat.connect(address, 8080)
const writer = tunnel.writable.getWriter()
await writer.write(new TextEncoder().encode("GET / HTTP/1.0\r\n\r\n"))
console.log(await new Response(tunnel.readable).text())

tunnel.close()
server.stop()
```

`serve` resolves after the new server answers a ping. The CLI prints the
address before the server has joined the relay, and a client that connects
immediately loses its first packets. The wait is bounded by `timeout`.

`log` on the server and on the tunnel resolves with everything the CLI logged,
once the process ends. When a tunnel could not connect, it says why.

### Services

| Service | What it opens |
| --- | --- |
| `8080`, `"8000-8010"` | A port on this machine, or a range of them |
| `"8080:80"`, `"5555:10.0.0.7:5555"` | A port that leads elsewhere |
| `"8022:/run/app.sock"`, `"/run/app.sock"` | A Unix socket, for one port or for every other one |
| `"all"` | Every port on this machine |
| `"files"` | A directory over SFTP, named in the `files` option |
| `"ssh"` | A shell, for the keys in `sshAuthorizedKeys` |
| `"no-auth-ssh"` | A shell, for **anyone with the address** |
| `"exit-node"` | Everything this machine can reach, for **anyone with the address** |
| `"perf"` | Throughput and latency tests from `tailcat perf` |

The directory in `files` takes a suffix: `:ro` to read, which is the default, `:rw` to write too,
`:wo` to only drop files off, or `:wo+` to drop off whole directories.

### Who may connect

```typescript
await tailcat.serve(["ssh"], {
  allow: [clientPublicKey],
  sshAuthorizedKeys: ["alice@github"]
})
```

`allow` limits a server to the listed public keys. An empty list, or `"none"`,
lets nobody in. Leave it out to let in everyone who has the address. With
`allow`, `serve` cannot ping the new server, because the server would not answer
it either, so it resolves as soon as the address is known.

`sshAuthorizedKeys` takes `authorized_keys` files, public keys and GitHub users.
`fullAddress` embeds the relay info in the address so clients skip the DERP map
fetch.

## Inspecting an address

```typescript
await tailcat.parse(address)      // public key and relay info, no network
await tailcat.resolve(address)    // the self-contained form of a short token
await tailcat.ping(address)       // one pong per line, relayed or direct
await tailcat.ping(address, { untilDirect: true, timeout: 30_000 })
```

Each pong reports `via: "derp"` with the relay code or `via: "direct"` with
the endpoint, and `latencyMs`. With `untilDirect`, the call rejects if no
direct path is established before the timeout.

## Saved keys

With an ephemeral key, each server run gets a new address that expires when
the process exits. A saved key keeps the same address across runs. Anyone
who has the address can reach any future server started with that key.

```typescript
await tailcat.genkey("default", { fixedRegion: true })   // server key, prints the address
await tailcat.genkey("client-default", { client: true }) // client identity, prints the public key
```

The CLI loads keys named `default` and `client-default` automatically, so
after creating them `new Tailcat()` uses them without configuration.

## Errors

| Class | Raised when |
| --- | --- |
| `TailcatMissingError` | The binary is not on `PATH`. Carries `binary`. |
| `TailcatExitError` | The CLI exited non-zero. Carries `exitCode` and `stderr`. |
| `TailcatTimeoutError` | The CLI was still busy when its time ran out, and was stopped. |
| `TailcatError` | Invalid arguments rejected before the CLI is spawned. |

## Stability

Tailcat does not promise stable CLI flags or output, and this package
depends on both. It was tested with 0.8.0. Pin the version you tested against. The
public
relays are rate limited. For higher throughput, run your own DERP server and
pass its hostname as `region` when generating a key.
