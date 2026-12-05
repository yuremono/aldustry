#!/bin/bash
# 配る zip を作る（Mac で実行）: dist/aldustry-mac.zip と dist/aldustry-windows.zip
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/dist}"
node "$root/scripts/build-package.mjs" "$out" >/dev/null
cd "$out"
for n in aldustry-mac aldustry-windows; do ditto -c -k --keepParent "$n" "$n.zip"; done
ls -la "$out"
