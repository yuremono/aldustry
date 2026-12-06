#!/bin/bash
# Aldustryを、この Mac にインストールする。管理者のパスワードは使わない。
#   インストール先: ~/.aldustry（ALDUSTRY_HOME で変更）
#   画面:       http://127.0.0.1:3456（ALDUSTRY_PORT で変更。ほかの利用者が使っていれば空いている番号）
# 試験用の指定:
#   SOURCE_DIR=<フォルダ>  手元のフォルダからインストールする（指定がなければ TARBALL_URL から取る）
#   NO_LAUNCHD=1           自動で起動する設定を入れない
#   AGENT=claude|codex     使う AI を選ぶ（指定がなければ前回の選択、それも無ければ聞く）
#   SKIP_CLAUDE=1          AI エージェントをインストールしない・ログインしない
#   NO_OPEN=1              最後にブラウザを開かない
#   NO_LOGIN=1             AI のログインをしない（インストールのあとで別に行う）
set -euo pipefail

APP_HOME="${ALDUSTRY_HOME:-$HOME/.aldustry}"
PORT="${ALDUSTRY_PORT:-}"
TARBALL_URL="${TARBALL_URL:-}"
LABEL="jp.aldustry.app"

say() { printf '\n▶ %s\n' "$1"; }
fail() { printf '\n✗ %s\n' "$1" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || fail "このスクリプトは Mac 専用です。"
mkdir -p "$APP_HOME/logs"

# 画面の番号。前に決めた番号を使い続ける。初めてなら 3456 から空いている番号を探す
# （同じ Mac のほかの利用者の Aldustry が 3456 を使っていることがある）
if [ -z "$PORT" ]; then PORT="$(cat "$APP_HOME/port" 2>/dev/null || true)"; fi
if [ -z "$PORT" ] && [ -d "$APP_HOME/app" ]; then PORT=3456; fi
if [ -z "$PORT" ]; then
  for p in $(seq 3456 3475); do
    if ! nc -z 127.0.0.1 "$p" >/dev/null 2>&1; then PORT="$p"; break; fi
  done
  [ -n "$PORT" ] || fail "画面に使える番号（3456〜3475）が空いていません。"
fi
echo "$PORT" >"$APP_HOME/port"

# 1. node（20 以上）
say "node を確かめています"
NODE_BIN=""
if command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; then
  NODE_BIN="$(command -v node)"
else
  arch="$(uname -m)"; [ "$arch" = "x86_64" ] && arch="x64"
  base="https://nodejs.org/dist/latest-v24.x"
  file="$(curl -fsSL "$base/SHASUMS256.txt" | awk -v a="darwin-$arch.tar.gz" '$2 ~ a"$" {print $2; exit}')"
  [ -n "$file" ] || fail "node の配布ファイルが見つかりませんでした。"
  sum="$(curl -fsSL "$base/SHASUMS256.txt" | awk -v f="$file" '$2 == f {print $1}')"
  tmp="$(mktemp -d)"
  curl -fsSL "$base/$file" -o "$tmp/$file"
  echo "$sum  $tmp/$file" | shasum -a 256 -c - >/dev/null || fail "node の配布ファイルが壊れています。もう一度実行してください。"
  rm -rf "$APP_HOME/node"; mkdir -p "$APP_HOME/node"
  tar -xzf "$tmp/$file" -C "$APP_HOME/node" --strip-components 1
  rm -rf "$tmp"
  NODE_BIN="$APP_HOME/node/bin/node"
fi
NODE_DIR="$(dirname "$NODE_BIN")"
export PATH="$NODE_DIR:$HOME/.local/bin:$PATH"
echo "  node $("$NODE_BIN" -v)"

# 2. Chrome 系のブラウザ（サイトの確認に使う）
say "ブラウザを確かめています"
found=""
for app in "Google Chrome" "Chromium" "Microsoft Edge" "Brave Browser"; do
  if [ -d "/Applications/$app.app" ] || [ -d "$HOME/Applications/$app.app" ]; then found="$app"; break; fi
done
if [ -n "$found" ]; then echo "  $found"; else echo "  Chrome が見つかりません。サイトの確認に使うので、https://www.google.com/chrome/ からインストールしてください。"; fi

# 3. AI エージェント（Claude Code か Codex。どちらも公式のインストール方法）
# 選んだ AI は覚えておき、更新のときは聞き直さない
AGENT="${AGENT:-$(cat "$APP_HOME/agent" 2>/dev/null || true)}"
if [ -z "$AGENT" ]; then
  if [ -t 0 ]; then
    printf '\n使う AI を選んでください。\n  1) Claude（Claude の Pro 以上のプラン）\n  2) ChatGPT（ChatGPT の Plus 以上のプラン）\n番号を入れて Enter： '
    read -r answer
    case "$answer" in 2) AGENT=codex ;; *) AGENT=claude ;; esac
  else
    AGENT=claude
  fi
