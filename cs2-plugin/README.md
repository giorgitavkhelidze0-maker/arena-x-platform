# Arena X CS2 Skin Bridge

This folder contains the optional CounterStrikeSharp plugin that reads skin choices from the Arena X website and applies them on the CS2 dedicated server.

## What It Does

- Polls `http://127.0.0.1:3000/api/skins/export`.
- Matches each player by SteamID64.
- Applies the chosen weapon paint kit when the player spawns.
- Uses server-side networked weapon fields, so other players on the server can see the applied weapon skin.

## Requirements

1. Metamod:Source installed on the CS2 server.
2. CounterStrikeSharp installed on the CS2 server.
3. .NET 8 SDK installed for building the plugin.
4. Arena X website/backend running on the same machine or reachable from the server.

CounterStrikeSharp is a CS2 server plugin framework built on .NET 8. Its API package is referenced by `ArenaXSkinBridge.csproj`.

## Build

From this workspace:

```powershell
dotnet build .\cs2-plugin\ArenaXSkinBridge\ArenaXSkinBridge.csproj -c Release
```

## Install

After CounterStrikeSharp is installed, copy the build output into:

```text
cs2-ds\game\csgo\addons\counterstrikesharp\plugins\ArenaXSkinBridge
```

Then restart the CS2 dedicated server.

## Notes

- If the Arena X backend is not on the same machine, set `ARENA_X_SKIN_EXPORT_URL` for the CS2 server process.
- Valve can restrict GSLT accounts/servers that offer temporary item ownership through skin plugins. Use only on your own private cafe servers and understand the risk.
- CS2 and CounterStrikeSharp update often. If a future API update renames weapon/econ fields, rebuild errors will show the exact fields that need adjustment.
