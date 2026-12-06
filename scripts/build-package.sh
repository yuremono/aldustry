#!/bin/bash
# 配る zip を作る（Mac で実行）: dist/aldustry-{mac,windows}-v<版>.zip
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/dist}"
node "$root/scripts/build-package.mjs" "$out" >/dev/null
version=$(node -p 'require(process.argv[1]).version' "$root/package.json")
cd "$out"
for n in aldustry-mac aldustry-windows; do ditto -c -k --keepParent "$n" "$n-v$version.zip"; done
ls -la "$out"