fi
case "$AGENT" in claude|codex) ;; *) fail "AGENT は claude か codex を指定してください。" ;; esac
echo "$AGENT" >"$APP_HOME/agent"
# ターミナルで claude・codex と打てるようにする（Codex は node で動くので node の場所も足す）
add_path() { grep -qs "$1" "$HOME/.zprofile" || echo "export PATH=\"$1:\$PATH\"" >>"$HOME/.zprofile"; }
if [ -z "${SKIP_CLAUDE:-}" ]; then
  if [ "$AGENT" = "codex" ]; then
    say "Codex を確かめています"
    if ! command -v codex >/dev/null 2>&1; then
      npm install -g --prefix "$HOME/.local" @openai/codex --no-audit --no-fund --loglevel=error >>"$APP_HOME/logs/install.log" 2>&1
    fi
    command -v codex >/dev/null 2>&1 || fail "Codex をインストールできませんでした（$APP_HOME/logs/install.log）。"
    add_path "$HOME/.local/bin"
    add_path "$NODE_DIR"
    echo "  $(codex --version 2>/dev/null | head -1)"
  else
    say "Claude Code を確かめています"
    if ! command -v claude >/dev/null 2>&1; then
      curl -fsSL https://claude.ai/install.sh | bash
    fi
    command -v claude >/dev/null 2>&1 || fail "Claude Code をインストールできませんでした。"
    add_path "$HOME/.local/bin"
    echo "  $(claude --version 2>/dev/null | head -1)"
  fi
fi

# 4. アプリ本体
say "Aldustry をインストールしています（数分かかります）"
APP_DIR="$APP_HOME/app"
mkdir -p "$APP_DIR"
if [ -n "${SOURCE_DIR:-}" ]; then
  rsync -a --delete --exclude node_modules --exclude .next --exclude .git --exclude data --exclude '.env*' "$SOURCE_DIR/" "$APP_DIR/"
elif [ -n "$TARBALL_URL" ]; then
  tmp="$(mktemp -d)"
  curl -fsSL "$TARBALL_URL" -o "$tmp/app.tar.gz"
  tar -xzf "$tmp/app.tar.gz" -C "$tmp"
  src="$(find "$tmp" -mindepth 1 -maxdepth 1 -type d | head -1)"
  rsync -a --delete --exclude node_modules --exclude .next --exclude data --exclude '.env*' "$src/" "$APP_DIR/"
  rm -rf "$tmp"
else
  fail "インストールするもの（SOURCE_DIR か TARBALL_URL）が指定されていません。"
fi
cd "$APP_DIR"
npm ci --include=dev --no-audit --no-fund --loglevel=error >"$APP_HOME/logs/install.log" 2>&1 || fail "部品をインストールできませんでした（$APP_HOME/logs/install.log）。"
npx prisma generate >>"$APP_HOME/logs/install.log" 2>&1
npx prisma db push --skip-generate >>"$APP_HOME/logs/install.log" 2>&1
NEXT_TELEMETRY_DISABLED=1 npx next build >>"$APP_HOME/logs/install.log" 2>&1 || fail "書き出しに失敗しました（$APP_HOME/logs/install.log）。"
# 書き出しの一時ファイルと、Mac のアプリを作る道具は使わないので消す
rm -rf .next/cache .next/standalone
npm prune --omit=dev --no-audit --no-fund --loglevel=error >>"$APP_HOME/logs/install.log" 2>&1

