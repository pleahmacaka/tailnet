---
title: Running PaneScale
description: Build PaneScale and run it in a container, on NixOS or as a systemd service, and every variable it reads.
---

PaneScale is one server process that needs [Bun](https://bun.sh). There is no
database to set up. It only writes a file of its own for the
[uptime history](../panescale/#uptime-history), which is off until you switch it
on. Everything it is told comes from environment variables, and a change to them
needs a restart.

Decide first [how people sign in](../panescale-access/). Without a password or
single sign-on, PaneScale only answers the computer it runs on.

## Container

There is no published image, so build one from the root of this repository:

```bash
docker build -f apps/panescale/Dockerfile -t panescale .
```

```bash
docker run -d --name panescale -p 127.0.0.1:4270:4270 \
  -e ORIGIN=http://localhost:4270 \
  -e PANESCALE_PASSWORD="a long password" \
  -e HEADSCALE_URL=https://headscale.example.com \
  -e HEADSCALE_API_KEY=hskey-api-... \
  panescale
```

A container always needs a way to sign in, because requests from the host do not
come from inside it. The image runs as uid 1000. To keep the uptime history when
the container is replaced, add `-v panescale-data:/data`.

`apps/panescale/compose.example.yaml` runs Headscale and PaneScale side by side,
with the config file shared so that PaneScale can edit it. Its first lines say
what to prepare.

## NixOS

The flake has a module, which runs PaneScale in a locked-down systemd service:

```nix
{
  inputs.tailnet.url = "github:<owner>/tailnet";

  outputs = { nixpkgs, tailnet, ... }: {
    nixosConfigurations.server = nixpkgs.lib.nixosSystem {
      modules = [
        tailnet.nixosModules.panescale
        ./panescale.nix
      ];
    };
  };
}
```

```nix
# panescale.nix
{ config, ... }:
{
  services.panescale = {
    enable = true;
    origin = "https://panescale.example.com";
    passwordFile = "/run/secrets/panescale-password";
    sessionSecretFile = "/run/secrets/panescale-session";

    headscale = {
      url = "http://127.0.0.1:8080";
      apiKeyFile = "/run/secrets/headscale-api-key";
      configPath = config.services.headscale.configFile;
    };

    environment.ADDRESS_HEADER = "X-Forwarded-For";
  };
}
```

systemd reads the files behind the `...File` options, so they can belong to root.
Keep them out of the Nix store. There are options for the other sign-in settings,
the Tailscale API key or OAuth client and the daemon socket. The rest goes into
`environment`, and secrets without an option into `environmentFile`.

NixOS generates Headscale's config file, so PaneScale shows those settings and
cannot change them. The uptime history goes to `/var/lib/panescale`. If you run Headscale with a file of your own, set `configPath`
to it, make it writable for the user `panescale`, and set `headscale.restart` to
`systemd:headscale.service`. The module then allows PaneScale to restart that one
unit.

## systemd

Build it once, then copy the result to where the service will find it. The
`build` directory is all PaneScale needs.

```bash
bun install --frozen-lockfile
bun run --filter panescale build

sudo useradd --system --no-create-home panescale
sudo cp -r apps/panescale/build /opt/panescale
```

```ini
# /etc/systemd/system/panescale.service
[Unit]
Description=PaneScale
Wants=network-online.target
After=network-online.target headscale.service

[Service]
ExecStart=/usr/local/bin/bun /opt/panescale/index.js
EnvironmentFile=/etc/panescale.env
User=panescale
Restart=on-failure
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
StateDirectory=panescale
# only needed to edit Headscale's settings
ReadWritePaths=-/etc/headscale

[Install]
WantedBy=multi-user.target
```

```bash
# /etc/panescale.env, readable by root only
HOST=127.0.0.1
PORT=4270
ORIGIN=https://panescale.example.com
ADDRESS_HEADER=X-Forwarded-For
PANESCALE_PASSWORD="a long password"
PANESCALE_SESSION_SECRET=...
PANESCALE_DATA_DIR=/var/lib/panescale
HEADSCALE_URL=http://127.0.0.1:8080
HEADSCALE_API_KEY=hskey-api-...
```

Keep `HOST`. A build started without `bun run start` listens on every interface
otherwise.

### Restarting Headscale

[Changing Headscale's settings](../panescale/#headscales-config-file) takes a file
PaneScale may write to, and a restart. For a Headscale that runs as a service on
the same machine:

```bash
sudo setfacl -m u:panescale:rwx /etc/headscale
sudo setfacl -m u:panescale:rw /etc/headscale/config.yaml
```

```bash
# /etc/panescale.env
HEADSCALE_CONFIG_PATH=/etc/headscale/config.yaml
HEADSCALE_RESTART=systemd:headscale
```

`systemctl restart` needs permission, which this polkit rule gives for that one
service:

```js
// /etc/polkit-1/rules.d/50-panescale.rules
polkit.addRule(function (action, subject) {
  if (
    action.id === "org.freedesktop.systemd1.manage-units" &&
    action.lookup("unit") === "headscale.service" &&
    action.lookup("verb") === "restart" &&
    subject.user === "panescale"
  ) {
    return polkit.Result.YES
  }
})
```

## Behind a reverse proxy

PaneScale speaks plain http, so put something with a certificate in front of it.
Two variables have to match:

- `ORIGIN` is the address in the browser's address bar. Forms from any other
  address are refused.
- `ADDRESS_HEADER=X-Forwarded-For` tells PaneScale who is asking, so that wrong
  passwords only slow down whoever enters them.
  [More about it](../panescale-access/#behind-a-reverse-proxy).

With Caddy:

```text
panescale.example.com {
  reverse_proxy 127.0.0.1:4270
}
```

With nginx:

```nginx
server {
  listen 443 ssl;
  server_name panescale.example.com;
  ssl_certificate /etc/ssl/panescale.crt;
  ssl_certificate_key /etc/ssl/panescale.key;

  location / {
    proxy_pass http://127.0.0.1:4270;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

PaneScale has to be at the root of its address. It cannot run under a path such
as `example.com/panescale`.

## Variables

The ones for passwords and single sign-on are in
[Access to PaneScale](../panescale-access/#variables).

| Variable | Default | Meaning |
| --- | --- | --- |
| `HEADSCALE_API_KEY` | | From `headscale apikeys create`. Turns Headscale on |
| `HEADSCALE_URL` | `http://127.0.0.1:8080` | Address of the Headscale server |
| `HEADSCALE_CONFIG_PATH` | | Headscale's `config.yaml`, for its DNS and server settings |
| `HEADSCALE_RESTART` | | How to restart Headscale after a change: `docker:<container>`, `systemd:<unit>` or `command:<shell command>` |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Used by `HEADSCALE_RESTART=docker:...` |
| `TAILSCALE_API_KEY` | | An API access token. Turns Tailscale on |
| `TAILSCALE_OAUTH_CLIENT_ID` | | An OAuth client, used instead of the API key. Turns Tailscale on |
| `TAILSCALE_OAUTH_CLIENT_SECRET` | | Its secret. Set both or neither |
| `TAILSCALE_TAILNET` | `-` | The tailnet to manage. `-` is the one the credentials belong to |
| `TAILSCALE_API_URL` | Tailscale's own | Another API address, for a proxy or a mock |
| `TAILSCALE_LOCALAPI_SOCKET` | `/var/run/tailscale/tailscaled.sock` | Socket of the daemon behind **This machine** |
| `PANESCALE_DATA_DIR` | `~/.local/state/panescale` | Where the uptime history goes. `/data` in the image |
| `HOST` | see below | Address to listen on |
| `PORT` | `3000` | Port to listen on |
| `ADDRESS_HEADER` | | Header a reverse proxy puts the client's address in |
| `XFF_DEPTH` | `1` | How many proxies add to `X-Forwarded-For` |

`HOST` is `127.0.0.1` with `bun run start` and in the NixOS module. Running
`build/index.js` directly, or the container image, listens on every interface.
The image and the NixOS module use port 4270.

`HEADSCALE_RESTART=docker:...` needs the Docker socket, and **whoever has that
socket is root on the host**. That includes anyone who takes over PaneScale. The
compose example leaves it off. Without it you restart Headscale yourself, and
PaneScale says when that is due.

A `command:` also has to start a Headscale that is not running. When a new
setting stops Headscale from starting, PaneScale puts the old file back and runs
the same command again. A command that only signals a running process would leave
the server down.

## Checking on it

`GET /login` answers 200 when PaneScale runs and has a way to sign in, which is
what the image's own health check asks for. Without sign-in it only does so on
the computer PaneScale runs on. It says nothing about whether Headscale or
Tailscale can be reached. Every page shows that at the top.

Changes and sign-ins are logged to stdout as JSON. See the
[audit log](../panescale-access/#audit-log).
