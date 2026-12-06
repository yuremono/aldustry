# このフォルダの中身から、Aldustry をインストールする
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Log = Join-Path $Here 'install-log.txt'
$env:TARBALL_PATH = Join-Path $Here 'app.tar.gz'
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Here 'install.ps1') *>&1 | Tee-Object -FilePath $Log
# インストールで選んだ AI にログインする（Anthropic・OpenAI の公式の手順）
$agentFile = Join-Path $env:USERPROFILE '.aldustry\agent'
$agent = if (Test-Path $agentFile) { (Get-Content $agentFile -Raw).Trim() } else { 'claude' }
$env:Path = "$(Join-Path $env:USERPROFILE '.aldustry\node');$(Join-Path $env:USERPROFILE '.local\bin');$env:Path"
if ($agent -eq 'codex') {
  $name = 'ChatGPT'
  function LoggedIn { if (-not (Get-Command codex -ErrorAction SilentlyContinue)) { return $false }; & codex login status *> $null; return ($LASTEXITCODE -eq 0) }
  function Login { & codex login }
} else {
  $name = 'Claude'
  function LoggedIn { if (-not (Get-Command claude -ErrorAction SilentlyContinue)) { return $false }; & claude auth status *> $null; return ($LASTEXITCODE -eq 0) }
  function Login { & claude auth login --claudeai }
}
if ((Get-Command $agent -ErrorAction SilentlyContinue) -and -not (LoggedIn)) {
  Write-Host "`n▶ $name にログインします。ブラウザが開いたら、画面に従ってログインしてください。"
  if ($agent -eq 'claude') { Write-Host '  コードを貼るよう表示されたら、ブラウザに出たコードをここに貼り付けて Enter を押してください。' }
  Login
}
Add-Content -Path $Log -Value "--- $name のログイン"
Add-Content -Path $Log -Value $(if (LoggedIn) { 'ログイン済み' } else { '未ログイン' })
$up = $false
$portFile = Join-Path $env:USERPROFILE '.aldustry\port'
$port = if (Test-Path $portFile) { (Get-Content $portFile -Raw).Trim() } else { '3456' }
try { Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$port" -TimeoutSec 5 | Out-Null; $up = $true } catch {}
if ($up -and (LoggedIn)) {
  Start-Process "http://127.0.0.1:$port"
  Write-Host "`n✓ 終わりました。ブラウザに開いた Aldustry の画面で、作りたいサイトのことを頼んでください。" -ForegroundColor Green
} else {
  Write-Host "`n✗ うまくいきませんでした。このフォルダの TROUBLESHOOTING.txt を開いてください。" -ForegroundColor Red
}
Read-Host 'Enter で閉じます'
