$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

function Stop-NodeByScript {
  param([string]$Match)
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $_.CommandLine -and $_.CommandLine.Contains($Match)
  } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
}

Stop-NodeByScript -Match "run-cs2-lobby-agent.js"

New-Item -ItemType Directory -Force -Path (Join-Path $Root "logs") | Out-Null
Start-Process -FilePath "node.exe" -ArgumentList ".\scripts\run-cs2-lobby-agent.js" -WorkingDirectory $Root -WindowStyle Minimized | Out-Null

Write-Host "Arena X lobby agent started."
Write-Host "Watching: https://xarena.online/api/servers"
Write-Host "Logs: $Root\\logs\\lobby-agent.log"
