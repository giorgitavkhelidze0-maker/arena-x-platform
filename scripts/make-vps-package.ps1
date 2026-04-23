$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Dist = Join-Path $Root "dist"
$Stage = Join-Path $Dist "arena-x-vps"
$Zip = Join-Path $Dist "arena-x-vps.zip"

if (Test-Path $Stage) {
    Remove-Item -LiteralPath $Stage -Recurse -Force
}

if (Test-Path $Zip) {
    Remove-Item -LiteralPath $Zip -Force
}

New-Item -ItemType Directory -Path $Stage | Out-Null

$Items = @(
    "index.html",
    "styles.css",
    "script.js",
    "server.js",
    "package.json",
    "package-lock.json",
    ".env.example",
    "README.md",
    "DEPLOY_VPS.md",
    "Caddyfile.vps"
)

foreach ($Item in $Items) {
    $Source = Join-Path $Root $Item
    if (Test-Path $Source) {
        Copy-Item -LiteralPath $Source -Destination $Stage
    }
}

$DataSource = Join-Path $Root "data"
if (Test-Path $DataSource) {
    Copy-Item -LiteralPath $DataSource -Destination $Stage -Recurse
}

Compress-Archive -Path (Join-Path $Stage "*") -DestinationPath $Zip -Force

Write-Host "Created $Zip"
