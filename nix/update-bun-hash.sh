#!/usr/bin/env bash
# Refreshes the hash of the npm packages in nix/panescale.nix after a change to
# bun.lock. Extra arguments go to nix.
set -euo pipefail

cd "$(dirname "$0")/.."
file=nix/panescale.nix
current=$(sed -n 's/.*outputHash = "\(sha256-[^"]*\)".*/\1/p' "$file")
placeholder=sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=

# an output that is already in the store would satisfy the old hash, so ask for
# one that cannot exist and read the real hash from the mismatch
sed -i "s|$current|$placeholder|" "$file"
log=$(nix build --no-link "$@" .#panescale.bunCache 2>&1) || true
next=$(sed -n 's/.*got: *\(sha256-[^ ]*\).*/\1/p' <<<"$log")

if [ -z "$next" ]; then
  sed -i "s|$placeholder|$current|" "$file"
  echo "$log" >&2
  exit 1
fi

sed -i "s|$placeholder|$next|" "$file"
if [ "$next" = "$current" ]; then
  echo "unchanged: $next"
else
  echo "updated: $current -> $next"
fi
