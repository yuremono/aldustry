#!/bin/bash
# このフォルダの中身から、Aldustry をインストールする
HERE="$(cd "$(dirname "$0")" && pwd)"
LOG="$HERE/install-log.txt"
NO_LOGIN=1 NO_OPEN=1 TARBALL_URL="file://$HERE/app.tar.gz" bash "$HERE/install.sh" 2>&1 | tee "$LOG"
CLAUDE="$HOME/.local/bin/claude"
if [ -x "$CLAUDE" ] && ! "$CLAUDE" auth status >/dev/null 2>&1; then
  echo; echo "▶ Claude にログインします。ブラウザが開いたらログインして「Authorize」を押してください。"
  echo "  コードを貼るよう表示されたら、ブラウザに出たコードをここに貼って Enter を押してください。"
  "$CLAUDE" auth login --claudeai
fi
{ echo "--- Claude のログイン"; "$CLAUDE" auth status 2>&1 | grep -E '"loggedIn"|subscriptionType'; } >>"$LOG"
if curl -fs -o /dev/null http://127.0.0.1:3456 && "$CLAUDE" auth status >/dev/null 2>&1; then
  open "http://127.0.0.1:3456"
  echo; echo "✓ 終わりました。ブラウザに開いた Aldustry の画面で、作りたいサイトのことを頼んでください。"
else
  echo; echo "✗ うまくいきませんでした。このフォルダの TROUBLESHOOTING.txt を開いてください。"
fi
read -r -p "Enter で閉じます"
