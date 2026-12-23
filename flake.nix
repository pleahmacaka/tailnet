{
  description = "tailnet monorepo";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
    tailcat.url = "github:tailscale/tailcat";
  };

  nixConfig = {
    bash-prompt = "dev";
    bash-prompt-suffix = " > ";
  };

  outputs =
    {
      self,
      nixpkgs,
      flake-utils,
      tailcat,
      ...
    }:
    {
      nixosModules = {
        panescale = import ./nix/module.nix self;
        default = self.nixosModules.panescale;
      };
    }
    // flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };

        tailnet = pkgs.writeShellApplication {
          name = "tailnet";
          runtimeInputs = with pkgs; [
            headscale
            tailscale
            curl
            jq
            coreutils
            gnused
          ];
          text = builtins.replaceStrings [ "@headscaleConfig@" ] [ "${./nix/headscale.yaml}" ] (
            builtins.readFile ./nix/tailnet.sh
          );
        };
      in
      {
        packages = {
          inherit tailnet;
          panescale = pkgs.callPackage ./nix/panescale.nix { };
          default = self.packages.${system}.panescale;
        };

        checks = {
          inherit (self.packages.${system}) panescale;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          module = pkgs.callPackage ./nix/vm-test.nix {
            panescaleModule = self.nixosModules.panescale;
          };
        };

        devShells.default = pkgs.mkShell {
          packages = with pkgs; [
            bun
            biome
            headscale
            tailscale
            jq
            tailnet
            tailcat.packages.${system}.default
          ];

          shellHook = ''
            export TAILSCALE_TS_DEV_DIR="''${XDG_STATE_HOME:-$HOME/.local/state}/tailscale.ts"
            export TAILSCALE_LOCALAPI_SOCKET="$TAILSCALE_TS_DEV_DIR/tailscaled.sock"
            export HEADSCALE_URL="http://127.0.0.1:''${TAILNET_HEADSCALE_PORT:-8080}"
            if [ -s "$TAILSCALE_TS_DEV_DIR/apikey" ]; then
              HEADSCALE_API_KEY="$(cat "$TAILSCALE_TS_DEV_DIR/apikey")"
              export HEADSCALE_API_KEY
            fi
            tailnet() {
              command tailnet "$@" || return
              case "''${1:-up}" in
                up) eval "$(command tailnet env)" ;;
                reset) unset HEADSCALE_API_KEY HEADSCALE_CONFIG_PATH ;;
              esac
            }
            export -f tailnet
            echo "tailnet dev shell"
            echo "  tailnet up      start an isolated headscale + tailscaled on loopback"
            echo "  tailnet status  show the local tailnet state"
            echo "  tailnet down    stop both daemons"
            echo "  tailnet reset   stop and delete all local tailnet state"
          '';
        };
      }
    );
}
