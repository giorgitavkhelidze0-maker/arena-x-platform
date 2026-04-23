$ErrorActionPreference = "SilentlyContinue"

$taskName = "Arena X Local Backend"
Stop-ScheduledTask -TaskName $taskName
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
Write-Host "Removed: $taskName"
