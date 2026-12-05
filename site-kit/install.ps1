# Aldustry を、この Windows にインストールする。管理者の権限は使わない。
#   インストール先: %USERPROFILE%\.aldustry（ALDUSTRY_HOME で変更）
#   画面:           http://127.0.0.1:3456（ALDUSTRY_PORT で変更）
# 試験用の指定（環境変数）:
#   TARBALL_PATH=<app.tar.gz>  アプリ本体の場所（必須）
#   NO_AUTOSTART=1             サインインしたときに自動で起動する設定を入れない
#   SKIP_CLAUDE=1              Claude Code をインストールしない
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$AppHome = if ($env:ALDUSTRY_HOME) { $env:ALDUSTRY_HOME } else { Join-Path $env:USERPROFILE '.aldustry' }
$Port = if ($env:ALDUSTRY_PORT) { $env:ALDUSTRY_PORT } else { '3456' }
$Logs = Join-Path $AppHome 'logs'
New-Item -ItemType Directory -Force -Path $Logs | Out-Null

function Say($m) { Write-Host "`n▶ $m" }
function Fail($m) { Write-Host "`n✗ $m" -ForegroundColor Red; exit 1 }

# 1. node（20 以上）
Say 'node を確かめています'
$Node = $null
$found = Get-Command node -ErrorAction SilentlyContinue
if ($found -and ([int]((& node -p 'process.versions.node.split(".")[0]') ) -ge 20)) {
  $Node = $found.Source
} else {
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  $base = 'https://nodejs.org/dist/latest-v24.x'
  $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content -split "`n"
  $line = $sums | Where-Object { $_ -match "node-v[\d.]+-win-$arch\.zip$" } | Select-Object -First 1
  if (-not $line) { Fail 'node の配布物が見つかりませんでした。' }
  $sum, $file = $line -split '\s+'
  $tmp = Join-Path $env:TEMP "aldustry-node-$([guid]::NewGuid())"
  New-Item -ItemType Directory -Path $tmp | Out-Null
  Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile (Join-Path $tmp $file)
  if ((Get-FileHash (Join-Path $tmp $file) -Algorithm SHA256).Hash.ToLower() -ne $sum) { Fail 'node の配布物が壊れています。もう一度実行してください。' }
  Expand-Archive (Join-Path $tmp $file) -DestinationPath $tmp -Force
  $nodeDir = Join-Path $AppHome 'node'
  if (Test-Path $nodeDir) { Remove-Item -Recurse -Force $nodeDir }
  Move-Item (Join-Path $tmp ($file -replace '\.zip$', '')) $nodeDir
  Remove-Item -Recurse -Force $tmp
  $Node = Join-Path $nodeDir 'node.exe'
}
$NodeDir = Split-Path $Node
$LocalBin = Join-Path $env:USERPROFILE '.local\bin'
$env:Path = "$NodeDir;$LocalBin;$env:Path"
Write-Host "  node $(& $Node -v)"

# 2. ブラウザ（サイトの確認に使う。Windows には Edge が入っている）
Say 'ブラウザを確かめています'
$browsers = foreach ($root in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
  if ($root) { Join-Path $root 'Google\Chrome\Application\chrome.exe'; Join-Path $root 'Microsoft\Edge\Application\msedge.exe' }
}
$browser = $browsers | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($browser) { Write-Host "  $browser" } else { Write-Host '  Chrome か Edge が見つかりません。サイトの確認に使うので、https://www.google.com/chrome/ からインストールしてください。' }

# 3. Claude Code（公式のインストール方法）
if (-not $env:SKIP_CLAUDE) {
  Say 'Claude Code を確かめています'
  $claude = Join-Path $LocalBin 'claude.exe'
  if (-not (Test-Path $claude) -and -not (Get-Command claude -ErrorAction SilentlyContinue)) {
    Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
  }
  if (-not (Test-Path $claude) -and -not (Get-Command claude -ErrorAction SilentlyContinue)) { Fail 'Claude Code をインストールできませんでした。' }
  $ErrorActionPreference = 'Continue'
  Write-Host "  $(& claude --version 2>$null | Select-Object -First 1)"
  $ErrorActionPreference = 'Stop'
}

