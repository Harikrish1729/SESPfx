#!/usr/bin/env bash
# Recreates the Windows x64 offline kit. Run it on a Linux machine WITH internet access; needs curl, unzip and zip.
# Usage: tools/make-offline-kit.sh <output-folder>
set -euo pipefail

NODE_NEW=v26.15.1
NODE_OLD=v8.17.0
NODE_SASS=v4.14.1

root="$(cd "$(dirname "$0")/.." && pwd)"
out="$(mkdir -p "$1" && cd "$1" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
kit="$work/spse-shell"
mkdir -p "$kit/runtime" "$work/linux"

# Node: Windows builds go into the kit, Linux builds run the installs below. All are checksum-verified.
for version in "$NODE_NEW" "$NODE_OLD"; do
  (
    cd "$work"
    curl -fsSLO "https://nodejs.org/dist/$version/node-$version-win-x64.zip"
    curl -fsSLO "https://nodejs.org/dist/$version/node-$version-linux-x64.tar.xz"
    curl -fsSL "https://nodejs.org/dist/$version/SHASUMS256.txt" | sha256sum --check --ignore-missing
    unzip -q "node-$version-win-x64.zip"
    tar xJf "node-$version-linux-x64.tar.xz" -C linux
  )
done
mv "$work/node-$NODE_NEW-win-x64" "$kit/runtime/node26"
mv "$work/node-$NODE_OLD-win-x64" "$kit/runtime/node8"

# Source, without anything generated.
tar -C "$root" --exclude=node_modules --exclude=./runtime --exclude=./spfx/{dist,lib,temp} --exclude=./spfx/sharepoint/solution \
  --exclude=./react-app/dev/react19-app.js -cf - . | tar -C "$kit" -xf -

# Dependencies exactly as locked. Install scripts are off because they would fetch Linux binaries.
(cd "$kit/react-app" && PATH="$work/linux/node-$NODE_NEW-linux-x64/bin:$PATH" npm ci --ignore-scripts --os=win32 --cpu=x64 --no-audit --no-fund)
(cd "$kit/spfx" && PATH="$work/linux/node-$NODE_OLD-linux-x64/bin:$PATH" npm ci --ignore-scripts --no-audit)

# The one Windows binary that SPFx 1.5.1 normally downloads during install. 57 is Node 8's ABI.
mkdir -p "$kit/spfx/node_modules/node-sass/vendor/win32-x64-57"
curl -fsSL -o "$kit/spfx/node_modules/node-sass/vendor/win32-x64-57/binding.node" \
  "https://github.com/sass/node-sass/releases/download/$NODE_SASS/win32-x64-57_binding.node"

# .bin holds Linux links that Windows cannot use; build.cmd does not need them.
find "$kit" -type d -name .bin -prune -exec rm -rf {} +

rm -f "$out/spse-shell-offline-win-x64.zip"
(cd "$work" && zip -qr9 "$out/spse-shell-offline-win-x64.zip" spse-shell)
(cd "$out" && sha256sum spse-shell-offline-win-x64.zip | tee spse-shell-offline-win-x64.zip.sha256)
ls -lh "$out"
