# Boots a machine with Headscale and PaneScale from the module and checks that
# the dashboard starts under its hardening and reaches the server.
{ testers, panescaleModule }:
testers.runNixOSTest {
  name = "panescale";

  nodes.machine =
    { config, pkgs, ... }:
    let
      # the config NixOS generates cannot be changed, so Headscale runs with a copy
      liveConfig = "/srv/headscale/config.yaml";
    in
    {
      imports = [ panescaleModule ];

      environment.systemPackages = [ pkgs.jq ];

      services.headscale = {
        enable = true;
        settings = {
          server_url = "http://127.0.0.1:8080";
          dns.base_domain = "test.internal";
          dns.override_local_dns = false;
          policy.mode = "database";
          derp.urls = [ ];
          derp.server = {
            enabled = true;
            stun_listen_addr = "127.0.0.1:3478";
          };
        };
      };

      services.panescale = {
        enable = true;
        host = "0.0.0.0";
        origin = "http://machine:4270";
        passwordFile = "/run/keys/password";
        viewerPasswordFile = "/run/keys/viewer";
        sessionSecretFile = "/run/keys/session";
        headscale = {
          url = "http://127.0.0.1:8080";
          apiKeyFile = "/run/keys/headscale";
          configPath = liveConfig;
          restart = "systemd:headscale.service";
        };
      };

      systemd.tmpfiles.rules = [
        "d ${dirOf liveConfig} 0755 panescale panescale -"
        "C ${liveConfig} 0644 panescale panescale - ${config.services.headscale.configFile}"
      ];
      systemd.services.headscale.script = pkgs.lib.mkForce ''
        exec ${pkgs.lib.getExe config.services.headscale.package} serve --config ${liveConfig}
      '';

      # the key only exists once the test has asked Headscale for one
      systemd.services.panescale.wantedBy = pkgs.lib.mkForce [ ];
    };

  testScript = ''
    import json
    import shlex

    machine.wait_for_unit("headscale.service")
    machine.wait_for_open_port(8080)
    machine.succeed("headscale users create alice")
    machine.succeed("umask 077; mkdir -p /run/keys; headscale apikeys create | tail -1 > /run/keys/headscale")

    machine.succeed("umask 077; echo admin-password > /run/keys/password; echo viewer-password > /run/keys/viewer")
    machine.succeed("umask 077; head -c 32 /dev/urandom | base64 > /run/keys/session")

    machine.succeed("systemctl start panescale.service")
    machine.wait_for_open_port(4270)

    url = "http://machine:4270"


    def sign_in(password):
        machine.succeed(
            f"curl -fsS -c /tmp/{password} -H 'Origin: {url}' -d secret={password} {url}/login"
        )


    def get(path, password):
        return machine.succeed(f"curl -fsS -b /tmp/{password} {url}{path}")


    with subtest("asks people to sign in"):
        status = machine.succeed(f"curl -sS -o /dev/null -w '%{{http_code}}' {url}/headscale/users")
        assert status == "401", status
        machine.fail(
            f"curl -fsS -H 'Origin: {url}' -d secret=wrong-password {url}/login"
        )

    with subtest("reaches Headscale with the key from the file"):
        sign_in("admin-password")
        page = get("/headscale/users", "admin-password")
        assert "alice" in page, page

    with subtest("lets a Headscale API key in"):
        machine.succeed(
            f"curl -fsS -c /tmp/key -H 'Origin: {url}' --data-urlencode secret@/run/keys/headscale {url}/login"
        )
        assert "alice" in get("/headscale/users", "key")

    with subtest("reads Headscale's config"):
        page = get("/headscale/dns", "admin-password")
        assert "test.internal" in page, page

    with subtest("saves a DNS setting and restarts Headscale with it"):
        base = {
            "magicDns": True,
            "baseDomain": "test.internal",
            "overrideLocalDns": False,
            "nameservers": [],
            "splitDns": [],
            "searchDomains": [],
        }
        draft = base | {"nameservers": ["9.9.9.9"]}
        started = "systemctl show headscale.service --property=MainPID"
        before = machine.succeed(started)
        answer = machine.succeed(
            f"curl -sS -b /tmp/admin-password -H 'Origin: {url}' -H 'Accept: application/json'"
            f" --data-urlencode section=dns"
            f" --data-urlencode {shlex.quote('base=' + json.dumps(base))}"
            f" --data-urlencode {shlex.quote('draft=' + json.dumps(draft))}"
            f" '{url}/headscale/dns?/apply'"
        )
        assert "Saved and restarted" in answer, answer
        assert machine.succeed(started) != before
        machine.succeed("grep 9.9.9.9 /srv/headscale/config.yaml")
        machine.fail("grep 9.9.9.9 /srv/headscale/config.yaml.bak")

    with subtest("may restart no other unit"):
        restart = "runuser -u panescale -- systemctl --no-ask-password restart"
        machine.succeed(f"{restart} headscale.service")
        machine.fail(f"{restart} dbus.service")
        machine.fail("runuser -u panescale -- systemctl --no-ask-password stop headscale.service")
        machine.wait_for_open_port(8080)

    with subtest("keeps sessions over a restart"):
        sign_in("viewer-password")
        machine.succeed("systemctl restart panescale.service")
        machine.wait_for_open_port(4270)
        assert "alice" in get("/headscale/users", "viewer-password")

    with subtest("keeps the uptime history over a restart"):
        machine.succeed(
            f"curl -fsS -b /tmp/admin-password -H 'Origin: {url}' -d on=true '{url}/headscale/settings?/setUptime'"
        )
        assert machine.succeed("stat -c '%U %a' /var/lib/panescale").strip() == "panescale 700"
        machine.succeed("systemctl restart panescale.service")
        machine.wait_for_open_port(4270)
        page = get("/headscale/settings", "admin-password")
        # the switch is on, so what it offers is off
        assert 'name="on" value="false"' in page, page

    with subtest("the key is not in the unit"):
        key = machine.succeed("cat /run/keys/headscale").strip()
        assert key not in machine.succeed("systemctl cat panescale.service")
        assert key not in machine.succeed("systemctl show panescale.service")

    machine.log(machine.succeed("systemd-analyze security panescale.service --no-pager | tail -3"))
  '';
}
