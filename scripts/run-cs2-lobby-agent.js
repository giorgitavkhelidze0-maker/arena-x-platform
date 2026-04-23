const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const logsDir = path.join(root, "logs");
const agentLogPath = path.join(logsDir, "lobby-agent.log");

const log = (message) => {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    fs.mkdirSync(logsDir, { recursive: true });
    fs.appendFileSync(agentLogPath, `${line}\n`);
  } catch {
    // Logging must never block lobby creation.
  }
};

const loadEnvFile = () => {
  const envPath = path.join(root, ".env");
  let content = "";

  try {
    content = fs.readFileSync(envPath, "utf8");
  } catch {
    return;
  }

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^"|"$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
};

loadEnvFile();

const remoteServersUrl = process.env.ARENA_X_REMOTE_SERVERS_URL || "https://xarena.online/api/servers";
const remoteBaseUrl = remoteServersUrl.replace(/\/api\/servers(?:\?.*)?$/, "");
const pollMs = Number(process.env.ARENA_X_LOBBY_AGENT_POLL_MS || 5000);
const skinSyncMs = Number(process.env.ARENA_X_SKIN_SYNC_MS || 5000);
const retryCooldownMs = Number(process.env.ARENA_X_LOBBY_AGENT_RETRY_COOLDOWN_MS || 30000);
const activeServers = new Map();
const lastLaunchAttemptAt = new Map();
let lastSkinSyncAt = 0;

const syncRemoteSkins = () => {
  const now = Date.now();
  if (now - lastSkinSyncAt < skinSyncMs) {
    return;
  }

  lastSkinSyncAt = now;
  const script = path.join(root, "scripts", "sync-remote-skins.ps1");

  try {
    const child = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script], {
      cwd: root,
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.unref();
  } catch (error) {
    const message = error.stderr?.toString().trim() || error.message;
    console.warn(`Skin sync failed: ${message}`);
  }
};

const stopPort = (port) => {
  const script = [
    "$port = [int]$args[0]",
    "$pidList = @()",
    "Get-NetUDPEndpoint -LocalPort $port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }",
    "Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }",
    "$pidList | Sort-Object -Unique | ForEach-Object {",
    "  Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue",
    "}",
  ].join("\n");

  try {
    execFileSync("powershell.exe", ["-NoProfile", "-Command", script, String(port)], { stdio: "ignore" });
  } catch (error) {
    console.warn(`Could not stop CS2 server on port ${port}: ${error.message}`);
  }
};

const portIsBusy = (port) => {
  try {
    const output = execFileSync("powershell.exe", ["-NoProfile", "-Command", "netstat -ano"], {
      encoding: "utf8",
      windowsHide: true,
    });
    return output.split(/\r?\n/).some((line) => {
      const normalized = line.trim().replace(/\s+/g, " ");
      return normalized.includes(`:${port} `) && /^(UDP|TCP)\s/i.test(normalized);
    });
  } catch {
    return false;
  }
};

const postServerStatus = async (server, status, extra = {}) => {
  if (!process.env.ADMIN_SYNC_TOKEN) return;

  try {
    await fetch(`${remoteBaseUrl}/api/agent/lobbies/${encodeURIComponent(server.id)}/status`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-arena-sync-token": process.env.ADMIN_SYNC_TOKEN,
      },
      body: JSON.stringify({
        status,
        connect: server.connect,
        ...extra,
      }),
    });
  } catch (error) {
    console.warn(`Could not update lobby ${server.id} status: ${error.message}`);
  }
};

const startServer = (server) => {
  const lastAttempt = lastLaunchAttemptAt.get(server.id) || 0;
  if (Date.now() - lastAttempt < retryCooldownMs) {
    return;
  }

  if (!["queued", "starting", "failed", "provisioning"].includes(String(server.status || "").toLowerCase())) {
    if (portIsBusy(Number(server.port))) {
      activeServers.set(server.id, Number(server.port));
    }
    return;
  }

  if (portIsBusy(Number(server.port))) {
    log(`CS2 server for lobby ${server.id} already has a process on port ${server.port}`);
    activeServers.set(server.id, Number(server.port));
    postServerStatus(server, "running");
    return;
  }

  const script = path.join(root, "scripts", "start-cs2-server.ps1");
  const args = [
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    script,
    "-Mode",
    server.mode || "5v5",
    "-Map",
    server.map || "Mirage",
    "-Pc",
    server.pc || "PC 01",
    "-ServerId",
    server.id,
    "-Port",
    String(server.port || 27015),
    "-Bots",
    String(Boolean(server.settings?.bots)),
    "-TeamSelection",
    server.settings?.teamSelection || "Knife round",
    "-FreeTeamSelection",
    String(server.settings?.freeTeamSelection !== false),
    "-VoiceChat",
    server.settings?.voiceChat || "Allies hear allies",
    "-ReadyCheck",
    String(server.settings?.readyCheck !== false),
    "-MaxPlayers",
    String(server.maxPlayers || server.settings?.maxPlayers || 10),
    "-TeamSize",
    String(server.teamSize || server.settings?.teamSize || 5),
    "-LaunchAlias",
    server.launchAlias || server.settings?.launchAlias || "competitive",
  ];

  if (server.ownerSteamId) {
    args.splice(args.indexOf("-ServerId"), 0, "-SteamId", server.ownerSteamId);
  }

  log(`Starting CS2 server for lobby ${server.id} on port ${server.port}`);
  lastLaunchAttemptAt.set(server.id, Date.now());
  postServerStatus(server, "starting");
  const child = spawn("powershell.exe", args, {
    cwd: root,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  activeServers.set(server.id, Number(server.port));

  setTimeout(() => {
    const status = portIsBusy(Number(server.port)) ? "running" : "failed";
    postServerStatus(server, status);
    log(`Lobby ${server.id} port ${server.port} status: ${status}`);
    if (status !== "running") {
      activeServers.delete(server.id);
    }
  }, 45000);
};

const poll = async () => {
  const response = await fetch(remoteServersUrl);
  if (!response.ok) {
    throw new Error(`Remote servers request failed: ${response.status}`);
  }

  const payload = await response.json();
  const servers = Array.isArray(payload.servers) ? payload.servers : [];
  if (servers.length) {
    log(`Remote lobbies: ${servers.map((server) => `${server.id}:${server.port}`).join(", ")}`);
  }
  const remoteIds = new Set(servers.map((server) => server.id));

  for (const server of servers) {
    if (!server.id || !server.port || activeServers.has(server.id)) {
      continue;
    }
    startServer(server);
  }

  for (const [serverId, port] of activeServers.entries()) {
    if (!remoteIds.has(serverId)) {
      log(`Stopping CS2 server for deleted lobby ${serverId} on port ${port}`);
      stopPort(port);
      activeServers.delete(serverId);
      lastLaunchAttemptAt.delete(serverId);
    }
  }
};

const loop = async () => {
  try {
    syncRemoteSkins();
    await poll();
  } catch (error) {
    console.warn(error.message);
  } finally {
    setTimeout(loop, pollMs);
  }
};

log(`Arena X lobby agent watching ${remoteServersUrl}`);
loop();
