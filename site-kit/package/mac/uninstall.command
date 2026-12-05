#!/bin/bash
# Aldustry をアンインストールする（作ったサイトも消えます）。Claude Code は残します
read -r -p "Aldustry と、作ったサイトをすべて消します。よろしければ yes と入力して Enter: " ans
[ "$ans" = "yes" ] || { echo "やめました。"; exit 0; }
launchctl bootout "gui/$(id -u)/jp.aldustry.app" 2>/dev/null
rm -f "$HOME/Library/LaunchAgents/jp.aldustry.app.plist"
rm -rf "$HOME/.aldustry"
echo "アンインストールしました。"
