$ErrorActionPreference = "SilentlyContinue"

$taskName = "Arena X Lobby Agent"
Stop-ScheduledTask -TaskName $taskName
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
Write-Host "Removed: $taskName"
