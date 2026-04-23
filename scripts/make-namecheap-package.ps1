$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Dist = Join-Path $Root "dist"
$Stage = Join-Path $Dist "arena-x-namecheap"
$Zip = Join-Path $Dist "arena-x-namecheap.zip"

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
    ".env.example",
    "README.md",
    "ARENA_X_PROTECTION_RULES.md",
    "Dockerfile",
    "docker-compose.yml",
    ".dockerignore"
)

foreach ($Item in $Items) {
    $Source = Join-Path $Root $Item
    if (Test-Path $Source) {
        Copy-Item -LiteralPath $Source -Destination $Stage
    }
}

Copy-Item -LiteralPath (Join-Path $Root "package.namecheap.json") -Destination (Join-Path $Stage "package.json")

$DataSource = Join-Path $Root "data"
if (Test-Path $DataSource) {
    Copy-Item -LiteralPath $DataSource -Destination $Stage -Recurse
}

Compress-Archive -Path (Join-Path $Stage "*") -DestinationPath $Zip -Force

Write-Host "Created $Zip"
