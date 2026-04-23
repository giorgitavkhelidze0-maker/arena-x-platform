const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFileSync, spawn, spawnSync } = require("node:child_process");

let mysql = null;
try {
  mysql = require("mysql2/promise");
} catch {
  mysql = null;
}

const root = __dirname;

const loadEnvFile = () => {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separator = trimmed.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value.replace(/^"|"$/g, "");
    }
  }
};

loadEnvFile();

const port = Number(process.env.PORT || 3000);
const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, "");
const primaryDomainUrl = (process.env.PRIMARY_DOMAIN_URL || "https://xarena.online").replace(/\/$/, "");
const sessionSecret = process.env.SESSION_SECRET || "arena-x-local-dev-secret";
const adminSyncToken = process.env.ADMIN_SYNC_TOKEN || "";
const steamApiKey = process.env.STEAM_API_KEY || "";
const cs2StartCommand = process.env.CS2_START_COMMAND || "";
const cs2ConnectHost = process.env.CS2_CONNECT_HOST || process.env.CS2_PUBLIC_HOST || "94.43.78.52";
const cs2InstallDir = process.env.CS2_INSTALL_DIR || path.join(root, "cs2-ds");
const cs2ServerPortStart = Number(process.env.CS2_SERVER_PORT_START || 27015);
const cs2ServerPortEnd = Number(process.env.CS2_SERVER_PORT_END || 27024);
const cs2GsltPool = (process.env.CS2_GSLT_POOL || "")
  .split(",")
  .map((token) => token.trim())
  .filter(Boolean);
const cs2MaxServers = Number(process.env.CS2_MAX_SERVERS || cs2GsltPool.length || 1);
const enableInventorySkinPlugin = process.env.ENABLE_INVENTORY_SKIN_PLUGIN !== "false";
const weaponPaintsMysql = process.env.WEAPONPAINTS_MYSQL || "";
const weaponPaintsDb = {
  host: process.env.WEAPONPAINTS_DB_HOST || "127.0.0.1",
  port: process.env.WEAPONPAINTS_DB_PORT || "3306",
  user: process.env.WEAPONPAINTS_DB_USER || "",
  password: process.env.WEAPONPAINTS_DB_PASSWORD || "",
  name: process.env.WEAPONPAINTS_DB_NAME || "",
};

const sessions = new Map();
const servers = [];
const skinSelections = new Map();
const users = new Map();
const dataDir = path.join(root, "data");
const logsDir = path.join(root, "logs");
const launcherLogPath = path.join(logsDir, "cs2-launcher.log");
const skinStorePath = path.join(dataDir, "skin-selections.json");
const serverStorePath = path.join(dataDir, "servers.json");
const userStorePath = path.join(dataDir, "users.json");

const supportedRegions = [
  { id: "ge-tbilisi", name: "Georgia / Tbilisi", label: "GE Tbilisi - 8 ms", ping: 8, default: true, visible: true },
  { id: "europe", name: "Europe", label: "Europe - 38 ms", ping: 38, default: false, visible: true },
  { id: "turkey", name: "Turkey", label: "Turkey - 24 ms", ping: 24, default: false, visible: true },
  { id: "germany", name: "Germany", label: "Germany - 52 ms", ping: 52, default: false, visible: true },
  { id: "poland", name: "Poland", label: "Poland - 48 ms", ping: 48, default: false, visible: true },
];

const supportedModes = [
  "5v5",
  "2v2",
  "Duels",
  "Deathmatch",
  "Retake",
  "Execute",
  "Aim",
  "AWP",
  "Pistol",
  "Pistol DM",
  "Pistol Retake",
  "Only HS",
  "Prefire",
  "Pracc",
  "Surf",
  "Bhop",
  "KZ",
  "1v1",
  "Arena FFA",
];

const supportedMaps = [
  "Mirage",
  "Dust II",
  "Inferno",
  "Nuke",
  "Ancient",
  "Anubis",
  "Vertigo",
  "Cache",
  "Train",
  "Overpass",
];

const freePlanModes = new Set(["5v5", "2v2", "Retake", "Deathmatch"]);
const serverLifecycleStates = ["queued", "provisioning", "starting", "running", "stopped", "failed"];

