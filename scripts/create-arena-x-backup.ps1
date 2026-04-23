param(
  [switch]$Full,
  [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if (!$OutputDir) {
  $OutputDir = Join-Path $Root "backups"
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$mode = if ($Full) { "full" } else { "lite" }
$stage = Join-Path $OutputDir "arena-x-$mode-$timestamp"
$zip = "$stage.zip"

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
if (Test-Path $stage) {
  Remove-Item -LiteralPath $stage -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stage | Out-Null

function Copy-IfExists {
  param(
    [string]$RelativePath,
    [switch]$Directory
  )

  $source = Join-Path $Root $RelativePath
  if (!(Test-Path $source)) {
    return
  }

  $destination = Join-Path $stage $RelativePath
  $parent = Split-Path -Parent $destination
  if ($parent) {
    New-Item -ItemType Directory -Force -Path $parent | Out-Null
  }

  if ($Directory) {
    Copy-Item -LiteralPath $source -Destination $destination -Recurse -Force
  } else {
    Copy-Item -LiteralPath $source -Destination $destination -Force
  }
}

$files = @(
  ".env",
  ".env.example",
  "index.html",
  "styles.css",
  "script.js",
  "server.js",
  "package.json",
  "package-lock.json",
  "package.namecheap.json",
  "Dockerfile",
  "docker-compose.yml",
  ".dockerignore",
  "README.md",
  "ARENA_X_PROTECTION_RULES.md",
  "DEPLOY_VPS.md",
  "Caddyfile.vps"
)

foreach ($file in $files) {
  Copy-IfExists -RelativePath $file
}

$directories = @(
  "scripts",
  "data"
)

foreach ($directory in $directories) {
  Copy-IfExists -RelativePath $directory -Directory
}

if ($Full) {
  $fullDirectories = @(
    "cs2-ds",
    "steamcmd",
    "mariadb-data"
  )

  foreach ($directory in $fullDirectories) {
    Copy-IfExists -RelativePath $directory -Directory
  }
}

$restoreGuide = @"
Arena X backup: $mode
Created: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")

Lite backup includes:
- site files
- .env
- scripts
- data

Full backup also includes:
- cs2-ds
- steamcmd
- mariadb-data

Restore:
1. Extract this ZIP on the target PC.
2. If the folder path changed, edit .env:
   - CS2_START_COMMAND
   - CS2_INSTALL_DIR
   - CS2_STEAMCMD_DIR
   - WEAPONPAINTS_MYSQL if MariaDB path changed
3. Run:
   npm install
   powershell -ExecutionPolicy Bypass -File .\scripts\start-arena-x-local.ps1
4. Update router port forwarding to the new PC local IP.
"@

Set-Content -Path (Join-Path $stage "RESTORE_BACKUP.txt") -Value $restoreGuide -Encoding UTF8

Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -Force
Remove-Item -LiteralPath $stage -Recurse -Force

Write-Host "Created backup:"
Write-Host $zip
if (!$Full) {
  Write-Host "Tip: run with -Full to include cs2-ds, steamcmd, and mariadb-data."
}
