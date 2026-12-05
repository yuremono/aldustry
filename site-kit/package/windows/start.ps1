# このフォルダの中身から、Aldustry をインストールする
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Log = Join-Path $Here 'install-log.txt'
$env:TARBALL_PATH = Join-Path $Here 'app.tar.gz'
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Here 'install.ps1') *>&1 | Tee-Object -FilePath $Log
$claude = Join-Path $env:USERPROFILE '.local\bin\claude.exe'
function LoggedIn { if (-not (Test-Path $claude)) { return $false }; & $claude auth status *> $null; return ($LASTEXITCODE -eq 0) }
if ((Test-Path $claude) -and -not (LoggedIn)) {
  Write-Host "`n▶ Claude にログインします。ブラウザが開いたらログインして「Authorize」を押してください。"
  Write-Host '  コードを貼るよう表示されたら、ブラウザに出たコードをここに貼り付けて Enter を押してください。'
  & $claude auth login --claudeai
}
Add-Content -Path $Log -Value '--- Claude のログイン'
if (Test-Path $claude) { & $claude auth status 2>&1 | Select-String '"loggedIn"|subscriptionType' | ForEach-Object { Add-Content -Path $Log -Value $_.Line } }
$up = $false
try { Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3456' -TimeoutSec 5 | Out-Null; $up = $true } catch {}
if ($up -and (LoggedIn)) {
  Start-Process 'http://127.0.0.1:3456'
  Write-Host "`n✓ 終わりました。ブラウザに開いた Aldustry の画面で、作りたいサイトのことを頼んでください。" -ForegroundColor Green
} else {
  Write-Host "`n✗ うまくいきませんでした。このフォルダの TROUBLESHOOTING.txt を開いてください。" -ForegroundColor Red
}
Read-Host 'Enter で閉じます'
