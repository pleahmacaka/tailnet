self:
{
  config,
  lib,
  pkgs,
  ...
}:
let
  inherit (lib)
    literalExpression
    mkEnableOption
    mkIf
    mkOption
    types
    ;

  cfg = config.services.panescale;

  # environment variable -> file that holds its value
  secrets = lib.filterAttrs (_: file: file != null) {
    HEADSCALE_API_KEY = cfg.headscale.apiKeyFile;
    TAILSCALE_API_KEY = cfg.tailscale.apiKeyFile;
    TAILSCALE_OAUTH_CLIENT_SECRET = cfg.tailscale.oauthClientSecretFile;
    PANESCALE_PASSWORD = cfg.passwordFile;
    PANESCALE_PASSWORD_HASH = cfg.passwordHashFile;
    PANESCALE_VIEWER_PASSWORD = cfg.viewerPasswordFile;
    PANESCALE_SESSION_SECRET = cfg.sessionSecretFile;
    OIDC_CLIENT_SECRET = if cfg.oidc == null then null else cfg.oidc.clientSecretFile;
  };

  # what environmentFile holds is unknown here, so it gets the benefit of the doubt
  hasSignIn =
    cfg.oidc != null
    || cfg.headscale.url != null
    || cfg.headscale.apiKeyFile != null
    || cfg.tailscale.tailnet != null
    || cfg.environmentFile != null
    || lib.any (name: secrets ? ${name} || cfg.environment ? ${name}) [
      "PANESCALE_PASSWORD"
      "PANESCALE_PASSWORD_HASH"
      "PANESCALE_VIEWER_PASSWORD"
    ];

  isLocalHost = lib.elem cfg.host [
    "127.0.0.1"
    "::1"
    "localhost"
  ];
  isLocalOrigin =
    cfg.origin == null
    || lib.match "https?://(localhost|127\\.0\\.0\\.1|\\[::1])(:[0-9]+)?/?" cfg.origin != null;

  # a config in the store never changes, so only another one is worth writing to
  configDirectory =
    let
      path = toString cfg.headscale.configPath;
    in
    if path == "" || lib.hasPrefix builtins.storeDir path then null else dirOf path;

  restartedUnit =
    let
      unit = lib.removePrefix "systemd:" cfg.headscale.restart;
    in
    if cfg.headscale.restart == null || !lib.hasPrefix "systemd:" cfg.headscale.restart then
      null
    else if lib.hasInfix "." unit then
      unit
    else
      "${unit}.service";

  secretFile =
    description:
    mkOption {
      type = types.nullOr types.path;
      default = null;
      example = "/run/secrets/panescale-key";
      description = ''
        ${description} Read by systemd when the service starts, so it may belong to root and
        must not be in the Nix store.
      '';
    };

  start = pkgs.writeShellScript "panescale-start" ''
    set -eu
    ${lib.concatMapStrings (name: ''
      ${name}=$(<"$CREDENTIALS_DIRECTORY/${name}")
      export ${name}
    '') (lib.attrNames secrets)}
    exec ${lib.getExe cfg.package}
  '';
