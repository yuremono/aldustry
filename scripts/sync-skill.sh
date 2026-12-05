#!/bin/sh
# aldustry スキルの正本（~/skills/aldustry）を site-kit/skill に写す。スキルを直したら実行してコミットする。
set -eu
src="${ALDUSTRY_SKILL_SRC:-$HOME/skills/aldustry}"
dest="$(cd "$(dirname "$0")/.." && pwd)/site-kit/skill"
rm -rf "$dest"
mkdir -p "$dest"
cp -RL "$src/." "$dest/"
rm -rf "$dest/.git" "$dest/node_modules"
echo "copied $src -> $dest"
