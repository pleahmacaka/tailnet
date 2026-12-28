---
title: Access to PaneScale
description: Who can open PaneScale, how they sign in and what they can do.
---

People sign in with an API key of the server they manage. That key already is
full access to the server, so there is no account to create first. Passwords and
single sign-on are there for people who should not hold a key.

| Set up                                | Who gets in                                          |
| ------------------------------------- | ---------------------------------------------------- |
| `HEADSCALE_URL`                       | Anyone with an API key of that Headscale             |
| `TAILSCALE_TAILNET`                   | Anyone with an API access token of that tailnet      |
| A password                            | Anyone who knows it                                  |
| Single sign-on                        | The people and groups you list                       |
| None of them                          | People at that computer, through a localhost address |

They can be combined, and the sign-in page offers all that are set up.

There are two roles. **Full access** can do everything. **View only** sees the
same pages and can change nothing, which the server enforces for every request.
An API key always gives full access.

A mistake in these settings stops PaneScale at startup with a message that names
the variable.

## API key

```bash
HEADSCALE_URL=https://headscale.example.com   # headscale apikeys create
TAILSCALE_TAILNET=T1234CNTRL                  # admin console, Settings, Keys
PANESCALE_SESSION_SECRET=...                  # openssl rand -hex 32
```

One field takes the key of either server. It opens the pages of that server and
no others, until you add the key of the other one from the menu. Both open
**This machine**.

PaneScale asks the server whether it accepts the key, and works with that key for
as long as you are signed in. The key stays in the encrypted cookie, not on the
server. Once it expires or is revoked, the next page asks for a new one.

Tailscale differs in three ways:

- `TAILSCALE_TAILNET` is required, and `-` does not count. Anyone can create a
  tailnet and a key for it, so PaneScale has to know which one is yours. Its
  Tailnet ID is in the admin console under Settings, General.
- Only an Owner, Admin, IT admin or Network admin can create the token, and it
  lasts 90 days at most.
- PaneScale cannot tell what a token is allowed to do. One from an OAuth client
  with few scopes gets in as well and then sees errors where it lacks them, but it
  has full access to **This machine**.

`PANESCALE_KEY_SIGN_IN=off` leaves only the other ways to sign in.

### A key on the server

`HEADSCALE_API_KEY`, `TAILSCALE_API_KEY` or an OAuth client in the environment is
what people use who signed in without a key of their own. The uptime history needs
one too, because it goes on while nobody is signed in.

With such a key and neither a password nor single sign-on, people at the computer
itself get in without signing in. Everyone else needs a key.

## Password

```bash
PANESCALE_PASSWORD="a long password"
PANESCALE_VIEWER_PASSWORD="another one"   # optional, view only
PANESCALE_SESSION_SECRET=...              # openssl rand -hex 32
```

Both passwords need at least 8 characters. To keep the plain text off the disk,
set a hash in place of `PANESCALE_PASSWORD`:

```bash
bun -e 'console.log(await Bun.password.hash(prompt("Password:")))'
```

```bash
PANESCALE_PASSWORD_HASH='$argon2id$v=19$m=65536,t=2,p=1$...'
```

The hash is full of `$` signs, which many tools treat as variables. Write `\$`
in a `.env` file that Bun reads, even inside single quotes, and `$$` in a Compose
file.

## Single sign-on

PaneScale needs a provider with OpenID Connect discovery, which Authelia,
Authentik, Keycloak and Google all have. Register a client there with this
callback address:

```
https://panescale.example.com/login/callback
```

```bash
ORIGIN=https://panescale.example.com
OIDC_ISSUER=https://auth.example.com
OIDC_CLIENT_ID=panescale
OIDC_CLIENT_SECRET=...                    # leave out for a public client
OIDC_ADMINS=alice@example.com,group:netops
OIDC_VIEWERS=group:staff
```

`OIDC_ADMINS` and `OIDC_VIEWERS` take emails and `group:name` entries, separated
by commas. Someone on both lists gets full access. Someone on neither can sign in
at the provider, but PaneScale turns them away and says so.

An email counts unless the provider marks it as unverified. If people can change
their own email at your provider without proving it, list groups instead. Groups
come from the `groups` claim. If your provider uses another claim or needs a scope for it, set
`OIDC_GROUPS_CLAIM` and `OIDC_SCOPES`. Claims missing from the ID token are
looked up at the provider's userinfo endpoint.

The provider has to sign ID tokens with a key pair, such as RS256. Tokens signed
with the client secret (HS256) are refused.

## Behind a reverse proxy

Set `ORIGIN` to the address in the browser's address bar, and let the proxy tell
PaneScale who is asking:

```bash
ORIGIN=https://panescale.example.com
ADDRESS_HEADER=X-Forwarded-For
XFF_DEPTH=1                               # how many proxies are in front
```

