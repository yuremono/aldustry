#!/bin/bash
# このフォルダの中身から、Aldustry をインストールする
HERE="$(cd "$(dirname "$0")" && pwd)"
LOG="$HERE/install-log.txt"
NO_LOGIN=1 NO_OPEN=1 TARBALL_URL="file://$HERE/app.tar.gz" bash "$HERE/install.sh" 2>&1 | tee "$LOG"
# インストールで選んだ AI にログインする（Anthropic・OpenAI の公式の手順）
AGENT="$(cat "$HOME/.aldustry/agent" 2>/dev/null || echo claude)"
export PATH="$HOME/.aldustry/node/bin:$HOME/.local/bin:$PATH"
if [ "$AGENT" = "codex" ]; then
  NAME="ChatGPT"
  status() { codex login status >/dev/null 2>&1; }
  login() { codex login; }
else
  NAME="Claude"
  status() { claude auth status >/dev/null 2>&1; }
  login() { claude auth login --claudeai; }
fi
if command -v "$AGENT" >/dev/null 2>&1 && ! status; then
  echo; echo "▶ $NAME にログインします。ブラウザが開いたら、画面に従ってログインしてください。"
  [ "$AGENT" = "claude" ] && echo "  コードを貼るよう表示されたら、ブラウザに出たコードをここに貼って Enter を押してください。"
  login
fi
{ echo "--- $NAME のログイン"; status && echo "ログイン済み" || echo "未ログイン"; } >>"$LOG"
PORT="$(cat "$HOME/.aldustry/port" 2>/dev/null || echo 3456)"
if curl -fs -o /dev/null "http://127.0.0.1:$PORT" && status; then
  open "http://127.0.0.1:$PORT"
  echo; echo "✓ 終わりました。ブラウザに開いた Aldustry の画面で、作りたいサイトのことを頼んでください。"
else
  echo; echo "✗ うまくいきませんでした。このフォルダの TROUBLESHOOTING.txt を開いてください。"
fi
read -r -p "Enter で閉じます"
