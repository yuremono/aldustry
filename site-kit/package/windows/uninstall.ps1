# Aldustry をアンインストールする（作ったサイトも消えます）。Claude Code は残します
$ans = Read-Host 'Aldustry と、作ったサイトをすべて消します。よろしければ yes と入力して Enter'
if ($ans -ne 'yes') { Write-Host 'やめました。'; Read-Host 'Enter で閉じます'; exit 0 }
$home2 = Join-Path $env:USERPROFILE '.aldustry'
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like "*$home2*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) 'Aldustry.vbs') -Force -ErrorAction SilentlyContinue
Remove-Item $home2 -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'アンインストールしました。'
Read-Host 'Enter で閉じます'
