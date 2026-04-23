param(
  [string]$SteamCmdDir = "C:\Users\Georgee\Documents\New project 3\steamcmd",
  [string]$InstallDir = "C:\Users\Georgee\Documents\New project 3\cs2-ds"
)

$ErrorActionPreference = "Stop"

Write-Host "Arena X CS2 setup"
Write-Host "SteamCMD: $SteamCmdDir"
Write-Host "CS2 install: $InstallDir"

New-Item -ItemType Directory -Force -Path $SteamCmdDir | Out-Null
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

$steamCmdExe = Join-Path $SteamCmdDir "steamcmd.exe"
$zipPath = Join-Path $SteamCmdDir "steamcmd.zip"

if (!(Test-Path $steamCmdExe)) {
  Write-Host "Downloading SteamCMD..."
  Invoke-WebRequest -Uri "https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip" -OutFile $zipPath
  Expand-Archive -Path $zipPath -DestinationPath $SteamCmdDir -Force
}

Write-Host "Installing or updating CS2 dedicated server files. This is around 60GB."
& $steamCmdExe +force_install_dir $InstallDir +login anonymous +app_update 730 validate +quit

$cs2Exe = Join-Path $InstallDir "game\bin\win64\cs2.exe"
if (!(Test-Path $cs2Exe)) {
  throw "CS2 executable was not found after install: $cs2Exe"
}

Write-Host "CS2 dedicated server files are ready."
Write-Host "Next: put your GSLT token in .env as CS2_GSLT."