in
{
  options.services.panescale = {
    enable = mkEnableOption "PaneScale, an admin dashboard for Headscale and Tailscale";

    package = mkOption {
      type = types.package;
      default = self.packages.${pkgs.stdenv.hostPlatform.system}.panescale;
      defaultText = literalExpression "tailnet.packages.\${system}.panescale";
      description = "The PaneScale package to run.";
    };

    host = mkOption {
      type = types.str;
      default = "127.0.0.1";
      description = "Address to listen on. Keep it on loopback behind a reverse proxy.";
    };

    port = mkOption {
      type = types.port;
      default = 4270;
      description = "Port to listen on.";
    };

    origin = mkOption {
      type = types.nullOr types.str;
      default = null;
      example = "https://panescale.example.com";
      description = ''
        The address people open in their browser. Set it whenever PaneScale is behind a reverse
        proxy or served over plain HTTP: forms from any other origin are refused.
      '';
    };

    passwordFile = secretFile "File with the password for full access, at least 8 characters.";

    passwordHashFile = secretFile "File with an argon2id hash of that password, in place of `passwordFile`.";

    viewerPasswordFile = secretFile "File with a second password that can look but not change anything.";

    sessionSecretFile = secretFile ''
      File with at least 32 characters that encrypt session cookies, such as from
      `openssl rand -hex 32`. Without it a restart signs everyone out.'';

    oidc = mkOption {
      default = null;
      description = "Single sign-on with an OpenID Connect provider. Needs `origin`.";
      type = types.nullOr (
        types.submodule {
          options = {
            issuer = mkOption {
              type = types.str;
              example = "https://auth.example.com";
              description = "Issuer address of the provider.";
            };

            clientId = mkOption {
              type = types.str;
              example = "panescale";
              description = "The client registered for PaneScale, with the callback `<origin>/login/callback`.";
            };

            clientSecretFile = secretFile "File with the client's secret. Leave out for a public client.";

            admins = mkOption {
              type = types.listOf types.str;
              default = [ ];
              example = [
                "alice@example.com"
                "group:netops"
              ];
              description = "Emails and `group:name` entries with full access.";
            };

            viewers = mkOption {
              type = types.listOf types.str;
              default = [ ];
              example = [ "group:staff" ];
              description = "Emails and `group:name` entries that can look but not change anything.";
            };

            scopes = mkOption {
              type = types.listOf types.str;
              default = [
                "openid"
                "profile"
                "email"
              ];
              description = "Scopes to ask for.";
            };

            groupsClaim = mkOption {
              type = types.str;
              default = "groups";
              description = "The claim that lists a person's groups.";
            };
          };
        }
      );
    };

    headscale = {
      url = mkOption {
        type = types.nullOr types.str;
        default = null;
        example = "https://headscale.example.com";
        description = "Base URL of the Headscale server, whose API keys then open PaneScale.";
      };

      apiKeyFile = secretFile "File with a key from `headscale apikeys create`, for the uptime history and for people who sign in without one.";

      configPath = mkOption {
        type = types.nullOr types.path;
        default = null;
        example = literalExpression "config.services.headscale.configFile";
        description = ''
          Headscale's configuration file, for its DNS and server settings. The one NixOS generates
          can be shown but not edited. Any other can, once the user `panescale` may write to it.
        '';
      };

      restart = mkOption {
        type = types.nullOr types.str;
        default = null;
        example = "systemd:headscale.service";
        description = ''
          How to restart Headscale after its settings were changed in `configPath`, as
          `systemd:<unit>`, `docker:<container>` or `command:<shell command>`. For a systemd unit,
          PaneScale is allowed to restart that one and no other. A command also has to start a
          server that is down, or PaneScale cannot recover one that a bad setting stopped.
        '';
      };
    };

    tailscale = {
      apiKeyFile = secretFile "File with a Tailscale API access token, for the uptime history and for people who sign in without one.";

      oauthClientId = mkOption {
        type = types.nullOr types.str;
        default = null;
        example = "k123456CNTRL";
        description = "A Tailscale OAuth client, which does not expire. Used over `apiKeyFile`.";
      };

      oauthClientSecretFile = secretFile "File with the secret of `oauthClientId`.";

      tailnet = mkOption {
        type = types.nullOr types.str;
        default = null;
        example = "T1234CNTRL";
        description = "The Tailnet ID to manage, whose API access tokens then open PaneScale. Defaults to the one the token belongs to.";
      };
    };

    daemonSocket = mkOption {
      type = types.nullOr types.path;
      default = null;
      example = "/run/tailscale/tailscaled.sock";
      description = ''
        Socket of the Tailscale daemon behind the "This machine" page, if it is not in the usual
        place. The page can only read until you run `tailscale set --operator=panescale`.
      '';
    };

    environment = mkOption {
      type = types.attrsOf types.str;
      default = { };
      example = {
        ADDRESS_HEADER = "X-Forwarded-For";
      };
      description = "Any other environment variable. These end up in the Nix store, so no secrets.";
    };

    environmentFile = mkOption {
      type = types.nullOr types.path;
      default = null;
      example = "/run/secrets/panescale.env";
      description = "File with `NAME=value` lines, for secrets that have no option of their own.";
    };
  };

  config = mkIf cfg.enable {
    assertions = [
      {
        assertion = hasSignIn || (isLocalHost && isLocalOrigin);
        message = ''
          services.panescale: without a way to sign in, PaneScale only answers this computer, so
          nobody could use it through `host` or `origin`. Set `headscale.url` or
          `tailscale.tailnet` to sign in with an API key, or else `passwordFile` or `oidc`.
        '';
      }
      {
        assertion = cfg.passwordFile == null || cfg.passwordHashFile == null;
        message = "services.panescale: set either `passwordFile` or `passwordHashFile`, not both.";
      }
      {
        assertion = cfg.headscale.restart == null || cfg.headscale.configPath != null;
        message = "services.panescale: `headscale.restart` does nothing without `headscale.configPath`.";
      }
      {
        assertion = (cfg.tailscale.oauthClientId == null) == (cfg.tailscale.oauthClientSecretFile == null);
        message = "services.panescale: set both `tailscale.oauthClientId` and `tailscale.oauthClientSecretFile`, or neither.";
      }
      {
        assertion = cfg.oidc == null || cfg.origin != null;
        message = "services.panescale: `oidc` needs `origin`, which the provider sends people back to.";
      }
      {
        assertion = cfg.oidc == null || cfg.oidc.admins ++ cfg.oidc.viewers != [ ];
        message = "services.panescale: `oidc` needs `admins` or `viewers`, otherwise nobody has access.";
      }
    ];

    users.users.panescale = {
      isSystemUser = true;
      group = "panescale";
      description = "PaneScale";
    };
    users.groups.panescale = { };

    security.polkit = mkIf (restartedUnit != null) {
      enable = true;
      # polkit runs these with an engine that only knows ES5
      extraConfig = ''
        polkit.addRule(function (action, subject) {
          if (
            action.id === "org.freedesktop.systemd1.manage-units" &&
            action.lookup("unit") === ${builtins.toJSON restartedUnit} &&
            action.lookup("verb") === "restart" &&
            subject.user === "panescale"
          ) {
            return polkit.Result.YES
          }
        })
      '';
    };

    systemd.services.panescale = {
      description = "PaneScale, admin dashboard for Headscale and Tailscale";
      wantedBy = [ "multi-user.target" ];
      wants = [ "network-online.target" ];
      after = [
        "network-online.target"
        "headscale.service"
        "tailscaled.service"
      ];

      environment =
        lib.filterAttrs (_: value: value != null) {
          HOST = cfg.host;
          PORT = toString cfg.port;
          ORIGIN = cfg.origin;
          HEADSCALE_URL = cfg.headscale.url;
          HEADSCALE_CONFIG_PATH = cfg.headscale.configPath;
          HEADSCALE_RESTART = cfg.headscale.restart;
          TAILSCALE_OAUTH_CLIENT_ID = cfg.tailscale.oauthClientId;
          TAILSCALE_TAILNET = cfg.tailscale.tailnet;
          TAILSCALE_LOCALAPI_SOCKET = cfg.daemonSocket;
          # holds the uptime history, once it is switched on
          PANESCALE_DATA_DIR = "/var/lib/panescale";
        }
        // lib.optionalAttrs (cfg.oidc != null) {
          OIDC_ISSUER = cfg.oidc.issuer;
          OIDC_CLIENT_ID = cfg.oidc.clientId;
          OIDC_ADMINS = lib.concatStringsSep "," cfg.oidc.admins;
          OIDC_VIEWERS = lib.concatStringsSep "," cfg.oidc.viewers;
          OIDC_SCOPES = lib.concatStringsSep " " cfg.oidc.scopes;
          OIDC_GROUPS_CLAIM = cfg.oidc.groupsClaim;
        }
        // cfg.environment;

      # for `headscale configtest`, which finds a mistake before the restart
      path = lib.optional config.services.headscale.enable config.services.headscale.package;

      serviceConfig = {
        ExecStart = start;
        ReadWritePaths = lib.optional (configDirectory != null) "-${configDirectory}";
        LoadCredential = lib.mapAttrsToList (name: file: "${name}:${file}") secrets;
        EnvironmentFile = lib.optional (cfg.environmentFile != null) cfg.environmentFile;
        StateDirectory = "panescale";
        StateDirectoryMode = "0700";
        User = "panescale";
        Group = "panescale";
        Restart = "on-failure";
        RestartSec = 5;

        # MemoryDenyWriteExecute stays off, Bun's JIT needs such pages
        CapabilityBoundingSet = "";
        LockPersonality = true;
        NoNewPrivileges = true;
        PrivateDevices = true;
        PrivateTmp = true;
        ProtectClock = true;
        ProtectControlGroups = true;
        ProtectHome = true;
        ProtectHostname = true;
        ProtectKernelLogs = true;
        ProtectKernelModules = true;
        ProtectKernelTunables = true;
        ProtectProc = "invisible";
        ProtectSystem = "strict";
        RemoveIPC = true;
        RestrictAddressFamilies = [
          "AF_INET"
          "AF_INET6"
          "AF_UNIX"
        ];
        RestrictNamespaces = true;
        RestrictRealtime = true;
        RestrictSUIDSGID = true;
        SystemCallArchitectures = "native";
        SystemCallFilter = [
          "@system-service"
          "~@privileged @resources"
        ];
        UMask = "0077";
      };
    };
  };
}
