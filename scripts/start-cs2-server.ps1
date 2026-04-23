param(
  [string]$Mode = "5v5",
  [string]$Map = "Mirage",
  [string]$Pc = "PC 01",
  [string]$SteamId = "",
  [string]$ServerId = "arena-local",
  [int]$Port = 27015,
  [string]$Bots = "false",
  [string]$TeamSelection = "Knife round",
  [string]$FreeTeamSelection = "true",
  [string]$VoiceChat = "Allies hear allies",
  [string]$ReadyCheck = "true",
  [int]$MaxPlayers = 10,
  [int]$TeamSize = 5,
  [string]$LaunchAlias = ""
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$LogsDir = Join-Path $Root "logs"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null
$LogPath = Join-Path $LogsDir ("cs2-launcher-{0}.log" -f $Port)

function Write-LaunchLog {
  param([string]$Message)
  Add-Content -Path $LogPath -Value ("[{0}] {1}" -f (Get-Date).ToString("s"), $Message)
}

function Convert-ToBool {
  param([string]$Value)
  return @("1", "true", "yes", "ok", "on") -contains $Value.ToLowerInvariant()
}

function Resolve-LaunchProfile {
  param([string]$Alias)

  switch ($Alias.ToLowerInvariant()) {
    "deathmatch" {
      return @{
        GameType = 1
        GameMode = 2
        BaseCfg = "gamemode_deathmatch.cfg"
      }
    }
    "wingman" {
      return @{
        GameType = 0
        GameMode = 2
        BaseCfg = "gamemode_competitive2v2.cfg"
      }
    }
    default {
      return @{
        GameType = 0
        GameMode = 1
        BaseCfg = "gamemode_competitive.cfg"
      }
    }
  }
}

$EnvPath = Join-Path $Root ".env"

Write-LaunchLog "Launcher started for server $ServerId on port $Port"

if (Test-Path $EnvPath) {
  Get-Content $EnvPath | ForEach-Object {
    $line = $_.Trim()
    if (!$line -or $line.StartsWith("#") -or !$line.Contains("=")) {
      return
    }

    $parts = $line.Split("=", 2)
    [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim().Trim('"'), "Process")
  }
}

$InstallDir = $env:CS2_INSTALL_DIR
if (!$InstallDir) {
  $InstallDir = Join-Path $Root "cs2-ds"
}

$Gslt = $env:CS2_GSLT
$GsltPool = @()
if ($env:CS2_GSLT_POOL) {
  $GsltPool = $env:CS2_GSLT_POOL.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ }
}

if ($GsltPool.Count -gt 0) {
  $PortStart = 27015
  if ($env:CS2_SERVER_PORT_START) {
    $PortStart = [int]$env:CS2_SERVER_PORT_START
  }

  $TokenIndex = [Math]::Max(0, $Port - $PortStart)
  if ($TokenIndex -lt $GsltPool.Count) {
    $Gslt = $GsltPool[$TokenIndex]
  }
}

if (!$Gslt -or $Gslt -eq "PUT_YOUR_STEAM_GAME_SERVER_LOGIN_TOKEN_HERE") {
  Write-LaunchLog "Missing CS2_GSLT for port $Port"
  throw "CS2_GSLT is missing. Create a token at https://steamcommunity.com/dev/managegameservers using app ID 730, then put it in .env."
}

$Cs2Exe = Join-Path $InstallDir "game\bin\win64\cs2.exe"
if (!(Test-Path $Cs2Exe)) {
  Write-LaunchLog "cs2.exe not found at $Cs2Exe"
  throw "CS2 server executable not found: $Cs2Exe. Run scripts\setup-cs2-server.ps1 first."
}

if (!$env:ARENA_X_SKIN_EXPORT_URL) {
  $env:ARENA_X_SKIN_EXPORT_URL = "http://127.0.0.1:3000/api/skins/export"
}

$MariaDbExe = "C:\Program Files\MariaDB 12.2\bin\mariadbd.exe"
$MariaDbData = Join-Path $Root "mariadb-data"
if ((Test-Path $MariaDbExe) -and (Test-Path $MariaDbData) -and !(Get-Process mariadbd,mysqld -ErrorAction SilentlyContinue)) {
  Write-Host "Starting MariaDB for WeaponPaints"
  $mariaArgs = @("--datadir=$MariaDbData", "--port=3306", "--bind-address=127.0.0.1", "--console")
  Start-Process -FilePath $MariaDbExe -ArgumentList $mariaArgs -WorkingDirectory $MariaDbData -WindowStyle Minimized | Out-Null
  Start-Sleep -Seconds 3
}

$SkinSyncScript = Join-Path $Root "scripts\sync-remote-skins.ps1"
if (Test-Path $SkinSyncScript) {
  try {
    & powershell.exe -ExecutionPolicy Bypass -File $SkinSyncScript
  } catch {
    Write-Warning "Could not sync remote skin selections: $($_.Exception.Message)"
  }
}