`ADDRESS_HEADER` matters for passwords and API keys. Without it every visitor
appears to come from the proxy, and one person guessing slows everyone down.
Only set it when PaneScale cannot be reached around the proxy, because a client
can write any address into that header itself.

PaneScale listens on `127.0.0.1` with `bun run start` and on every interface when
you run `build/index.js` directly. `HOST` changes both.

## Variables

| Variable                    | Default                | Meaning                                            |
| --------------------------- | ---------------------- | -------------------------------------------------- |
| `ORIGIN`                    |                        | Address people open. Required for single sign-on   |
| `HEADSCALE_URL`             |                        | The Headscale whose API keys are accepted          |
| `TAILSCALE_TAILNET`         |                        | The tailnet whose API access tokens are accepted   |
| `PANESCALE_KEY_SIGN_IN`     | `on`                   | `off` refuses API keys                             |
| `PANESCALE_PASSWORD`        |                        | Password for full access                           |
| `PANESCALE_PASSWORD_HASH`   |                        | The same as an argon2id hash. Set only one of them |
| `PANESCALE_VIEWER_PASSWORD` |                        | Password for view only                             |
| `PANESCALE_SESSION_SECRET`  | random at every start  | Encrypts cookies. At least 32 characters           |
| `OIDC_ISSUER`               |                        | Issuer address of the provider                     |
| `OIDC_CLIENT_ID`            |                        | Client registered for PaneScale                    |
| `OIDC_CLIENT_SECRET`        |                        | Its secret, if it has one                          |
| `OIDC_ADMINS`               |                        | Emails and `group:name` entries with full access   |
| `OIDC_VIEWERS`              |                        | Emails and `group:name` entries with view only     |
| `OIDC_SCOPES`               | `openid profile email` | Scopes to ask for                                  |
| `OIDC_GROUPS_CLAIM`         | `groups`               | Claim that lists groups                            |

## Sessions

A session lasts 24 hours and lives in an encrypted cookie. The server stores
nothing, which has consequences:

- Without `PANESCALE_SESSION_SECRET`, a restart signs everyone out.
- A session with an API key ends once the server refuses the key. While the server
  is down it goes on, so restarting Headscale signs nobody out. Changing
  `HEADSCALE_URL` or `TAILSCALE_TAILNET` ends all of them.
- Changing a password ends the sessions made with it. Changing the issuer or
  client ends every single sign-on session.
- `OIDC_ADMINS` and `OIDC_VIEWERS` are checked on every request, so removing
  someone and restarting takes effect at once. Group membership and emails are
  as they were at sign-in, for up to 24 hours.
- Signing out removes the cookie from that browser. A copy of the cookie made
  before then works until it expires. To end every session, change
  `PANESCALE_SESSION_SECRET`.

Signing out of PaneScale does not sign you out at the identity provider.

## Audit log

Every change and every sign-in writes one line of JSON to stdout:

```text
{"time":"2026-01-05T09:12:44.031Z","audit":true,"user":"alice@example.com","role":"admin","action":"users?/create","plane":"headscale","outcome":"ok","status":200}
```

`action` is the page and the form that was sent. `outcome` is `ok`, `failed` when
the control server or the input was at fault, or `refused` when the person was
not allowed. `user` is an email, `admin` or `viewer` for a password, or the name of
an API key without its secret part. Values from the form are never written, so the log does not say
which machine or user was changed. Sign-ins also have the client's `address`.

## What this protects against

- **People on the network.** Without sign-in, requests from other computers are
  refused even when PaneScale listens on every interface.
- **Web pages you visit.** A site can point its own name at `127.0.0.1` to reach
  a local PaneScale, so the name in the address has to be a localhost one. Forms
  are only accepted from PaneScale's own pages, and other sites cannot show it
  in a frame.
- **Guessed passwords and keys.** After five wrong attempts from one address, each further
  one waits longer, from 5 seconds up to 15 minutes. One IPv6 /64 counts as one
  address.
- **Injected scripts.** The content security policy only runs scripts that
  PaneScale sent itself.
- **Forged sign-ins.** ID tokens are checked for signature, issuer, audience,
  expiry and nonce, and the code exchange uses PKCE.

## What it does not protect against

- **Other people on the same computer.** Without sign-in, every account and
  program there has full access. Set a password on a shared machine.
- **A proxy that hides itself.** Without sign-in, PaneScale refuses requests that
  show signs of a reverse proxy. One that replaces the `Host` header and adds
  nothing can still look like local use, so set up sign-in before you put a proxy
  in front.
- **Plain http on a network.** Keys, passwords and cookies can be read on the way. Use
  https, or reach PaneScale over the tailnet.
- **The identity provider.** Whoever controls it, or can change the emails and
  groups it reports, decides who gets in.
- **The server itself.** Whoever can read PaneScale's environment has the API key
  in it. With `PANESCALE_SESSION_SECRET` they can also read the key out of a
  stolen cookie.
