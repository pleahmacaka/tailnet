---
title: PaneScale and Headplane
description: What PaneScale and Headplane each do, and when Headplane is the better choice.
---

[Headplane](https://headplane.net) is a dashboard for Headscale too. This page
compares the two, going by the source code of Headplane 0.8.3 from December 2026.
Open an issue if something here is wrong or out of date.

| | PaneScale | Headplane 0.8.3 |
| --- | --- | --- |
| Control planes | Headscale, Tailscale, or both at once | Headscale |
| Oldest Headscale | 0.28 | 0.27 |
| Sign-in | API key of Headscale or Tailscale, password, single sign-on | Headscale API key, single sign-on, headers from a trusted proxy |
| Roles | Full access, view only | Seven, from owner to member |
| Changing several machines at once | Tag, expire, delete, approve routes | No |
| Machine keys | Expire now, on a set date, or never | Expire now or never |
| Auth keys | Create, revoke, delete | Create, revoke |
| Headscale's API keys | List, create, revoke, delete | No |
| Editing the policy | Text editor, with small forms to add rules, group members and tag owners | Text editor, and forms for rules, SSH rules, hosts, groups and tag owners |
| Comments in the policy | Kept | Kept by the text editor, dropped by the forms |
| Check the policy without saving | Yes, on Headscale 0.29 | No |
| Someone else changed the policy | Shows their changes, saves nothing | Overwrites them |
| Headscale settings in `config.yaml` | DNS, who may sign in, key lifetime, relays, log level | DNS, who may sign in |
| A setting that stops Headscale | Goes back to the old file | Stays in the file until someone fixes it |
| Ways to restart Headscale | Docker, systemd, a shell command | Docker, Kubernetes, a signal to the process |
| Operating system and client version | From the Tailscale daemon on the same computer | From an agent that joins the tailnet by itself |
| The local Tailscale daemon | Shown and managed | No |
| SSH in the browser | No | Yes |
| Uptime history of machines | Yes, experimental | No |
| Log of who changed what | Yes, as JSON lines | No |
| Container image | You build it | Published |
| NixOS module | Yes | Yes |

## When Headplane fits better

- You want to open an SSH session from the browser.
- You need finer roles than full access and view only.
- You would rather build access rules with forms than write them.
- Headscale runs on Kubernetes and the dashboard should restart it.
- You sign in at a reverse proxy that passes the user in a header.
- You want to pull a published image and get updates that way.
