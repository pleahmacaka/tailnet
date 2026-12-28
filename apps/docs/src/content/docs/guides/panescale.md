---
title: PaneScale
description: An admin dashboard for Headscale and Tailscale, built on the tailnet packages.
---

PaneScale is the admin dashboard in `apps/panescale`. It manages a Headscale
server, a Tailscale tailnet, or both side by side, and shows the Tailscale daemon
of the computer it runs on.

To try it against a [local test tailnet](../local-tailnet/):

```bash
nix develop
tailnet up
bun run dev
```

It opens on `http://127.0.0.1:4270`. To run it for real, see
[Running PaneScale](../panescale-deployment/).

## Connecting a control plane

Tell PaneScale which server or tailnet it should manage:

```bash
HEADSCALE_URL=https://headscale.example.com   # Headscale 0.28 or newer
TAILSCALE_TAILNET=T1234CNTRL                  # Tailnet ID in the admin console
```

Then open it and [sign in with an API key](../panescale-access/#api-key) of either.

A key on the server is for people who sign in with a password or single sign-on,
and for the [uptime history](#uptime-history):

```bash
HEADSCALE_API_KEY=hskey-api-...          # headscale apikeys create
TAILSCALE_API_KEY=tskey-api-...

# or an OAuth client for Tailscale, which does not expire
TAILSCALE_OAUTH_CLIENT_ID=...
TAILSCALE_OAUTH_CLIENT_SECRET=tskey-client-...
```

Set both variables of the OAuth client or neither. With an API key as well, the
OAuth client is used. It only does what its
[scopes](../../reference/tailscale/#signing-in) allow, and auth keys it creates
always carry tags.

With both control planes open, each has its own pages. The address says which
one you are looking at: `/headscale/machines` or `/tailscale/machines`. So do the
sidebar, the color of the page and the header, which also shows whether the
server answers and accepts the key.

## Getting around

| Press | To |
| --- | --- |
| `Ctrl K` | Search pages, machines and people on every control plane |
| `Ctrl ,` | Open the settings of the one on screen |

On a Mac both work with `⌘`. Neither does anything while a dialog is open.

Machines and users can be shown as a list or as a grid. PaneScale remembers the
choice in the browser.

People go by their name. Press it anywhere to see their login, role and machines,
and what you can do with their account.

## Pages

| Page | On both | Only on Headscale | Only on Tailscale |
| --- | --- | --- | --- |
| **Overview** | Who and what is connected, what waits for you, what happened lately | When the API key in use runs out | People waiting to be let in |
| **Machines** | Search and filter, rename, tag, approve routes and exit nodes, turn key expiry on or off, expire, delete. Tag, expire, delete and approve routes for several at once | Register a waiting login, approve or turn down an SSH check, expire a key on a set date | Approve a machine, see which clients are out of date |
| **Users** | The list with their machines | Create, rename, delete | Approve, suspend, restore, change the role, delete |
| **Keys** | Create and revoke auth keys, with the command to join | Delete a key, manage Headscale's API keys | A description for each key |
| **Access control** | Edit the policy, have the server check it, compare, save | | |
| **DNS** | MagicDNS, nameservers, split DNS, search domains | Base domain, extra records | |
| **Settings** | | Server version and database, key lifetime, who may sign in, relays, log level | Approval of machines and users, key lifetime, client updates, HTTPS certificates and more |

A few things to know:

- **Recent activity** is worked out from the dates the server keeps: when a
  machine joined or went offline, when a key or a user was made, when the policy
  changed. A rename or a deletion leaves no date, so it is not there.
- **Whatever cuts someone off asks first**: deleting, expiring, suspending,
  revoking, and turning off a route or an exit node that is in use.
- **Machines that need attention** say why: routes or the machine itself waiting
  for approval, a key that has expired or is about to, and on Tailscale an
  outdated client.
- **Key expiry** needs Headscale 0.29 to be turned off, and so do checking a
  policy before saving it and answering an SSH check. PaneScale works with 0.28
  and says so where it matters.
- **A Headscale machine cannot change its user.** Headscale 0.28 removed that.
  It also refuses to take the last tag off a machine.
- **Routes and exit nodes start on the machine**, with
  `tailscale set --advertise-routes=192.168.1.0/24` or
  `tailscale set --advertise-exit-node`. After that they wait on its page for
  approval.
- **Tags replace the user** as the owner of a machine, so rules for that user no
  longer apply to it. On Headscale only the machine itself can undo this, with
  `tailscale up --advertise-tags= --force-reauth`.
- **Override local DNS** makes machines use only the nameservers listed. Without
  it they keep their own and use the listed ones when they have none.
- **Headscale's settings** are read from its config file. Variables on the server
  that start with `HEADSCALE_` win over the file, and PaneScale cannot see them.
- **The operating system and client version** of Headscale's machines come from
  the Tailscale daemon next to PaneScale, because Headscale's API does not report
  them. They are missing when that daemon is not on the same tailnet.
- **The command to join** uses `server_url` from Headscale's config when
  PaneScale can read it, and `HEADSCALE_URL` otherwise.

## Uptime history

This one is experimental, so it is off until you turn it on under **Settings**,
**Experimental**. Each control plane has its own switch, and needs
[a key on the server](../panescale-access/#a-key-on-the-server).

PaneScale then asks once a minute which machines are online and keeps when each
one came and went. Open a machine and choose the tab **Uptime** to see it over a
day, a week or a month, with every start and end and how long it lasted.

- A change is noticed within a minute. When a machine went offline is more exact,
  because the server knows when it last saw it.
- While PaneScale or the control plane is down nothing is recorded. That time is
  shown as **No data** and does not count towards the percentage.
- Entries go away 90 days after they ended. Turning the history off keeps what is
  there, and **Delete history** removes it.
- It is one SQLite file in
  [`PANESCALE_DATA_DIR`](../panescale-deployment/#variables).

## Access control

The policy editor highlights HuJSON and keeps your comments. **Check** asks the
server whether it would accept the text and marks the line it complains about.
**Review changes** shows what is different before anything is saved.

If someone else saved the policy in the meantime, PaneScale does not overwrite
it. It shows what they changed and lets you keep editing yours or drop it.

Headscale has to keep its policy in the database for this. With
`policy.mode: file`, the page is read-only.

## Headscale's config file

Headscale has no API for DNS and server settings. They live in its `config.yaml`,
which it reads when it starts. PaneScale can edit that file:

```bash
HEADSCALE_CONFIG_PATH=/etc/headscale/config.yaml
# or docker:<container>, or command:<shell command>
HEADSCALE_RESTART=systemd:headscale
```

With the path alone, PaneScale shows the settings. When the file is writable it
can change them, and with `HEADSCALE_RESTART` it also applies them. What a restart
needs is described in [Running PaneScale](../panescale-deployment/).

A change goes through these steps:

1. PaneScale shows the lines that will change. Comments and everything it has no
   field for stay as they are.
2. If someone changed the same settings in the file since you opened the page,
   nothing is written.
3. The version before is kept next to it as `config.yaml.bak`.
4. `headscale configtest` checks the new file, where PaneScale can run it.
5. Headscale is restarted. If it does not come back within 30 seconds, PaneScale
   puts the old file back and starts it with that.

Extra DNS records can also come from the JSON file in
`dns.extra_records_path`. Headscale watches that one, so changing records there
needs no restart.

Two limits: environment variables on the server that start with `HEADSCALE_` win
over the file, and PaneScale cannot see them. And only YAML can be edited. A
config written as JSON is shown.

PaneScale hides passwords and tokens before it shows anything from the file.

## This machine

This page talks to the `tailscaled` on the computer PaneScale runs on, with
`@tailnet/tailscaled`. It needs no API key, and works without a control plane.

- Connect and disconnect, log in and out, with a control server of your choice
- Accept routes, use the tailnet's DNS, Tailscale SSH, block incoming connections
- Use an exit node, or offer this machine as one
- Advertise subnet routes, and see which ones still need approval
- See every machine it can reach, how it is connected, and ping it

Reading works for everyone. Changing something takes root or the user named as
the daemon's operator:

```bash
sudo tailscale set --operator=panescale
```

Use the name of the user PaneScale runs as. The page shows it when the daemon
refuses.

:::caution
Whoever may change things in PaneScale can also disconnect this computer. If you
reach it only over Tailscale, that includes you.
:::

## Who can use it

See [Access to PaneScale](../panescale-access/) for signing in with a password or
single sign-on, the view-only role and the audit log.
