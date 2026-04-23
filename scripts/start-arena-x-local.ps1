$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

function Stop-PortProcess {
  param([int]$Port)
  $pidList = @()
  Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }
  Get-NetUDPEndpoint -LocalPort $Port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }
  $pidList | Sort-Object -Unique | ForEach-Object {
    Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
  }
}

Stop-PortProcess -Port 3000

Start-Process -FilePath "node.exe" -ArgumentList "server.js" -WorkingDirectory $Root -WindowStyle Minimized | Out-Null
Start-Sleep -Seconds 2
Start-Process -FilePath "node.exe" -ArgumentList ".\scripts\run-cs2-lobby-agent.js" -WorkingDirectory $Root -WindowStyle Minimized | Out-Null

Write-Host "Arena X backend and lobby agent started."
