$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

Write-Host "Arena X lobby agent is starting."
Write-Host "Leave this window open while the cafe is open."
node .\scripts\run-cs2-lobby-agent.js
