---
title: Risk levels
description: The TSDoc convention that marks which methods write or break something.
sidebar:
  order: 3
---

Every method that changes state has one line in its `@remarks`, in a fixed
format:

```typescript
/**
 * Expires the node's key.
 *
 * @remarks
 * Risk: **breaking**. The machine drops off the tailnet and cannot rejoin
 * until someone logs in on it again.
 */
expire(id: string): Promise<void>
```

There are three levels:

| Level | Meaning | Examples |
| --- | --- | --- |
| *no risk line* | Read only. | `nodes.fetch`, `status` |
| **write** | Changes state. Another call can undo it. | `setTags`, `prefs.edit`, `setNameservers` |
| **breaking** | Takes something offline or deletes it. | `nodes.expire`, `nodes.delete`, `logout`, `policy.set` |

A method with no risk line is a read. The line appears on hover in the
editor, in the generated [API reference](../../api/), and in the source.

## Namespaces

An earlier version grouped writes under `client.write.*` and breaking calls
under `client.danger.*`. That made risky calls visible in a diff but added a
segment to every call site. The current version keeps method names flat and
carries the same information in TSDoc:

```typescript
await control.nodes.fetch()
await control.nodes.setTags(id, ["tag:server"])
await control.nodes.delete(id)
```

## Searching for breaking calls

The wording is fixed, so it can be searched:

```bash
rg 'Risk: \*\*breaking\*\*' node_modules/@tailnet/headscale/src
```

## Test tiers

| Tier | Runs when |
| --- | --- |
| `tests/unit` | Always. No server needed. |
| `tests/live` | What it needs is there: a control plane or daemon that answers, or the binaries to start one. |
| `tests/breaking` | `bun run test:breaking`, and the matching flag is set. |

`bun run test` runs the unit and live tests of every package.

- `@tailnet/core` has unit tests only.
- `@tailnet/tailscale` has unit tests only, most of them against its
  [mock server](../../reference/tailscale/#mock-server).
- `@tailnet/headscale` tests machines and policies on servers of its own, if
  `headscale` and `tailscaled` are on `PATH`. Users, auth keys and API keys are
  tested on the server in `HEADSCALE_URL`, when it answers and accepts
  `HEADSCALE_API_KEY`. These tests **create and delete** their own there, for users
  named `probe-` and a number.
- `@tailnet/tailscaled` makes its changes on a daemon of its own, if `tailscaled`
  is on `PATH`. It only reads from yours, unless `TAILSCALE_TEST_WRITE=1` is set.
- `@tailnet/tailcat` runs the real CLI with a relay of its own, if `tailcat` is on
  `PATH`.

The breaking tier acts on your own server and daemon. It gives nodes the addresses
they lack, writes the server's policy back to itself, and logs the daemon out:

```bash
export HEADSCALE_TEST_BREAKING=1                        # @tailnet/headscale
export TAILSCALE_TEST_WRITE=1 TAILSCALE_TEST_BREAKING=1 # @tailnet/tailscaled
bun run test:breaking
```

Point both at a [local test tailnet](../../guides/local-tailnet/) before you
enable it.
