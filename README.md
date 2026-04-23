# Arena X

Local gaming cafe site with Steam login and CS2 server creation scaffold.

## Run

```powershell
npm start
```

Open:

```text
http://localhost:3000
```

## Steam login

Steam OpenID works through:

```text
/auth/steam
/auth/steam/callback
```

For local testing the default callback is:

```text
http://localhost:3000/auth/steam/callback
```

If you deploy to a public domain, set:

```text
PUBLIC_BASE_URL=https://your-domain.ge
SESSION_SECRET=long-random-secret
STEAM_API_KEY=your-steam-web-api-key
```

`STEAM_API_KEY` is optional for login. Without it, the backend still verifies Steam identity, but profile name/avatar are shown in fallback mode.

## CS2 server creation

The site calls:

```text
POST /api/servers
```

By default this creates a safe demo server record. To start real CS2 dedicated servers, configure:

```text
CS2_START_COMMAND=
```

Supported placeholders:

```text
{mode} {map} {pc} {skin} {steamid} {serverId} {port}
{maxPlayers} {teamSize} {launchAlias}
{bots} {freeTeamSelection} {teamSelection} {voiceChat} {readyCheck}
```

Example:

```text
CS2_START_COMMAND=C:\servers\arena-x\start-cs2-server.bat {mode} {map} {serverId}
```

Real xplay.gg-style server creation also requires CS2 dedicated server files, Steam server tokens, ports, firewall rules, and a launcher script that starts/stops game instances safely.

## Hosted site + cafe PC agent

If `xarena.online` is hosted remotely but the real CS2 servers run on your Windows cafe PC, use this flow:

1. hosted website creates the lobby
2. lobby is saved as `queued`
3. local cafe PC agent polls `https://xarena.online/api/servers`
4. local cafe PC starts the real CS2 server
5. agent posts status back to the website

Required:

- the same `ADMIN_SYNC_TOKEN` on both:
  - hosted website `.env`
  - cafe PC `.env`
- `ARENA_X_REMOTE_SERVERS_URL=https://xarena.online/api/servers` on the cafe PC
- CS2 files + GSLT pool on the cafe PC

Start only the lobby agent on the cafe PC:

```powershell
.\scripts\start-arena-x-agent-only.ps1
```

Install the lobby agent to auto-start on Windows login:

```powershell
.\scripts\install-arena-x-agent-task.ps1
```

Remove the auto-start task:

```powershell
.\scripts\remove-arena-x-agent-task.ps1
```

Important logs:

```text
logs\lobby-agent.log
logs\cs2-launcher.log
```