# 4. アプリ本体
Say 'Aldustry をインストールしています（数分かかります）'
if (-not $env:TARBALL_PATH -or -not (Test-Path $env:TARBALL_PATH)) { Fail 'アプリ本体（app.tar.gz）が見つかりません。' }
$AppDir = Join-Path $AppHome 'app'
$tmp = Join-Path $env:TEMP "aldustry-app-$([guid]::NewGuid())"
New-Item -ItemType Directory -Path $tmp | Out-Null
$ErrorActionPreference = 'Continue'
tar -xzf $env:TARBALL_PATH -C $tmp 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE -ne 0) { Fail 'アプリ本体を展開できませんでした。' }
$src = Get-ChildItem $tmp -Directory | Select-Object -First 1
New-Item -ItemType Directory -Force -Path $AppDir | Out-Null
# 作ったサイト（data）と設定（.env）は残して、ほかを入れ替える
Get-ChildItem $AppDir -Force | Where-Object { $_.Name -notin @('data', '.env', '.env.local', 'node_modules') } | Remove-Item -Recurse -Force
Copy-Item -Path (Join-Path $src.FullName '*') -Destination $AppDir -Recurse -Force
Remove-Item -Recurse -Force $tmp

Push-Location $AppDir
$log = Join-Path $Logs 'install.log'
$env:ELECTRON_SKIP_BINARY_DOWNLOAD = '1'
$env:NEXT_TELEMETRY_DISABLED = '1'
$npm = Join-Path $NodeDir 'npm.cmd'
function Run($what, [string[]]$cmd) {
  $ErrorActionPreference = 'Continue'
  & $cmd[0] $cmd[1..($cmd.Length - 1)] *>> $log
  if ($LASTEXITCODE -ne 0) { Pop-Location; Fail "$what に失敗しました（$log）。" }
}
Run '部品のインストール' @($npm, 'ci', '--include=dev', '--no-audit', '--no-fund', '--loglevel=error')
Run 'データベースの準備' @($npm, 'exec', '--', 'prisma', 'generate')
Run 'データベースの準備' @($npm, 'exec', '--', 'prisma', 'db', 'push', '--skip-generate')
Run '書き出し' @($npm, 'exec', '--', 'next', 'build')
Remove-Item -Recurse -Force '.next\cache', '.next\standalone' -ErrorAction SilentlyContinue
Run '後片付け' @($npm, 'prune', '--omit=dev', '--no-audit', '--no-fund', '--loglevel=error')
Pop-Location

# 5. 画面を起動する（この PC からだけ開ける）。サインインしたときにも自動で起動する
$next = Join-Path $AppDir 'node_modules\next\dist\bin\next'
$runner = Join-Path $AppHome 'run.vbs'
@"
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "$AppDir"
sh.Environment("Process")("Path") = "$NodeDir;$LocalBin;" & sh.Environment("Process")("Path")
sh.Environment("Process")("NEXT_TELEMETRY_DISABLED") = "1"
sh.Environment("Process")("ALDUSTRY_PORT") = "$Port"
sh.Environment("Process")("ALDUSTRY_HOME") = "$AppHome"
sh.Run "cmd /c """"$Node"" ""$next"" start -H 127.0.0.1 -p $Port >> ""$Logs\studio.log"" 2>&1""", 0, False
"@ | Set-Content -Path $runner -Encoding Unicode
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'Aldustry.vbs'
if (-not $env:NO_AUTOSTART) {
  Say 'サインインしたら自動で起動するようにしています'
  Copy-Item $runner $startup -Force
}
# 動いている画面があれば止めてから起動し直す
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like "*$AppDir*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Start-Process wscript.exe -ArgumentList "`"$runner`""
$ok = $false
foreach ($i in 1..90) {
  try { Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$Port" -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { Start-Sleep 1 }
}
if (-not $ok) { Fail "画面が起動しませんでした（$Logs\studio.log）。" }

Say "できました。この画面を開いてください： http://127.0.0.1:$Port"