$mapName = switch -Regex ($Map) {
  "Inferno" { "de_inferno"; break }
  "Dust" { "de_dust2"; break }
  "Nuke" { "de_nuke"; break }
  "Ancient" { "de_ancient"; break }
  "Anubis" { "de_anubis"; break }
  "Vertigo" { "de_vertigo"; break }
  "Cache" { "de_cache"; break }
  "Train" { "de_train"; break }
  "Overpass" { "de_overpass"; break }
  default { "de_mirage" }
}

$alias = if ($LaunchAlias) { $LaunchAlias } else { switch -Regex ($Mode) {
  "Deathmatch|DM" { "deathmatch"; break }
  "2x2|2v2|Wingman|Duel|Duels" { "wingman"; break }
  "5v5|Competitive|Retake|Execute|Aim|AWP|Pistol|Surf|Bhop|KZ|1v1|Arena FFA|Prefire|Pracc|Only HS" { "competitive"; break }
  default { "competitive" }
} }

$launchProfile = Resolve-LaunchProfile $alias
$gameType = $launchProfile.GameType
$gameMode = $launchProfile.GameMode
$baseCfg = $launchProfile.BaseCfg

$StdoutPath = Join-Path $LogsDir ("cs2-launcher-{0}.stdout.log" -f $Port)
$StderrPath = Join-Path $LogsDir ("cs2-launcher-{0}.stderr.log" -f $Port)

$args = @(
  "-console",
  "-dedicated",
  "-usercon",
  "-ip", "0.0.0.0",
  "-port", "$Port",
  "-maxplayers_override", "$MaxPlayers",
  "-condebug",
  "+hostport", "$Port",
  "+sv_setsteamaccount", $Gslt,
  "+hostname", "Arena X $Mode $Pc",
  "+sv_lan", "0",
  "+sv_hibernate_when_empty", "0",
  "+sv_visiblemaxplayers", "$MaxPlayers",
  "+game_type", "$gameType",
  "+game_mode", "$gameMode",
  "+exec", "arena_x_server.cfg",
  "+map", $mapName
)

Write-Host "Starting Arena X CS2 server"
Write-Host "Mode: $Mode"
Write-Host "Map: $mapName"
Write-Host "PC: $Pc"
Write-Host "Port: $Port"
Write-LaunchLog "Launching mode=$Mode map=$mapName port=$Port alias=$alias gameType=$gameType gameMode=$gameMode baseCfg=$baseCfg maxPlayers=$MaxPlayers teamSize=$TeamSize"

$CfgDir = Join-Path $InstallDir "game\csgo\cfg"
New-Item -ItemType Directory -Force -Path $CfgDir | Out-Null
$CfgPath = Join-Path $CfgDir "arena_x_server.cfg"

$botsEnabled = Convert-ToBool $Bots
$freeTeamsEnabled = Convert-ToBool $FreeTeamSelection
$botQuota = if ($botsEnabled) { "$MaxPlayers" } else { "0" }
$autoBalance = if ($freeTeamsEnabled) { "0" } else { "1" }
$limitTeams = if ($freeTeamsEnabled) { "0" } else { "1" }
$allTalk = if ($VoiceChat -eq "All talk") { "1" } else { "0" }
$voiceEnable = if ($VoiceChat -eq "Muted") { "0" } else { "1" }
$warmupTime = if ($TeamSelection -eq "Knife round") { "60" } else { "15" }

@(
  "exec $baseCfg",
  'hostname "Arena X"',
  'sv_lan 0',
  'sv_cheats 0',
  'sv_pure 0',
  'sv_hibernate_when_empty 0',
  'sv_timeout 65',
  "game_type $gameType",
  "game_mode $gameMode",
  "sv_visiblemaxplayers $MaxPlayers",
  "bot_quota $botQuota",
  ('bot_quota_mode ' + $(if ($botsEnabled) { 'fill' } else { 'normal' })),
  "mp_autoteambalance $autoBalance",
  "mp_limitteams $limitTeams",
  "sv_alltalk $allTalk",
  "sv_voiceenable $voiceEnable",
  "mp_warmuptime $warmupTime",
  "mp_maxrounds 24",
  'sv_tags "arena-x,cafe,practice"',
  'sv_allow_votes 1'
) | Set-Content -Path $CfgPath -Encoding ASCII

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $Cs2Exe
$psi.WorkingDirectory = (Join-Path $InstallDir "game")
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$psi.Arguments = (($args | ForEach-Object {
  if ($_ -match '\s') { '"{0}"' -f ($_ -replace '"', '\"') } else { $_ }
}) -join ' ')

$process = New-Object System.Diagnostics.Process
$process.StartInfo = $psi
[void]$process.Start()

Write-Host "Started process id: $($process.Id)"
Write-Host "Connect from cafe PCs with: connect 192.168.1.7:$Port"
Write-Host "Connect from internet with: connect $($env:CS2_CONNECT_HOST):$Port"
Write-LaunchLog "Started cs2.exe process id $($process.Id)"
