param(
  [string]$BuildConfig = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root "cs2-plugin\ArenaXSkinBridge\ArenaXSkinBridge.csproj"
$output = Join-Path $root "cs2-plugin\ArenaXSkinBridge\bin\$BuildConfig\net8.0"
$target = Join-Path $root "cs2-ds\game\csgo\addons\counterstrikesharp\plugins\ArenaXSkinBridge"

if (-not (Test-Path $project)) {
  throw "Arena X Skin Bridge project was not found: $project"
}

dotnet build $project -c $BuildConfig

if (-not (Test-Path $target)) {
  New-Item -ItemType Directory -Path $target | Out-Null
}

Copy-Item -Path (Join-Path $output "ArenaXSkinBridge.dll") -Destination $target -Force
Copy-Item -Path (Join-Path $output "ArenaXSkinBridge.pdb") -Destination $target -Force -ErrorAction SilentlyContinue

Write-Host "Arena X Skin Bridge installed to $target"
Write-Host "Restart the CS2 server after installing Metamod + CounterStrikeSharp."