# 5. 自動で起動する設定（この Mac からだけ開ける）
START=("$NODE_BIN" "$APP_DIR/node_modules/next/dist/bin/next" start -H 127.0.0.1 -p "$PORT")
if [ -z "${NO_LAUNCHD:-}" ]; then
  say "Mac にログインしたら自動で起動するようにしています"
  plist="$HOME/Library/LaunchAgents/$LABEL.plist"
  mkdir -p "$(dirname "$plist")"
  cat >"$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array>
$(for a in "${START[@]}"; do printf '    <string>%s</string>\n' "$a"; done)
  </array>
  <key>WorkingDirectory</key><string>$APP_DIR</string>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>$NODE_DIR:$HOME/.local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>NEXT_TELEMETRY_DISABLED</key><string>1</string>
    <key>ALDUSTRY_PORT</key><string>$PORT</string>
    <key>ALDUSTRY_HOME</key><string>$APP_HOME</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$APP_HOME/logs/studio.log</string>
  <key>StandardErrorPath</key><string>$APP_HOME/logs/studio.log</string>
</dict></plist>
PLIST
  # インストールし直すときは、動いている画面を止めてから設定し直す
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  for _ in $(seq 1 10); do launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || break; sleep 1; done
  launchctl bootstrap "gui/$(id -u)" "$plist" || launchctl kickstart -k "gui/$(id -u)/$LABEL" || fail "自動で起動する設定をできませんでした。"
else
  say "画面を起動しています（試験用・自動起動なし）"
  nohup "${START[@]}" >"$APP_HOME/logs/studio.log" 2>&1 &
  echo $! >"$APP_HOME/studio.pid"
fi
for _ in $(seq 1 60); do curl -fs -o /dev/null "http://127.0.0.1:$PORT" && break; sleep 1; done
curl -fs -o /dev/null "http://127.0.0.1:$PORT" || fail "画面が起動しませんでした（$APP_HOME/logs/studio.log）。"

# 6. 画面で最初に選ばれている AI を、選んだ AI にする
curl -fs -o /dev/null -X PUT -H 'Content-Type: application/json' -d "{\"default_cli\":\"$AGENT\"}" "http://127.0.0.1:$PORT/api/settings/global" || true

# 7. AI のログイン（Anthropic・OpenAI の公式の手順）
if [ "$AGENT" = "codex" ]; then
  NAME="ChatGPT"; LOGIN="$HOME/.local/bin/codex login"; status() { codex login status >/dev/null 2>&1; }
else
  NAME="Claude"; LOGIN="$HOME/.local/bin/claude auth login --claudeai"; status() { claude auth status >/dev/null 2>&1; }
fi
if [ -z "${SKIP_CLAUDE:-}" ] && [ -z "${NO_LOGIN:-}" ] && ! status; then
  say "$NAME にログインします。ブラウザが開いたら、画面に従ってログインしてください"
  if [ -t 0 ]; then
    $LOGIN || echo "  ログインできませんでした。もう一度このスクリプトを実行してください。"
  else
    # パイプで実行されたときは、ログイン用のターミナルを開いて終わるまで待つ
    osascript -e "tell application \"Terminal\" to do script \"export PATH=$NODE_DIR:\$PATH; $LOGIN; exit\"" >/dev/null
    echo "  開いたターミナルの窓でログインしてください。終わるまで待ちます。"
    for _ in $(seq 1 300); do status && break; sleep 2; done
  fi
  if status; then echo "  $NAME にログインしました。"; else echo "  ✗ $NAME にログインしていません。サイトを作る前に、ターミナルで $AGENT と入力してログインしてください。"; fi
fi

say "できました。この画面を開いてください： http://127.0.0.1:$PORT"
[ -n "${NO_OPEN:-}" ] || open "http://127.0.0.1:$PORT"