const modeConfigs = {
  "5v5": {
    settingsMode: "competitive",
    launchAlias: "competitive",
    teamSize: 5,
    maxPlayers: 10,
    maps: supportedMaps,
    defaultMap: "Mirage",
  },
  "2v2": {
    settingsMode: "2x2",
    launchAlias: "wingman",
    teamSize: 2,
    maxPlayers: 4,
    maps: ["Inferno", "Nuke", "Vertigo", "Overpass"],
    defaultMap: "Nuke",
  },
  "Duels": {
    settingsMode: "duels",
    launchAlias: "wingman",
    teamSize: 1,
    maxPlayers: 2,
    maps: ["Mirage", "Dust II", "Nuke", "Overpass"],
    defaultMap: "Mirage",
  },
  "1v1": {
    settingsMode: "1v1",
    launchAlias: "wingman",
    teamSize: 1,
    maxPlayers: 2,
    maps: ["Mirage", "Dust II", "Nuke", "Overpass"],
    defaultMap: "Mirage",
  },
  "Deathmatch": {
    settingsMode: "deathmatch",
    launchAlias: "deathmatch",
    teamSize: 8,
    maxPlayers: 16,
    maps: supportedMaps,
    defaultMap: "Dust II",
  },
  "Retake": { settingsMode: "retake", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Execute": { settingsMode: "execute", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Aim": { settingsMode: "aim", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: ["Mirage", "Dust II", "Nuke", "Cache"], defaultMap: "Mirage" },
  "AWP": { settingsMode: "awp", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: ["Mirage", "Dust II", "Nuke", "Cache"], defaultMap: "Mirage" },
  "Pistol": { settingsMode: "pistol", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Pistol DM": { settingsMode: "pistol dm", launchAlias: "deathmatch", teamSize: 8, maxPlayers: 16, maps: supportedMaps, defaultMap: "Dust II" },
  "Pistol Retake": { settingsMode: "pistol retake", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Only HS": { settingsMode: "only hs", launchAlias: "deathmatch", teamSize: 8, maxPlayers: 16, maps: supportedMaps, defaultMap: "Dust II" },
  "Prefire": { settingsMode: "prefire", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Pracc": { settingsMode: "pracc", launchAlias: "competitive", teamSize: 5, maxPlayers: 10, maps: supportedMaps, defaultMap: "Mirage" },
  "Surf": { settingsMode: "surf", launchAlias: "competitive", teamSize: 8, maxPlayers: 16, maps: ["Mirage", "Nuke", "Vertigo"], defaultMap: "Vertigo" },
  "Bhop": { settingsMode: "bhop", launchAlias: "competitive", teamSize: 8, maxPlayers: 16, maps: ["Mirage", "Nuke", "Vertigo"], defaultMap: "Vertigo" },
  "KZ": { settingsMode: "kz", launchAlias: "competitive", teamSize: 8, maxPlayers: 16, maps: ["Mirage", "Nuke", "Vertigo"], defaultMap: "Vertigo" },
  "Arena FFA": { settingsMode: "arena ffa", launchAlias: "deathmatch", teamSize: 8, maxPlayers: 16, maps: supportedMaps, defaultMap: "Dust II" },
};

const skinPaintKits = {
  "Neon Rider": 707,
  "Fire Serpent": 180,
  "Printstream": 962,
  "Asiimov": 279,
  "Dragon Lore": 344,
  "Fade": 38,
  "Marble Fade": 413,
  "Doppler": 415,
  "Pandora's Box": 10037,
  "Vice": 10048,
  "Kill Confirmed": 504,
  "Bullet Queen": 957,
  "Blood in the Water": 222,
  "Howl": 309,
  "Vulcan": 302,
  "Blaze": 37,
  "Tiger Tooth": 409,
  "Case Hardened": 44,
  "Crimson Web": 12,
  "Lore": 558,
  "Slaughter": 59,
  "The Empress": 675,
  "Bloodsport": 639,
  "Redline": 282,
  "Wild Lotus": 724,
  "Desert Hydra": 819,
  "Medusa": 446,
  "Containment Breach": 887,
  "Neo-Noir": 803,
  "Code Red": 711,
  "Golden Koi": 185,
  "Temukau": 1228,
  "Hot Rod": 445,
  "Superconductor": 10018,
  "Hedge Maze": 10038,
  "Slingshot": 10073,
  "Nocts": 10076,
};

const skinPaintKitByWeapon = {
  "Knife:Marble Fade": 413,
  "Knife:Fade": 38,
  "Knife:Doppler": 417,
  "Knife:Tiger Tooth": 409,
  "Knife:Crimson Web": 12,
  "Knife:Lore": 558,
  "Knife:Slaughter": 59,
  "Knife:Bayonet Lore": 558,
  "Knife:Flip Doppler": 417,
  "Knife:Gut Marble Fade": 413,
  "Knife:Falchion Slaughter": 59,
  "Knife:Bowie Lore": 558,
  "Knife:Paracord Fade": 38,
  "Knife:Survival Case Hardened": 44,
  "Knife:Ursus Tiger Tooth": 409,
  "Knife:Navaja Crimson Web": 12,
  "Knife:Stiletto Doppler": 417,
  "Knife:Talon Fade": 38,
  "Knife:Skeleton Slaughter": 59,
  "Gloves:Pandora's Box": 10037,
  "Gloves:Vice": 10048,
  "Gloves:Superconductor": 10018,
  "Gloves:Hedge Maze": 10038,
  "Gloves:Slingshot": 10073,
  "AK-47:Fire Serpent": 180,
  "AK-47:Neon Rider": 707,
  "AK-47:Vulcan": 302,
  "AK-47:The Empress": 675,
  "AK-47:Bloodsport": 639,
  "AK-47:Redline": 282,
  "AK-47:Wild Lotus": 724,
  "AK-47:Case Hardened": 44,
  "M4A1-S:Printstream": 984,
  "M4A1-S:Fade": 1177,
  "M4A1-S:Hot Rod": 445,
  "M4A1-S:Hyper Beast": 430,
  "M4A4:Howl": 309,
  "M4A4:Asiimov": 255,
  "M4A4:Temukau": 1228,
  "M4A4:Neo-Noir": 695,
  "AWP:Dragon Lore": 344,
  "AWP:Asiimov": 279,
  "AWP:Hyper Beast": 475,
  "AWP:Desert Hydra": 819,
  "AWP:Medusa": 446,
  "AWP:Containment Breach": 887,
  "SSG 08:Blood in the Water": 222,
  "Desert Eagle:Printstream": 962,
  "Desert Eagle:Blaze": 37,
  "Desert Eagle:Code Red": 711,
  "Desert Eagle:Golden Koi": 185,
  "USP-S:Kill Confirmed": 504,
  "Glock-18:Bullet Queen": 957,
  "FAMAS:Commemoration": 919,
};

const weaponClassnames = {
  "AK-47": "weapon_ak47",
  "M4A1-S": "weapon_m4a1_silencer",
  "M4A4": "weapon_m4a1",
  "AWP": "weapon_awp",
  "SSG 08": "weapon_ssg08",
  "Desert Eagle": "weapon_deagle",
  "USP-S": "weapon_usp_silencer",
  "Glock-18": "weapon_glock",
  "Galil AR": "weapon_galilar",
  "FAMAS": "weapon_famas",
  "MP9": "weapon_mp9",
  "Knife": "weapon_knife",
  "Gloves": "wearable_gloves",
};

const weaponDefIndexes = {
  "AK-47": 7,
  "M4A1-S": 60,
  "M4A4": 16,
  "AWP": 9,
  "SSG 08": 40,
  "Desert Eagle": 1,
  "USP-S": 61,
  "Glock-18": 4,
  "Galil AR": 13,
  "FAMAS": 10,
  "MP9": 34,
  Knife: 515,
  Gloves: 5030,
};

const weaponPaintKnifeClassnames = {
  "Marble Fade": "weapon_knife_butterfly",
  "Fade": "weapon_knife_karambit",
  "Doppler": "weapon_knife_m9_bayonet",
  "Tiger Tooth": "weapon_knife_tactical",
  "Crimson Web": "weapon_knife_push",
  "Lore": "weapon_bayonet",
  "Slaughter": "weapon_knife_flip",
  "Case Hardened": "weapon_knife",
  "Bayonet Lore": "weapon_bayonet",
  "Flip Doppler": "weapon_knife_flip",
  "Gut Marble Fade": "weapon_knife_gut",
  "Falchion Slaughter": "weapon_knife_falchion",
  "Bowie Lore": "weapon_knife_survival_bowie",
  "Paracord Fade": "weapon_knife_cord",
  "Survival Case Hardened": "weapon_knife_canis",
  "Ursus Tiger Tooth": "weapon_knife_ursus",
  "Navaja Crimson Web": "weapon_knife_gypsy_jackknife",
  "Stiletto Doppler": "weapon_knife_stiletto",
  "Talon Fade": "weapon_knife_widowmaker",
  "Skeleton Slaughter": "weapon_knife_skeleton",
};

const weaponPaintKnifeDefIndexes = {
  weapon_bayonet: 500,
  weapon_knife: 506,
  weapon_knife_css: 503,
  weapon_knife_flip: 505,
  weapon_knife_gut: 506,
  weapon_knife_karambit: 507,
  weapon_knife_m9_bayonet: 508,
  weapon_knife_tactical: 509,
  weapon_knife_falchion: 512,
  weapon_knife_survival_bowie: 514,
  weapon_knife_butterfly: 515,
  weapon_knife_push: 516,
  weapon_knife_cord: 517,
  weapon_knife_canis: 518,
  weapon_knife_ursus: 519,
  weapon_knife_gypsy_jackknife: 520,
  weapon_knife_outdoor: 521,
  weapon_knife_stiletto: 522,
  weapon_knife_widowmaker: 523,
  weapon_knife_skeleton: 525,
};

const weaponPaintTeams = [0, 2, 3];
const weaponPaintKnifeDefIndexList = Object.values(weaponPaintKnifeDefIndexes).filter((value, index, list) => list.indexOf(value) === index);

const agentModels = {
  "Cmdr. Mae": { team: "ct", model: "characters/models/ctm_fbi/ctm_fbi_variantf.vmdl" },
  "Special Agent Ava": { team: "ct", model: "characters/models/ctm_fbi/ctm_fbi_variantb.vmdl" },
  "Sir Bloody Miami Darryl": { team: "t", model: "characters/models/tm_professional/tm_professional_varf5.vmdl" },
  "The Elite Mr. Muhlik": { team: "t", model: "characters/models/tm_leet/tm_leet_variantg.vmdl" },
};

const musicKitIds = {
  "High Noon": 7,
  "EZ4ENCE": 39,
  "The Verkkars": 61,
  "Nightmode": 15,
};

const skinKey = (weapon, name) => `${weapon}:${name}`;

const getSkinClassname = (weapon, name, classname) => {
  if (weapon === "Agent") {
    return agentModels[name]?.model || classname || "";
  }

  if (weapon === "Music Kit") {
    return classname || `music_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
  }

  if (weapon === "Knife") {
    const requestedKnife = String(classname || "");
    if (weaponPaintKnifeDefIndexes[requestedKnife]) {
      return requestedKnife;
    }
    return weaponPaintKnifeClassnames[name] || "weapon_knife_butterfly";
  }

  if (classname && classname !== "weapon_knife") {
    return classname;
  }

  return weaponClassnames[weapon] || classname || "";
};

const enrichSkinSelection = (input = {}) => {
  const weapon = String(input.weapon || "AK-47").slice(0, 32);
  const name = String(input.name || "Neon Rider").slice(0, 48);
  const precisePaintKit = skinPaintKitByWeapon[skinKey(weapon, name)];
  const classnameLimit = weapon === "Agent" ? 128 : 64;
  const selection = {
    weapon,
    name,
    classname: String(getSkinClassname(weapon, name, input.classname)).slice(0, classnameLimit),
    paintKit: Number(precisePaintKit || input.paintKit || musicKitIds[name] || skinPaintKits[name] || 0),
    seed: Number(input.seed || 0),
    wear: Number(input.wear || 0.0001),
    statTrak: Number(input.statTrak || -1),
    updatedAt: new Date().toISOString(),
  };
  if (weapon === "Agent" && agentModels[name]?.team) {
    selection.team = agentModels[name].team;
  }
  selection.defIndex = getWeaponPaintDefIndex(selection) || 0;
  return selection;
};

const validateSkinSelection = (skin) => {
  if (!skin || !skin.weapon) {
    const error = new Error("Invalid skin selection");
    error.statusCode = 400;
    throw error;
  }

  if (skin.weapon === "Agent") {
    if (!agentModels[skin.name] || !skin.classname) {
      const error = new Error(`Unknown agent model: ${skin.name}`);
      error.statusCode = 400;
      throw error;
    }
    return;
  }

  if (skin.weapon === "Music Kit") {
    if (!Number(skin.paintKit)) {
      const error = new Error(`Unknown music kit: ${skin.name}`);
      error.statusCode = 400;
      throw error;
    }
    return;
  }

  if (skin.weapon === "Knife") {
    if (!weaponPaintKnifeDefIndexes[skin.classname] || !Number(skin.paintKit)) {
      const error = new Error(`Invalid knife/skin combo: ${skin.name}`);
      error.statusCode = 400;
      throw error;
    }
    return;
  }

  if (!weaponDefIndexes[skin.weapon] || !Number(skin.paintKit)) {
    const error = new Error(`Invalid weapon/skin combo: ${skin.weapon} | ${skin.name}`);
    error.statusCode = 400;
    throw error;
  }
};

const skinSelectionStoreKey = (skin = {}) => {
  if (skin.weapon === "Knife") return "Knife";
  if (skin.weapon === "Gloves") return "Gloves";
  if (skin.weapon === "Music Kit") return "Music Kit";
  return skin.classname || skin.weapon || "AK-47";
};

const getWeaponPaintDefIndex = (skin = {}) => {
  if (skin.weapon === "Knife") {
    const knife = skin.classname || weaponPaintKnifeClassnames[skin.name] || "weapon_knife_butterfly";
    return weaponPaintKnifeDefIndexes[knife] || 515;
  }

  return weaponDefIndexes[skin.weapon];
};

const loadSkinSelections = () => {
  if (!fs.existsSync(skinStorePath)) {
    return;
  }

  try {
    const payload = JSON.parse(fs.readFileSync(skinStorePath, "utf8"));
    for (const [steamid, skin] of Object.entries(payload.skins || {})) {
      skinSelections.set(steamid, skin);
    }
  } catch (error) {
    console.warn("Could not load saved skin selections:", error.message);
  }
};

const saveSkinSelections = () => {
  fs.mkdirSync(dataDir, { recursive: true });
  const skins = Object.fromEntries(skinSelections.entries());
  fs.writeFileSync(skinStorePath, JSON.stringify({ updatedAt: new Date().toISOString(), skins }, null, 2));
};

loadSkinSelections();

const normalizeServerPayload = (server) => ({
  id: String(server.id || `arena-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`),
  mode: String(server.mode || "5v5").slice(0, 24),
  map: String(server.map || "Mirage").slice(0, 40),
  pc: String(server.pc || "PC 01").slice(0, 20),
  port: Number(server.port || 27015),
  skin: String(server.skin || "Premium Skinchanger").slice(0, 80),
  status: String(server.status || "lobby-ready").slice(0, 24),
  players: String(server.players || "0 / 10").slice(0, 12),
  owner: String(server.owner || "Arena X").slice(0, 80),
  ownerSteamId: String(server.ownerSteamId || ""),
  connect: String(server.connect || `connect ${cs2ConnectHost || getLocalIp()}:${Number(server.port || 27015)}`),
  createdAt: String(server.createdAt || new Date().toISOString()),
  settings: server.settings || {},
  members: Array.isArray(server.members) ? server.members.map((member) => ({
    steamid: String(member.steamid || ""),
    name: String(member.name || "Player").slice(0, 80),
    avatar: String(member.avatar || ""),
    team: normalizeTeam(member.team),
    skin: member.skin || null,
    joinedAt: String(member.joinedAt || new Date().toISOString()),
  })).filter((member) => member.steamid) : [],
});

const loadServers = () => {
  if (!fs.existsSync(serverStorePath)) {
    return;
  }

  try {
    const payload = JSON.parse(fs.readFileSync(serverStorePath, "utf8"));
    const savedServers = Array.isArray(payload.servers) ? payload.servers : [];
    servers.splice(0, servers.length, ...savedServers.map(normalizeServerPayload));
  } catch (error) {
    console.warn("Could not load saved servers:", error.message);
  }
};

const saveServers = () => {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(serverStorePath, JSON.stringify({
    updatedAt: new Date().toISOString(),
    servers,
  }, null, 2));
};

const loadUsers = () => {
  if (!fs.existsSync(userStorePath)) {
    return;
  }

  try {
    const payload = JSON.parse(fs.readFileSync(userStorePath, "utf8"));
    const savedUsers = payload.users && typeof payload.users === "object" ? payload.users : {};
    users.clear();
    for (const [steamid, user] of Object.entries(savedUsers)) {
      users.set(String(steamid), {
        steamid: String(steamid),
        plan: user.plan || "free",
        trialStartedAt: user.trialStartedAt || null,
        trialEndsAt: user.trialEndsAt || null,
        premiumUntil: user.premiumUntil || null,
        trialUsed: Boolean(user.trialUsed),
        createdAt: user.createdAt || new Date().toISOString(),
        updatedAt: user.updatedAt || new Date().toISOString(),
      });
    }
  } catch (error) {
    console.warn("Could not load saved users:", error.message);
  }
};

const saveUsers = () => {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(userStorePath, JSON.stringify({
    updatedAt: new Date().toISOString(),
    users: Object.fromEntries(users.entries()),
  }, null, 2));
};

const getOrCreateUserRecord = (profile) => {
  if (!profile?.steamid) {
    return null;
  }

  const steamid = String(profile.steamid);
  const existing = users.get(steamid);
  if (existing) {
    return existing;
  }

  const record = {
    steamid,
    plan: "free",
    trialStartedAt: null,
    trialEndsAt: null,
    premiumUntil: null,
    trialUsed: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  users.set(steamid, record);
  saveUsers();
  return record;
};

const buildPremiumPayload = (profile) => {
  const record = getOrCreateUserRecord(profile);
  if (!record) {
    return {
      plan: "free",
      active: false,
      trialActive: false,
      trialUsed: false,
      trialAvailable: false,
      unlocks: {
        allModes: false,
        allMaps: false,
        skinchanger: false,
        advancedSettings: false,
      },
    };
  }

  const now = Date.now();
  const premiumActive = record.premiumUntil ? new Date(record.premiumUntil).getTime() > now : false;
  const trialActive = record.trialEndsAt ? new Date(record.trialEndsAt).getTime() > now : false;
  const active = premiumActive || trialActive || record.plan === "premium";

  return {
    plan: active ? "premium" : "free",
    active,
    trialActive,
    trialUsed: record.trialUsed,
    trialAvailable: !record.trialUsed,
    trialEndsAt: record.trialEndsAt,
    premiumUntil: record.premiumUntil,
    unlocks: {
      allModes: active,
      allMaps: active,
      skinchanger: active,
      advancedSettings: active,
    },
  };
};

const startTrialForProfile = (profile) => {
  const record = getOrCreateUserRecord(profile);
  if (!record) {
    const error = new Error("Steam login required");
    error.statusCode = 401;
    throw error;
  }

  if (record.trialUsed) {
    const error = new Error("Trial already used");
    error.statusCode = 409;
    throw error;
  }

  const now = new Date();
  const endsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  record.plan = "trial";
  record.trialUsed = true;
  record.trialStartedAt = now.toISOString();
  record.trialEndsAt = endsAt.toISOString();
  record.updatedAt = now.toISOString();
  users.set(record.steamid, record);
  saveUsers();
  return buildPremiumPayload(profile);
};

const lastAllowedServerPort = () => Math.min(
  cs2ServerPortEnd,
  cs2ServerPortStart + Math.max(1, cs2MaxServers) - 1,
);

const pruneOverflowServers = () => {
  const limitPort = lastAllowedServerPort();
  const before = servers.length;
  const allowed = servers
    .filter((server) => Number(server.port) >= cs2ServerPortStart && Number(server.port) <= limitPort)
    .slice(0, Math.max(1, cs2MaxServers));

  if (allowed.length !== before) {
    servers.splice(0, servers.length, ...allowed);
    saveServers();
  }
};

const sqlValue = (value) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
};

const runWeaponPaintsSql = async (sql) => {
  if (!weaponPaintsMysql || !weaponPaintsDb.user || !weaponPaintsDb.name) {
    return;
  }

  if (mysql) {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: weaponPaintsDb.host,
        port: Number(weaponPaintsDb.port) || 3306,
        user: weaponPaintsDb.user,
        password: weaponPaintsDb.password,
        database: weaponPaintsDb.name,
        multipleStatements: true,
        ssl: false,
      });
      await connection.query(sql);
      return;
    } catch (error) {
      console.warn("WeaponPaints SQL sync failed:", error.message);
      return;
    } finally {
      if (connection) {
        await connection.end().catch(() => {});
      }
    }
  }

  if (!fs.existsSync(weaponPaintsMysql)) {
    console.warn(`WeaponPaints mysql client not found: ${weaponPaintsMysql}`);
    return;
  }

  const result = spawnSync(weaponPaintsMysql, [
    "--ssl=0",
    "-h",
    weaponPaintsDb.host,
    "-P",
    String(weaponPaintsDb.port),
    "-u",
    weaponPaintsDb.user,
    `-p${weaponPaintsDb.password}`,
    weaponPaintsDb.name,
    "-e",
    sql,
  ], { encoding: "utf8", windowsHide: true });

  if (result.status !== 0) {
    console.warn("WeaponPaints SQL sync failed:", result.stderr || result.stdout);
  }
};

const ensureWeaponPaintsTables = async () => {
  await runWeaponPaintsSql(`
    CREATE TABLE IF NOT EXISTS wp_player_skins (
      steamid varchar(18) NOT NULL,
      weapon_team int(1) NOT NULL,
      weapon_defindex int(6) NOT NULL,
      weapon_paint_id int(6) NOT NULL,
      weapon_wear float NOT NULL DEFAULT 0.000001,
      weapon_seed int(16) NOT NULL DEFAULT 0,
      weapon_nametag varchar(128) DEFAULT NULL,
      weapon_stattrak tinyint(1) NOT NULL DEFAULT 0,
      weapon_stattrak_count int(10) NOT NULL DEFAULT 0,
      weapon_sticker_0 varchar(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_1 varchar(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_2 varchar(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_3 varchar(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_4 varchar(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_keychain varchar(128) NOT NULL DEFAULT '0;0;0;0;0',
      UNIQUE (steamid, weapon_team, weapon_defindex)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
    CREATE TABLE IF NOT EXISTS wp_player_knife (
      steamid varchar(18) NOT NULL,
      weapon_team int(1) NOT NULL,
      knife varchar(64) NOT NULL,
      UNIQUE (steamid, weapon_team)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
    CREATE TABLE IF NOT EXISTS wp_player_gloves (
      steamid varchar(18) NOT NULL,
      weapon_team int(1) NOT NULL,
      weapon_defindex int(11) NOT NULL,
      UNIQUE (steamid, weapon_team)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
    CREATE TABLE IF NOT EXISTS wp_player_agents (
      steamid varchar(18) NOT NULL,
      agent_ct varchar(128) DEFAULT NULL,
      agent_t varchar(128) DEFAULT NULL,
      UNIQUE (steamid)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
    CREATE TABLE IF NOT EXISTS wp_player_music (
      steamid varchar(18) NOT NULL,
      weapon_team int(1) NOT NULL,
      music_id int(6) NOT NULL,
      UNIQUE (steamid, weapon_team)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
  `);
};

const syncWeaponPaintsSelection = async (steamid, skin) => {
  if (!enableInventorySkinPlugin) {
    return;
  }

  if (skin.weapon === "Agent") {
    await ensureWeaponPaintsTables();
    const agent = agentModels[skin.name] || {};
    const model = skin.classname || agent.model;
    if (!model) {
      return;
    }

    const ctValue = agent.team === "ct" ? sqlValue(model) : "agent_ct";
    const tValue = agent.team === "t" ? sqlValue(model) : "agent_t";
    await runWeaponPaintsSql(`
      INSERT INTO wp_player_agents (steamid, agent_ct, agent_t)
      VALUES (${sqlValue(steamid)}, ${agent.team === "ct" ? sqlValue(model) : "NULL"}, ${agent.team === "t" ? sqlValue(model) : "NULL"})
      ON DUPLICATE KEY UPDATE
        agent_ct = ${ctValue},
        agent_t = ${tValue};
    `);
    return;
  }

  if (skin.weapon === "Music Kit") {
    const musicId = Number(skin.paintKit || musicKitIds[skin.name] || 0);
    if (!musicId) {
      return;
    }

    await ensureWeaponPaintsTables();
    const musicValues = weaponPaintTeams
      .map((team) => `(${sqlValue(steamid)}, ${team}, ${musicId})`)
      .join(",\n      ");

    await runWeaponPaintsSql(`
      INSERT INTO wp_player_music (steamid, weapon_team, music_id)
      VALUES ${musicValues}
      ON DUPLICATE KEY UPDATE music_id = VALUES(music_id);
    `);
    return;
  }

  const defIndex = getWeaponPaintDefIndex(skin);
  if (!defIndex || !skin.paintKit) {
    return;
  }

  await ensureWeaponPaintsTables();
  const paintValues = weaponPaintTeams
    .map((team) => `(${sqlValue(steamid)}, ${team}, ${defIndex}, ${skin.paintKit}, ${Number(skin.wear) || 0.000001}, ${Number(skin.seed) || 0}, ${sqlValue(`Arena X ${skin.name}`)}, ${skin.statTrak >= 0 ? 1 : 0}, ${skin.statTrak >= 0 ? Number(skin.statTrak) || 0 : 0})`)
    .join(",\n      ");

  const paintRow = `
    INSERT INTO wp_player_skins
      (steamid, weapon_team, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_nametag, weapon_stattrak, weapon_stattrak_count)
    VALUES
      ${paintValues}
    ON DUPLICATE KEY UPDATE
      weapon_paint_id = VALUES(weapon_paint_id),
      weapon_wear = VALUES(weapon_wear),
      weapon_seed = VALUES(weapon_seed),
      weapon_nametag = VALUES(weapon_nametag),
      weapon_stattrak = VALUES(weapon_stattrak),
      weapon_stattrak_count = VALUES(weapon_stattrak_count);
  `;

  await runWeaponPaintsSql(paintRow);

  if (skin.weapon === "Knife") {
    const knife = skin.classname || weaponPaintKnifeClassnames[skin.name] || "weapon_knife_butterfly";
    const knifeDefIndexes = weaponPaintKnifeDefIndexList.join(",");
    const knifeValues = weaponPaintTeams
      .map((team) => `(${sqlValue(steamid)}, ${team}, ${sqlValue(knife)})`)
      .join(",\n      ");

    await runWeaponPaintsSql(`
      DELETE FROM wp_player_skins
      WHERE steamid = ${sqlValue(steamid)}
        AND weapon_team IN (${weaponPaintTeams.join(",")})
        AND weapon_defindex IN (${knifeDefIndexes});
      INSERT INTO wp_player_skins
        (steamid, weapon_team, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_nametag, weapon_stattrak, weapon_stattrak_count)
      VALUES
        ${paintValues}
      ON DUPLICATE KEY UPDATE
        weapon_paint_id = VALUES(weapon_paint_id),
        weapon_wear = VALUES(weapon_wear),
        weapon_seed = VALUES(weapon_seed),
        weapon_nametag = VALUES(weapon_nametag),
        weapon_stattrak = VALUES(weapon_stattrak),
        weapon_stattrak_count = VALUES(weapon_stattrak_count);
      INSERT INTO wp_player_knife (steamid, weapon_team, knife)
      VALUES ${knifeValues}
      ON DUPLICATE KEY UPDATE knife = VALUES(knife);
    `);
  }

  if (skin.weapon === "Gloves") {
    const gloveValues = weaponPaintTeams
      .map((team) => `(${sqlValue(steamid)}, ${team}, 5030)`)
      .join(",\n      ");

    await runWeaponPaintsSql(`
      INSERT INTO wp_player_gloves (steamid, weapon_team, weapon_defindex)
      VALUES ${gloveValues}
      ON DUPLICATE KEY UPDATE weapon_defindex = VALUES(weapon_defindex);
    `);
  }
};

const syncSavedWeaponPaintsSelections = async () => {
  for (const [steamid, payload] of skinSelections.entries()) {
    const userSkins = getUserSkinPayload(steamid);
    const rawSkins = userSkins?.weapons ? Object.values(userSkins.weapons) : payload ? [payload] : [];
    const skinsByDefIndex = new Map();
    const nonWeaponSkins = [];
    for (const skin of rawSkins) {
      if (["Agent", "Music Kit"].includes(skin.weapon)) {
        nonWeaponSkins.push(skin);
        continue;
      }

      const defIndex = getWeaponPaintDefIndex(skin);
      if (!defIndex) {
        continue;
      }

      const existing = skinsByDefIndex.get(defIndex);
      if (!existing || new Date(skin.updatedAt || 0) >= new Date(existing.updatedAt || 0)) {
        skinsByDefIndex.set(defIndex, skin);
      }
    }

    const skins = [...skinsByDefIndex.values(), ...nonWeaponSkins];
    for (const skin of skins) {
      await syncWeaponPaintsSelection(steamid, skin);
    }
  }
};

const isLocalRequest = (req) => {
  const address = req.socket?.remoteAddress || "";
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
};

const importSkinSelections = async (payload = {}) => {
  const entries = Object.entries(payload.skins || {});
  for (const [steamid, skinPayload] of entries) {
    if (!/^\d{15,20}$/.test(String(steamid))) {
      continue;
    }

    const selected = skinPayload.selected ? enrichSkinSelection(skinPayload.selected) : null;
    const weapons = Object.values(skinPayload.weapons || {}).reduce((acc, skin) => {
      const enriched = enrichSkinSelection(skin);
      acc[skinSelectionStoreKey(enriched)] = enriched;
      return acc;
    }, {});

    skinSelections.set(String(steamid), {
      selected: selected || Object.values(weapons).at(-1) || null,
      weapons,
      updatedAt: new Date().toISOString(),
    });
  }
  saveSkinSelections();
  await syncSavedWeaponPaintsSelections();
  return entries.length;
};

const getUserSkinPayload = (steamid) => {
  const payload = skinSelections.get(steamid);
  if (!payload) {
    return null;
  }

  if (payload.weapons) {
    return payload;
  }

  return {
    selected: payload,
    weapons: {
      [payload.classname || payload.weapon]: payload,
    },
    updatedAt: payload.updatedAt,
  };
};

const buildLobbyPayload = (server) => {
  const lobbyUrl = `${primaryDomainUrl}/?lobby=${encodeURIComponent(server.id)}#create`;
  const steamConnect = server.connect.startsWith("connect ")
    ? `steam://connect/${server.connect.replace("connect ", "")}`
    : "";
  const inviteText = [
    `Join my Arena X CS2 lobby: ${server.mode} on ${server.map}`,
    server.connect,
    lobbyUrl,
  ].join("\n");

  return {
    lobbyUrl,
    steamConnect,
    inviteText,
  };
};

const normalizeTeam = (team) => (["team1", "team2", "spectator"].includes(team) ? team : "spectator");

const safeMemberPayload = (member) => ({
  steamid: member.steamid,
  name: member.name,
  avatar: member.avatar || "",
  team: normalizeTeam(member.team),
  skin: getUserSkinPayload(member.steamid)?.selected || member.skin || null,
  joinedAt: member.joinedAt,
});

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const frontendRoutes = new Set([
  "/dashboard",
  "/servers",
  "/servers/create",
  "/skin-changer",
  "/premium",
  "/profile",
  "/admin",
]);

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, headers);
  res.end(body);
};

const json = (res, status, payload) => {
  send(res, status, JSON.stringify(payload), {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
};

const parseCookies = (cookieHeader = "") => {
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((cookie) => cookie.trim())
      .filter(Boolean)
      .map((cookie) => {
        const index = cookie.indexOf("=");
        return [cookie.slice(0, index), decodeURIComponent(cookie.slice(index + 1))];
      }),
  );
};

const sign = (value) => {
  return crypto.createHmac("sha256", sessionSecret).update(value).digest("base64url");
};

const createSessionCookie = (sessionId) => {
  return `arena_session=${sessionId}.${sign(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`;
};

const clearSessionCookie = "arena_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";

const getSession = (req) => {
  const cookie = parseCookies(req.headers.cookie || "").arena_session;
  if (!cookie) {
    return null;
  }

  const [sessionId, signature] = cookie.split(".");
  if (!sessionId || signature !== sign(sessionId)) {
    return null;
  }

  return sessions.get(sessionId) || null;
};

const createSession = (profile) => {
  getOrCreateUserRecord(profile);
  const sessionId = crypto.randomUUID();
  const session = {
    id: sessionId,
    profile,
    createdAt: new Date().toISOString(),
  };
  sessions.set(sessionId, session);
  return session;
};

const refreshSessionProfile = async (session) => {
  if (!session?.profile?.steamid) {
    return session?.profile || null;
  }

  if (session.profile.avatar && !String(session.profile.personaname || "").startsWith("Steam ")) {
    return session.profile;
  }

  try {
    session.profile = await fetchSteamProfile(session.profile.steamid);
    getOrCreateUserRecord(session.profile);
  } catch (error) {
    console.warn("Could not refresh Steam profile:", error.message);
  }

  return session.profile;
};

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
};

const getSteamIdFromClaimedId = (claimedId) => {
  const match = String(claimedId || "").match(/steamcommunity\.com\/openid\/id\/(\d+)/);
  return match ? match[1] : "";
};

const getRequestBaseUrl = (req) => {
  const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
  const host = forwardedHost || req.headers.host;
  if (!host) {
    return publicBaseUrl;
  }

  const canonicalUrl = new URL(publicBaseUrl);
  const normalizedHost = String(host).toLowerCase();
  if (normalizedHost === canonicalUrl.host || normalizedHost === `www.${canonicalUrl.host}`) {
    return publicBaseUrl;
  }

  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const proto = forwardedProto || canonicalUrl.protocol.replace(":", "");
  return `${proto}://${host}`.replace(/\/$/, "");
};

const redirectToSteam = (req, res) => {
  const baseUrl = getRequestBaseUrl(req);
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": `${baseUrl}/auth/steam/callback`,
    "openid.realm": baseUrl,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  });

  send(res, 302, "", {
    location: `https://steamcommunity.com/openid/login?${params.toString()}`,
  });
};

const verifySteamOpenId = async (searchParams) => {
  const params = new URLSearchParams(searchParams);
  params.set("openid.mode", "check_authentication");

  const response = await fetch("https://steamcommunity.com/openid/login", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const text = await response.text();
  return text.includes("is_valid:true");
};

const fetchSteamProfile = async (steamId) => {
  const fallbackProfile = {
    steamid: steamId,
    personaname: `Steam ${steamId.slice(-4)}`,
    avatar: "",
    profileurl: `https://steamcommunity.com/profiles/${steamId}`,
  };

  if (steamApiKey) {
    try {
      const url = new URL("https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/");
      url.searchParams.set("key", steamApiKey);
      url.searchParams.set("steamids", steamId);

      const response = await fetch(url);
      if (response.ok) {
        const payload = await response.json();
        const player = payload.response?.players?.[0];
        if (player?.personaname || player?.avatar) {
          return { ...fallbackProfile, ...player };
        }
      }
    } catch (error) {
      console.warn("Steam Web API profile fetch failed:", error.message);
    }
  }

  try {
    const response = await fetch(`https://steamcommunity.com/profiles/${steamId}/?xml=1`);
    if (response.ok) {
      const xml = await response.text();
      const extract = (tag) => {
        const match = xml.match(new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]><\\/${tag}>|<${tag}>(.*?)<\\/${tag}>`, "i"));
        return (match?.[1] || match?.[2] || "").trim();
      };
      const personaname = extract("steamID");
      const avatar = extract("avatarFull") || extract("avatarMedium") || extract("avatarIcon");
      if (personaname || avatar) {
        return {
          ...fallbackProfile,
          personaname: personaname || fallbackProfile.personaname,
          avatar: avatar || fallbackProfile.avatar,
        };
      }
    }
  } catch (error) {
    console.warn("Steam community XML profile fetch failed:", error.message);
  }

  return fallbackProfile;
};

const safeServerPayload = (server) => ({
  id: server.id,
  mode: server.mode,
  map: server.map,
  pc: server.pc,
  port: server.port,
  maxPlayers: server.maxPlayers || server.settings?.maxPlayers || 10,
  teamSize: server.teamSize || server.settings?.teamSize || 5,
  launchAlias: server.launchAlias || server.settings?.launchAlias || "competitive",
  skin: server.skin,
  status: server.status,
  lifecycleState: server.lifecycleState || (serverLifecycleStates.includes(server.status) ? server.status : "running"),
  players: server.players,
  owner: server.owner,
  connect: server.connect,
  createdAt: server.createdAt,
  settings: server.settings,
  members: (server.members || []).map(safeMemberPayload),
  memberCount: (server.members || []).length,
  ...buildLobbyPayload(server),
});

const buildPluginStatusPayload = () => {
  const hasExport = enableInventorySkinPlugin;
  const hasDbConfig = Boolean(weaponPaintsDb.user && weaponPaintsDb.name);
  const hasMysqlClient = Boolean(mysql || (weaponPaintsMysql && fs.existsSync(weaponPaintsMysql)));
  const state = hasExport && hasDbConfig && hasMysqlClient ? "connected" : hasExport ? "syncing" : "unavailable";

  return {
    state,
    connected: state === "connected",
    syncing: state === "syncing",
    unavailable: state === "unavailable",
    premiumRequired: true,
    exportEndpoint: "/api/skins/export",
    importEndpoint: "/api/admin/skins/import",
    updatedAt: new Date().toISOString(),
  };
};

const buildStatsPayload = () => {
  const playerIds = new Set();
  let playerSlots = 0;

  for (const server of servers) {
    const members = Array.isArray(server.members) ? server.members : [];
    playerSlots += members.length;
    for (const member of members) {
      if (member.steamid) playerIds.add(member.steamid);
    }
  }

  return {
    playersRightNow: playerIds.size || playerSlots,
    liveServers: servers.length,
    cafePcs: 10,
    capacity: Math.max(10, servers.length * 10),
    updatedAt: new Date().toISOString(),
  };
};

const addLobbyMember = (server, profile, requestedTeam = "spectator") => {
  if (!server || !profile?.steamid) {
    return null;
  }

  const team = normalizeTeam(requestedTeam);
  const maxPlayers = Number(server.maxPlayers || server.settings?.maxPlayers || 10);
  const teamSize = Number(server.teamSize || server.settings?.teamSize || 5);
  const existing = server.members.find((member) => member.steamid === profile.steamid);
  const currentTeamCount = server.members.filter((member) => member.team === team && member.steamid !== profile.steamid).length;
  if (["team1", "team2"].includes(team) && currentTeamCount >= teamSize) {
    const error = new Error(`This team is full for ${server.mode}.`);
    error.statusCode = 409;
    throw error;
  }
  if (!existing && server.members.length >= maxPlayers) {
    const error = new Error("This lobby is full.");
    error.statusCode = 409;
    throw error;
  }
  if (existing) {
    existing.team = team;
    existing.skin = getUserSkinPayload(profile.steamid)?.selected || existing.skin || null;
    return existing;
  }

  const member = {
    steamid: profile.steamid,
    name: profile.personaname || `Steam ${profile.steamid.slice(-4)}`,
    avatar: profile.avatar || "",
    team,
    skin: skinSelections.get(profile.steamid) || null,
    joinedAt: new Date().toISOString(),
  };

  server.members.push(member);
  server.players = `${server.members.length} / ${maxPlayers}`;
  return member;
};

const logLauncher = (message) => {
  try {
    fs.mkdirSync(logsDir, { recursive: true });
    fs.appendFileSync(launcherLogPath, `[${new Date().toISOString()}] ${message}\n`);
  } catch {
    // Logging should never block lobby creation.
  }
};

const localLauncherAvailable = () => {
  if (process.platform !== "win32") return false;
  if (!cs2StartCommand) return false;
  return fs.existsSync(path.join(root, "scripts", "start-cs2-server.ps1"));
};

const runCs2Command = (server, steamId) => {
  if (!cs2StartCommand) {
    logLauncher(`Skipping launch for ${server.id}: CS2_START_COMMAND is empty.`);
    return false;
  }

  if (!localLauncherAvailable()) {
    logLauncher(`Skipping local launch for ${server.id}: Windows launcher is not available on this host.`);
    return false;
  }

  const replacements = {
    "{mode}": server.mode,
    "{map}": server.map,
    "{pc}": server.pc,
    "{skin}": server.skin,
    "{steamid}": steamId,
    "{serverId}": server.id,
    "{port}": server.port,
    "{maxPlayers}": server.maxPlayers || server.settings?.maxPlayers || 10,
    "{teamSize}": server.teamSize || server.settings?.teamSize || 5,
    "{launchAlias}": server.launchAlias || server.settings?.launchAlias || "competitive",
    "{bots}": Boolean(server.settings?.bots),
    "{freeTeamSelection}": server.settings?.freeTeamSelection !== false,
    "{teamSelection}": server.settings?.teamSelection || "Knife round",
    "{voiceChat}": server.settings?.voiceChat || "Allies hear allies",
    "{readyCheck}": server.settings?.readyCheck !== false,
  };

  const command = Object.entries(replacements).reduce(
    (value, [token, replacement]) => value.replaceAll(token, String(replacement)),
    cs2StartCommand,
  );

  fs.mkdirSync(logsDir, { recursive: true });
  const outputHandle = fs.openSync(launcherLogPath, "a");
  const child = spawn(command, {
    shell: true,
    detached: true,
    stdio: ["ignore", outputHandle, outputHandle],
    windowsHide: true,
  });
  child.on("error", (error) => {
    logLauncher(`Launcher error for ${server.id}: ${error.message}`);
  });
  logLauncher(`Launching ${server.id} on port ${server.port} using command: ${command}`);
  child.unref();
  return true;
};

const stopArenaCs2Servers = (targetPort = null) => {
  if (!fs.existsSync(cs2InstallDir)) {
    return;
  }

  const script = targetPort ? [
    "$port = [int]$args[0]",
    "$pidList = @()",
    "Get-NetUDPEndpoint -LocalPort $port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }",
    "Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | ForEach-Object { $pidList += $_.OwningProcess }",
    "$pidList | Sort-Object -Unique | ForEach-Object {",
    "  Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue",
    "}",
  ].join("\n") : [
    "$installDir = $args[0]",
    "Get-Process cs2 -ErrorAction SilentlyContinue | Where-Object {",
    "  $_.Path -and $_.Path.StartsWith($installDir, [System.StringComparison]::OrdinalIgnoreCase)",
    "} | Stop-Process -Force",
  ].join("\n");

  try {
    const args = targetPort ? [String(targetPort)] : [cs2InstallDir];
    execFileSync("powershell.exe", ["-NoProfile", "-Command", script, ...args], { stdio: "ignore" });
  } catch (error) {
    console.warn("Could not stop Arena X CS2 server:", error.message);
  }
};

const getLocalIp = () => {
  const interfaces = require("node:os").networkInterfaces();
  for (const addresses of Object.values(interfaces)) {
    for (const address of addresses || []) {
      if (address.family === "IPv4" && !address.internal) {
        return address.address;
      }
    }
  }
  return "127.0.0.1";
};

const nextServerPort = () => {
  const usedPorts = new Set(servers.map((server) => Number(server.port)));
  const lastAllowedPort = lastAllowedServerPort();
  for (let candidate = cs2ServerPortStart; candidate <= lastAllowedPort; candidate += 1) {
    if (!usedPorts.has(candidate)) {
      return candidate;
    }
  }

  return null;
};

const updateServerStatus = (serverId, input = {}) => {
  const server = servers.find((item) => item.id === serverId);
  if (!server) return null;

  if (input.status) server.status = String(input.status).slice(0, 24);
  if (input.status && serverLifecycleStates.includes(String(input.status))) {
    server.lifecycleState = String(input.status);
  }
  if (input.lifecycleState && serverLifecycleStates.includes(String(input.lifecycleState))) {
    server.lifecycleState = String(input.lifecycleState);
  }
  if (input.connect) server.connect = String(input.connect).slice(0, 120);
  if (input.players) server.players = String(input.players).slice(0, 12);
  server.lastAgentSyncAt = new Date().toISOString();
  saveServers();
  return server;
};

const mapToCs2Name = (map) => String(map || "Mirage")
  .toLowerCase()
  .replace("dust ii", "de_dust2")
  .replace("mirage", "de_mirage")
  .replace("inferno", "de_inferno")
  .replace("nuke", "de_nuke")
  .replace("ancient", "de_ancient")
  .replace("anubis", "de_anubis")
  .replace("vertigo", "de_vertigo")
  .replace("cache", "de_cache")
  .replace("train", "de_train")
  .replace("overpass", "de_overpass");

const cs2MapToPublicName = (map, fallback = "Mirage") => {
  const normalized = String(map || fallback || "Mirage").toLowerCase();
  const names = {
    de_mirage: "Mirage",
    de_dust2: "Dust II",
    de_inferno: "Inferno",
    de_nuke: "Nuke",
    de_ancient: "Ancient",
    de_anubis: "Anubis",
    de_vertigo: "Vertigo",
    de_cache: "Cache",
    de_train: "Train",
    de_overpass: "Overpass",
  };
  return names[normalized] || String(fallback || "Mirage").slice(0, 40);
};

const settingModeToPublicMode = (mode, fallback = "5v5") => {
  const normalized = String(mode || fallback || "5v5").toLowerCase();
  const modes = {
    competitive: "5v5",
    "5v5": "5v5",
    retake: "Retake",
    deathmatch: "Deathmatch",
    duels: "Duels",
    awp: "AWP",
    "pistol dm": "Pistol DM",
    "pistol retake": "Pistol Retake",
    "only hs": "Only HS",
    prefire: "Prefire",
    pracc: "Pracc",
    "2x2": "2v2",
    "2v2": "2v2",
    execute: "Execute",
    aim: "Aim",
    pistol: "Pistol",
    surf: "Surf",
    bhop: "Bhop",
    kz: "KZ",
    "1v1": "1v1",
    "arena ffa": "Arena FFA",
  };
  return modes[normalized] || String(fallback || "5v5").slice(0, 24);
};

const resolveModeConfig = (mode) => modeConfigs[mode] || modeConfigs[settingModeToPublicMode(mode)] || modeConfigs["5v5"];

const normalizePublicMap = (map) => {
  const publicName = cs2MapToPublicName(map, map);
  return supportedMaps.includes(publicName) ? publicName : "";
};

const validateServerRequest = (profile, input = {}) => {
  const requestedSettings = input.settings || {};
  const requestedMode = requestedSettings.mode
    ? settingModeToPublicMode(requestedSettings.mode, input.mode)
    : settingModeToPublicMode(input.mode, "5v5");
  const config = resolveModeConfig(requestedMode);
  const mode = modeConfigs[requestedMode] ? requestedMode : "5v5";
  const requestedMap = normalizePublicMap(requestedSettings.map || input.map || config.defaultMap);
  const map = config.maps.includes(requestedMap) ? requestedMap : config.defaultMap;
  const premium = buildPremiumPayload(profile);

  if (!freePlanModes.has(mode) && !premium.active) {
    const error = new Error(`${mode} requires Premium or the 7-day trial.`);
    error.statusCode = 403;
    throw error;
  }

  if (requestedMap && requestedMap !== map) {
    const error = new Error(`${requestedMap} is not available for ${mode}. Use ${config.maps.join(", ")}.`);
    error.statusCode = 400;
    throw error;
  }

  return {
    mode,
    map,
    config,
    premium,
  };
};

const normalizeMatchSettings = (input = {}) => {
  const settings = input.settings || {};
  const resolved = input.__resolved || {
    mode: settingModeToPublicMode(settings.mode || input.mode, input.mode),
    map: normalizePublicMap(settings.map || input.map) || "Mirage",
    config: resolveModeConfig(settings.mode || input.mode),
  };
  const config = resolved.config || resolveModeConfig(resolved.mode);
  const mode = config.settingsMode || String(settings.mode || input.mode || "5v5").toLowerCase();
  const map = resolved.map || String(settings.map || input.map || config.defaultMap).slice(0, 40);

  return {
    mode,
    lobby: String(settings.lobby || "closed").slice(0, 24),
    mapSelection: String(settings.mapSelection || "Selected").slice(0, 24),
    map: mapToCs2Name(map),
    region: String(settings.region || "Tbilisi - 8 ms").slice(0, 32),
    freeTeamSelection: settings.freeTeamSelection !== false,
    bots: Boolean(settings.bots),
    teamSelection: String(settings.teamSelection || "Knife round").slice(0, 32),
    voiceChat: String(settings.voiceChat || "Allies hear allies").slice(0, 32),
    readyCheck: settings.readyCheck !== false,
    additionalSettings: Boolean(settings.additionalSettings),
    funSettings: Boolean(settings.funSettings),
    teamSize: config.teamSize,
    maxPlayers: config.maxPlayers,
    launchAlias: config.launchAlias,
  };
};

const createServer = (session, input) => {
  const port = nextServerPort();
  if (!port) {
    const error = new Error("No free CS2 server ports. Delete an old lobby or increase CS2_SERVER_PORT_END.");
    error.statusCode = 409;
    throw error;
  }

  const resolved = validateServerRequest(session.profile, input);
  const settings = normalizeMatchSettings({ ...input, __resolved: resolved });
  const selectedMode = resolved.mode;
  const selectedMap = resolved.map;
  const maxPlayers = resolved.config.maxPlayers;
  const launchLocal = localLauncherAvailable();
  const server = {
    id: `arena-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
    mode: selectedMode,
    map: selectedMap,
    pc: String(input.pc || "PC 01").slice(0, 20),
    port,
    skin: String(input.skin || "Skinchanger locked on free plan").slice(0, 80),
    status: launchLocal ? "starting" : "queued",
    lifecycleState: launchLocal ? "starting" : "queued",
    players: `1 / ${maxPlayers}`,
    maxPlayers,
    teamSize: resolved.config.teamSize,
    launchAlias: resolved.config.launchAlias,
    owner: session.profile.personaname || session.profile.steamid,
    ownerSteamId: session.profile.steamid,
    connect: `connect ${cs2ConnectHost || getLocalIp()}:${port}`,
    createdAt: new Date().toISOString(),
    members: [],
    settings,
  };

  addLobbyMember(server, session.profile, "spectator");
  servers.unshift(server);
  saveServers();
  if (!runCs2Command(server, session.profile.steamid)) {
    logLauncher(`Lobby ${server.id} queued for local/remote agent pickup on port ${server.port}.`);
  }
  return server;
};

const createGameServer = (session, input) => createServer(session, input);

const startGameServer = (serverId) => {
  const server = servers.find((item) => item.id === serverId);
  if (!server) return null;
  server.status = "starting";
  server.lifecycleState = "starting";
  saveServers();
  runCs2Command(server, server.ownerSteamId || "");
  return server;
};

const stopGameServer = (serverId) => {
  const server = servers.find((item) => item.id === serverId);
  if (!server) return null;
  stopArenaCs2Servers(server.port);
  server.status = "stopped";
  server.lifecycleState = "stopped";
  saveServers();
  return server;
};

const getServerStatus = (serverId) => {
  const server = servers.find((item) => item.id === serverId);
  if (!server) return null;
  return {
    id: server.id,
    status: server.status,
    lifecycleState: server.lifecycleState || (serverLifecycleStates.includes(server.status) ? server.status : "running"),
    connect: server.connect,
    port: server.port,
    updatedAt: server.lastAgentSyncAt || server.createdAt,
  };
};

const serveStatic = (req, res, pathname) => {
  const requestedPath = pathname === "/" || frontendRoutes.has(pathname) || /^\/servers\/[^/]+$/.test(pathname)
    ? "/index.html"
    : pathname;
  const filePath = path.normalize(path.join(root, requestedPath));

  if (!filePath.startsWith(root)) {
    json(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      json(res, 404, { error: "Not found" });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, content, {
      "content-type": mimeTypes[ext] || "application/octet-stream",
      "cache-control": ext === ".html" || ext === ".js" || ext === ".css" ? "no-store" : "public, max-age=3600",
    });
  });
};

const router = async (req, res) => {
  const url = new URL(req.url, getRequestBaseUrl(req));

  try {
    if (req.method === "GET" && url.pathname === "/auth/steam") {
      redirectToSteam(req, res);
      return;
    }

    if (req.method === "GET" && url.pathname === "/auth/steam/callback") {
      const isValid = await verifySteamOpenId(url.searchParams);
      const steamId = getSteamIdFromClaimedId(url.searchParams.get("openid.claimed_id"));

      if (!isValid || !steamId) {
        send(res, 302, "", { location: "/?login=failed" });
        return;
      }

      const profile = await fetchSteamProfile(steamId);
      const session = createSession(profile);
      send(res, 302, "", {
        "set-cookie": createSessionCookie(session.id),
        location: "/?login=success#create",
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/auth/logout") {
      send(res, 204, "", { "set-cookie": clearSessionCookie });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/me") {
      const session = getSession(req);
      const profile = await refreshSessionProfile(session);
      const loadout = profile?.steamid ? getUserSkinPayload(profile.steamid) : null;
      json(res, 200, {
        user: profile || null,
        skin: loadout?.selected || null,
        loadout,
        premium: buildPremiumPayload(profile),
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/regions") {
      json(res, 200, { regions: supportedRegions });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/modes") {
      json(res, 200, {
        modes: supportedModes.map((mode) => ({
          id: mode.toLowerCase().replace(/\s+/g, "-"),
          name: mode,
          free: freePlanModes.has(mode),
          teamSize: resolveModeConfig(mode).teamSize,
          maxPlayers: resolveModeConfig(mode).maxPlayers,
          maps: resolveModeConfig(mode).maps,
          defaultMap: resolveModeConfig(mode).defaultMap,
          launchAlias: resolveModeConfig(mode).launchAlias,
        })),
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/maps") {
      json(res, 200, { maps: supportedMaps.map((name) => ({ name, id: mapToCs2Name(name) })) });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/plugin/status") {
      json(res, 200, buildPluginStatusPayload());
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/premium/status") {
      const session = getSession(req);
      const profile = await refreshSessionProfile(session);
      json(res, 200, { premium: buildPremiumPayload(profile) });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/premium/trial") {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      try {
        json(res, 200, { premium: startTrialForProfile(session.profile) });
      } catch (error) {
        json(res, error.statusCode || 500, { error: error.message || "Could not start trial" });
      }
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/loadout") {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      json(res, 200, {
        loadout: getUserSkinPayload(session.profile.steamid),
        plugin: buildPluginStatusPayload(),
        premium: buildPremiumPayload(session.profile),
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/loadout") {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      const items = Array.isArray(input.items) ? input.items : [];
      for (const item of items) {
        const skin = enrichSkinSelection(item);
        validateSkinSelection(skin);
        const current = getUserSkinPayload(session.profile.steamid) || { selected: null, weapons: {} };
        skinSelections.set(session.profile.steamid, {
          selected: skin,
          weapons: {
            ...current.weapons,
            [skinSelectionStoreKey(skin)]: skin,
          },
          updatedAt: skin.updatedAt,
        });
        await syncWeaponPaintsSelection(session.profile.steamid, skin);
      }
      saveSkinSelections();
      json(res, 200, {
        loadout: getUserSkinPayload(session.profile.steamid),
        plugin: buildPluginStatusPayload(),
        premium: buildPremiumPayload(session.profile),
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/skins") {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      const skin = enrichSkinSelection(input);
      validateSkinSelection(skin);
      const current = getUserSkinPayload(session.profile.steamid) || { selected: null, weapons: {} };
      const userSkins = {
        selected: skin,
        weapons: {
          ...current.weapons,
          [skinSelectionStoreKey(skin)]: skin,
        },
        updatedAt: skin.updatedAt,
      };

      skinSelections.set(session.profile.steamid, userSkins);
      saveSkinSelections();
      await syncWeaponPaintsSelection(session.profile.steamid, skin);
      for (const server of servers) {
        const member = server.members.find((item) => item.steamid === session.profile.steamid);
        if (member) member.skin = skin;
      }
      saveServers();

      json(res, 200, { skin });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/skins/export") {
      const skins = Object.fromEntries(
        Array.from(skinSelections.entries()).map(([steamid]) => [steamid, getUserSkinPayload(steamid)])
      );

      json(res, 200, {
        generatedAt: new Date().toISOString(),
        skins,
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/admin/skins/import") {
      const token = req.headers["x-arena-sync-token"] || "";
      if (!isLocalRequest(req) && (!adminSyncToken || token !== adminSyncToken)) {
        json(res, 403, { error: "Forbidden" });
        return;
      }

      const body = await readBody(req);
      const payload = body ? JSON.parse(body) : {};
      try {
        const imported = await importSkinSelections(payload);
        json(res, 200, { ok: true, imported });
      } catch (error) {
        console.error("Skin import failed:", error);
        json(res, 500, {
          error: isLocalRequest(req) ? error.message : "Skin import failed",
        });
      }
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/servers") {
      json(res, 200, { servers: servers.map(safeServerPayload), stats: buildStatsPayload() });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/stats") {
      json(res, 200, buildStatsPayload());
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/admin/overview") {
      json(res, 200, {
        stats: buildStatsPayload(),
        plugin: buildPluginStatusPayload(),
        regions: supportedRegions,
        modes: supportedModes,
        maps: supportedMaps,
        users: {
          total: users.size,
          premium: Array.from(users.values()).filter((user) => buildPremiumPayload({ steamid: user.steamid }).active).length,
        },
        servers: servers.map(safeServerPayload),
      });
      return;
    }

    const lobbyMatch = url.pathname.match(/^\/api\/lobbies\/([^/]+)$/);
    if (req.method === "GET" && lobbyMatch) {
      const server = servers.find((item) => item.id === lobbyMatch[1]);
      if (!server) {
        json(res, 404, { error: "Lobby not found" });
        return;
      }

      json(res, 200, { lobby: safeServerPayload(server) });
      return;
    }

    const serverStatusMatch = url.pathname.match(/^\/api\/servers\/([^/]+)\/status$/);
    if (req.method === "GET" && serverStatusMatch) {
      const status = getServerStatus(serverStatusMatch[1]);
      if (!status) {
        json(res, 404, { error: "Server not found" });
        return;
      }

      json(res, 200, { status });
      return;
    }

    const serverControlMatch = url.pathname.match(/^\/api\/servers\/([^/]+)\/control$/);
    if (req.method === "POST" && serverControlMatch) {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const server = servers.find((item) => item.id === serverControlMatch[1]);
      if (!server) {
        json(res, 404, { error: "Server not found" });
        return;
      }

      if (server.ownerSteamId !== session.profile.steamid) {
        json(res, 403, { error: "Only server owner can control this server" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      const action = String(input.action || "").toLowerCase();
      const updated = action === "stop" ? stopGameServer(server.id)
        : action === "start" ? startGameServer(server.id)
          : null;

      if (!updated) {
        json(res, 400, { error: "Unsupported server control action" });
        return;
      }

      json(res, 200, { server: safeServerPayload(updated) });
      return;
    }

    const lobbyJoinMatch = url.pathname.match(/^\/api\/lobbies\/([^/]+)\/join$/);
    if (req.method === "POST" && lobbyJoinMatch) {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const server = servers.find((item) => item.id === lobbyJoinMatch[1]);
      if (!server) {
        json(res, 404, { error: "Lobby not found" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      try {
        addLobbyMember(server, session.profile, input.team);
        saveServers();
        json(res, 200, { lobby: safeServerPayload(server) });
      } catch (error) {
        json(res, error.statusCode || 500, { error: error.message || "Could not join lobby" });
      }
      return;
    }

    const lobbyDeleteMatch = url.pathname.match(/^\/api\/lobbies\/([^/]+)$/);
    if (req.method === "DELETE" && lobbyDeleteMatch) {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const index = servers.findIndex((item) => item.id === lobbyDeleteMatch[1]);
      if (index === -1) {
        json(res, 404, { error: "Lobby not found" });
        return;
      }

      if (servers[index].ownerSteamId !== session.profile.steamid) {
        json(res, 403, { error: "Only lobby owner can delete this lobby" });
        return;
      }

      const [deletedServer] = servers.splice(index, 1);
      saveServers();
      stopArenaCs2Servers(deletedServer.port);
      json(res, 200, { ok: true });
      return;
    }

    const lobbyStatusMatch = url.pathname.match(/^\/api\/agent\/lobbies\/([^/]+)\/status$/);
    if (req.method === "POST" && lobbyStatusMatch) {
      const token = req.headers["x-arena-sync-token"] || "";
      if (!adminSyncToken || token !== adminSyncToken) {
        json(res, 403, { error: "Forbidden" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      const server = updateServerStatus(lobbyStatusMatch[1], input);
      if (!server) {
        json(res, 404, { error: "Lobby not found" });
        return;
      }

      json(res, 200, { ok: true, server: safeServerPayload(server) });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/servers") {
      const session = getSession(req);
      if (!session) {
        json(res, 401, { error: "Steam login required" });
        return;
      }

      const body = await readBody(req);
      const input = body ? JSON.parse(body) : {};
      try {
        const server = createGameServer(session, input);
        json(res, 201, { server: safeServerPayload(server) });
      } catch (error) {
        json(res, error.statusCode || 500, { error: error.message || "Could not create CS2 server" });
      }
      return;
    }

    if (req.method === "GET") {
      serveStatic(req, res, url.pathname);
      return;
    }

    json(res, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error(error);
    if (error instanceof SyntaxError) {
      json(res, 400, { error: "Invalid JSON body" });
      return;
    }
    json(res, 500, { error: "Internal server error" });
  }
};

loadServers();
loadUsers();
pruneOverflowServers();

syncSavedWeaponPaintsSelections().catch((error) => {
  console.warn("Could not sync saved WeaponPaints selections:", error.message);
});

http.createServer(router).listen(port, () => {
  console.log(`Arena X running locally at ${publicBaseUrl}`);
  console.log(`Arena X primary domain: ${primaryDomainUrl}`);
});
