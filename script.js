const counters = document.querySelectorAll("[data-count]");
const revealItems = document.querySelectorAll(".reveal");
const sideLinks = document.querySelectorAll(".side-nav a");
const sections = document.querySelectorAll("main section[id], main article[id]");
const langButtons = document.querySelectorAll(".lang-button");
const translatableItems = document.querySelectorAll("[data-ka][data-en]");
const modeCards = document.querySelectorAll(".mode-card");
const createServerButton = document.querySelector("#create-server-button");
const serverStatus = document.querySelector("#server-status");
const playersNowCount = document.querySelector("#players-now-count");
const activeServerCount = document.querySelector("#active-server-count");
const heroPlayerCount = document.querySelector("#hero-player-count");
const heroServerCount = document.querySelector("#hero-server-count");
const statsOnline = document.querySelector("#stats-online");
const statsServers = document.querySelector("#stats-servers");
const modeSelect = document.querySelector("#mode-select");
const mapSelect = document.querySelector("#map-select");
const connectOutput = document.querySelector("#connect-output");
const connectCommand = document.querySelector("#connect-command");
const copyConnectButton = document.querySelector("#copy-connect-button");
const lobbyOutput = document.querySelector("#lobby-output");
const inviteText = document.querySelector("#invite-text");
const copyInviteButton = document.querySelector("#copy-invite-button");
const steamConnectButton = document.querySelector("#steam-connect-button");
const siteLobby = document.querySelector("#site-lobby");
const lobbyMapCard = document.querySelector("#lobby-map-card");
const lobbyMapName = document.querySelector("#lobby-map-name");
const lobbyIdLabel = document.querySelector("#lobby-id-label");
const lobbyModeLabel = document.querySelector("#lobby-mode-label");
const lobbyWaiting = document.querySelector("#lobby-waiting");
const team1Slots = document.querySelector("#team1-slots");
const team2Slots = document.querySelector("#team2-slots");
const team1Count = document.querySelector("#team1-count");
const team2Count = document.querySelector("#team2-count");
const spectatorList = document.querySelector("#spectator-list");
const joinTeamButtons = document.querySelectorAll(".join-team-button");
const copyLobbyLinkButton = document.querySelector("#copy-lobby-link-button");
const deleteLobbyButton = document.querySelector("#delete-lobby-button");
const profileCard = document.querySelector("#profile-card");
const profileAvatar = document.querySelector("#profile-avatar");
const profileName = document.querySelector("#profile-name");
const skinProfileAvatar = document.querySelector("#skin-profile-avatar");
const skinProfileName = document.querySelector("#skin-profile-name");
const skinCards = document.querySelectorAll(".skin-card");
const skinWeaponSelect = document.querySelector("#skin-weapon-select");
const skinNameSelect = document.querySelector("#skin-name-select");
const skinPreviewWeapon = document.querySelector("#skin-preview-weapon");
const skinPreviewName = document.querySelector("#skin-preview-name");
const applySkinButton = document.querySelector("#apply-skin-button");
const addSkinButton = document.querySelector("#add-skin-button");
const selectedLoadout = document.querySelector("#selected-loadout");
const skinStatus = document.querySelector("#skin-status");
const steamLinks = document.querySelectorAll('a[href="/auth/steam"]');
const skinSectionButtons = document.querySelectorAll("[data-skin-section]");
const weaponFilterButtons = document.querySelectorAll(".weapon-filter button");
const skinSearchInput = document.querySelector(".skin-toolbar input");
const liveServerList = document.querySelector("#live-server-list");
const roomFilterButtons = document.querySelectorAll("[data-room-filter]");
const serverCategoryFilter = document.querySelector("#server-category-filter");
const serverLocationFilter = document.querySelector("#server-location-filter");
const serverMapFilter = document.querySelector("#server-map-filter");
const serverHideFullFilter = document.querySelector("#server-hide-full-filter");
const serverSearchFilter = document.querySelector("#server-search-filter");
const createSettingsPanel = document.querySelector("#create-settings-panel");
const createSummary = document.querySelector("#create-summary");
const createModeGrid = document.querySelector("#create-mode-grid");
const createMapGrid = document.querySelector("#create-map-grid");
const createValidation = document.querySelector("#create-validation");
const createSettingMode = document.querySelector("#create-setting-mode");
const createSettingLobby = document.querySelector("#create-setting-lobby");
const createSettingMapSelection = document.querySelector("#create-setting-map-selection");
const createSettingMap = document.querySelector("#create-setting-map");
const createSettingRegion = document.querySelector("#create-setting-region");
const createSettingTeamSelection = document.querySelector("#create-setting-team-selection");
const createSettingVoice = document.querySelector("#create-setting-voice");
const createSettingButtons = document.querySelectorAll("[data-setting-toggle]");
const pluginStatusBadge = document.querySelector("#plugin-status-badge");
const premiumStatusBadge = document.querySelector("#premium-status-badge");
const trialButton = document.querySelector("#start-trial-button");
const adminOverview = document.querySelector("#admin-overview");

let currentLanguage = "en";
let currentUser = null;
let currentSkin = null;
let currentPremium = null;
const currentLoadout = new Map();
let activeSkinSection = "skins";
let activeSkinFilter = "all";
let activeLobby = null;
let lobbyRefreshTimer = null;
let cachedServers = [];
let activeRoomFilter = "all";
let platformModes = new Map();
let platformMaps = ["Mirage", "Dust II", "Inferno", "Nuke", "Ancient", "Anubis", "Vertigo", "Cache", "Train", "Overpass"];
const createModeOrder = ["5v5", "2v2", "Retake", "Deathmatch", "Duels", "AWP", "Pistol DM", "Execute", "Aim", "1v1", "Arena FFA", "Surf", "Bhop", "KZ"];
const modeMeta = {
  "5v5": { icon: "5", description: "Classic competitive setup", teamFormat: "5 vs 5" },
  "2v2": { icon: "2", description: "Wingman-style small lobby", teamFormat: "2 vs 2" },
  Retake: { icon: "R", description: "Fast bombsite retakes", teamFormat: "5 vs 5" },
  Deathmatch: { icon: "DM", description: "Warmup and aim practice", teamFormat: "16 players" },
  Duels: { icon: "D", description: "Small duel lobby", teamFormat: "1 vs 1" },
  AWP: { icon: "A", description: "AWP focused server", teamFormat: "10 players" },
  "Pistol DM": { icon: "P", description: "Pistol-only deathmatch", teamFormat: "16 players" },
  Execute: { icon: "E", description: "Execute practice", teamFormat: "5 vs 5" },
  Aim: { icon: "+", description: "Aim-focused rounds", teamFormat: "10 players" },
  "1v1": { icon: "1", description: "Solo duel lobby", teamFormat: "1 vs 1" },
  "Arena FFA": { icon: "FFA", description: "Arena free-for-all", teamFormat: "16 players" },
  Surf: { icon: "S", description: "Movement server", teamFormat: "16 players" },
  Bhop: { icon: "B", description: "Bhop movement server", teamFormat: "16 players" },
  KZ: { icon: "KZ", description: "KZ movement server", teamFormat: "16 players" },
};
const mapAssetStatus = new Map();

const apiBase = window.location.protocol === "file:" ? "http://localhost:3000" : "";
const urlParams = new URLSearchParams(window.location.search);
const requestedLobbyId = urlParams.get("lobby");
const translate = (ka, en) => (currentLanguage === "ka" ? ka : en);
const routeAnchors = {
  "/dashboard": "servers",
  "/servers": "servers",
  "/servers/create": "create",
  "/skin-changer": "skins",
  "/premium": "pricing",
  "/profile": "skins",
  "/admin": "admin",
};

const mapImages = {
  "Mirage": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_mirage.png",
  "Dust II": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_dust2.png",
  "Inferno": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_inferno.png",
  "Nuke": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_nuke.png",
  "Ancient": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_ancient.png",
  "Anubis": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_anubis.png",
  "Vertigo": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_vertigo.png",
  "Cache": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Csgo-de-cache.png",
  "Train": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_train.png",
  "Overpass": "https://developer.valvesoftware.com/wiki/Special:Redirect/file/Counter-Strike_2_-_de_overpass.png",
};

const mapFallbacks = {
  "Mirage": "linear-gradient(135deg, rgba(244, 185, 83, 0.54), rgba(35, 21, 15, 0.86)), radial-gradient(circle at 72% 30%, rgba(255,255,255,0.18), transparent 34%)",
  "Dust II": "linear-gradient(135deg, rgba(230, 191, 113, 0.56), rgba(34, 28, 19, 0.88)), radial-gradient(circle at 65% 35%, rgba(255,255,255,0.14), transparent 32%)",
  "Inferno": "linear-gradient(135deg, rgba(180, 59, 42, 0.52), rgba(24, 20, 18, 0.9)), radial-gradient(circle at 35% 25%, rgba(255,207,120,0.14), transparent 30%)",
  "Nuke": "linear-gradient(135deg, rgba(74, 134, 188, 0.52), rgba(16, 22, 29, 0.91)), radial-gradient(circle at 72% 28%, rgba(146,216,255,0.16), transparent 32%)",
  "Ancient": "linear-gradient(135deg, rgba(54, 143, 100, 0.48), rgba(12, 27, 21, 0.91)), radial-gradient(circle at 65% 36%, rgba(153,255,198,0.14), transparent 32%)",
  "Anubis": "linear-gradient(135deg, rgba(73, 162, 196, 0.48), rgba(22, 28, 43, 0.91)), radial-gradient(circle at 60% 36%, rgba(255,224,148,0.16), transparent 30%)",
  "Vertigo": "linear-gradient(135deg, rgba(88, 113, 145, 0.55), rgba(13, 20, 28, 0.92)), radial-gradient(circle at 68% 26%, rgba(255,255,255,0.16), transparent 28%)",
  "Cache": "linear-gradient(135deg, rgba(82, 126, 71, 0.52), rgba(18, 26, 18, 0.92)), radial-gradient(circle at 70% 35%, rgba(197,255,150,0.14), transparent 30%)",
  "Train": "linear-gradient(135deg, rgba(96, 117, 130, 0.52), rgba(16, 20, 24, 0.92)), radial-gradient(circle at 72% 34%, rgba(201,232,255,0.14), transparent 30%)",
  "Overpass": "linear-gradient(135deg, rgba(79, 115, 92, 0.52), rgba(16, 23, 20, 0.92)), radial-gradient(circle at 64% 32%, rgba(180,255,209,0.14), transparent 30%)",
};

const applyMapPreview = (element, map) => {
  if (!element) return;
  const mapName = mapImages[map] ? map : "Mirage";
  const fallback = mapFallbacks[mapName] || mapFallbacks.Mirage;
  element.style.setProperty("--map-img", fallback);

  const imageUrl = mapImages[mapName];
  if (!imageUrl) return;
  const image = new Image();
  image.decoding = "async";
  image.onload = () => element.style.setProperty("--map-img", `url("${imageUrl}")`);
  image.onerror = () => element.style.setProperty("--map-img", fallback);
  image.src = imageUrl;
};

const verifyMapAsset = (map) => {
  const mapName = mapImages[map] ? map : "Mirage";
  if (mapAssetStatus.has(mapName)) return;
  mapAssetStatus.set(mapName, "checking");
  const image = new Image();
  image.decoding = "async";
  image.onload = () => mapAssetStatus.set(mapName, "ready");
  image.onerror = () => {
    mapAssetStatus.set(mapName, "fallback");
    console.warn(`[Arena X] Map thumbnail unavailable, using fallback: ${mapName}`);
  };
  image.src = mapImages[mapName];
};

const skinImages = {
  "Knife|Marble Fade": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvYnVja2V0cy9lY29uL2RlZmF1bHRfZ2VuZXJhdGVkL3dlYXBvbl9rbmlmZV9idXR0ZXJmbHlfYW1fbWFyYmxlX2ZhZGVfbGlnaHQuYjhhOTlkOTNkNmE1M2E4ZDdmMjJiODBhNmUwNGRjM2JmN2UwNDI2Yi5wbmc-/auto/auto/85/notrim/add1fd3a2f184cd796282f0faa0e92f1.webp",
  "Gloves|Pandora's Box": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvYnVja2V0cy9lY29uL2RlZmF1bHRfZ2VuZXJhdGVkL3Nwb3J0eV9nbG92ZXNfc3BvcnR5X3B1cnBsZV9saWdodC4wNTM0ZWE4Mjc3ODEyNDI2NGFhMWIyNTA4M2YzODIxM2U1Y2JhOGRiLnBuZw--/auto/auto/85/notrim/0d72a20c1a94848af819edc20cf3ea1e.webp",
  "Knife|Fade": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvYnVja2V0cy9lY29uL2RlZmF1bHRfZ2VuZXJhdGVkL3dlYXBvbl9rbmlmZV9rYXJhbWJpdF9hYV9mYWRlX2xpZ2h0LmZjZmRmMDBiOTM0OGNmN2UzODhkZDQ5ZjU5MzhmN2Y3M2IxYmM2NDMucG5n/auto/auto/85/notrim/a5b7a4705a4478de5e0d61bc4b990ac8.webp",
  "Knife|Doppler": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1Wts2sab1iLvWHMWad_up5oPFlSjuMhRUmoDjUpYPwJiPTcA8nCcZ1EOcDu0Lum9CzZO6w4Fbeg4wQxX392ykb6yc4troKAPIm-6fJz1aWPFsIQnE/360fx240f",
  "Gloves|Vice": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Tk5UvzWCL2kpn2-DFk_OKherB0H_KfG2Kv0ed4u95kSi26gBBp6jvcyY34J3jGZw51CJt1R-Beuxfqk4fhPu7n5VTY2tpHn3343y5P6DErvbh5izSzPA/360fx240f",
  "AK-47|Fire Serpent": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0PSneqF-JeKDC2mE_u995LZWTTuygxIYvjiBk5r0bymVZwIoWZJ1QLEDs0O6ktayZr6ztFeIjYxAyyX-jH8b5y5vt-wDB_Y7uvqAHvjgL6w/360fx240f",
  "AK-47|Neon Rider": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlV6poL_6sHG6UxPxJvOhuRz39xkQhsTnVzoygdy7Ea1UoCZQkRe9bs0brl9TvN-m0tVHYjY5CyS35jjQJsHhk4o5zcA/360fx240f",
  "AK-47|Vulcan": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlPPNSMuWRDGKC_uJ_t-l9AXCxxEh14zjTztivci2ePQZ2W8NzTecD4BKwloLiYeqxtAOIj9gUyyngznQeF7I6QE8/360fx240f",
  "M4A1-S|Fade": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8ypexwjFS4_ega6F_H_GSMWGRxetJvbVoHjqMmRQguynLm92pci2WagEkC5Z5Q7VetkbukIXjNrnm5QPbjt8WxS-vii4b5v4fFCD_TfxF4xWg/360fx240f",
  "M4A1-S|Printstream": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8ypexwjFS4_ega6F_H_OGMWrEwL9lj_F7Rienhgk1tjyIpYL8JSLSMxghAsBwQeMN5BHtlIblZuLr4Q3biNkRmH_5iX5Muypj47pWA6EsqPaGkUifZp-rQ1Ym/360fx240f",
  "M4A4|Howl": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvYnVja2V0cy9lY29uL2RlZmF1bHRfZ2VuZXJhdGVkL3dlYXBvbl9tNGExX2N1X200YTFfaG93bGluZ19saWdodC40OTEwYTA5ZDgxOTgwZDAxZmYxNDdjNDEyMzlkZjFlZGVkYjVkZjYxLnBuZw--/auto/auto/85/notrim/36b57d3ce6183e0568b09443ca516e8e.webp",
  "AWP|Dragon Lore": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvYnVja2V0cy9lY29uL2RlZmF1bHRfZ2VuZXJhdGVkL3dlYXBvbl9hd3BfY3VfbWVkaWV2YWxfZHJhZ29uX2F3cF9saWdodC5kMDg3ZTFmZGMwNjkzMjE2Y2RhNzk2NDk0MTY3YmFlOTlmZWQ3ZmJkLnBuZw--/auto/auto/85/notrim/6d6d956a6ee2b07ea174f9da4c92e56c.webp",
  "AWP|Asiimov": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk7uW-V6V-Kf2cGFidxOp_pewnF3nhxEt0sGnSzN76dH3GOg9xC8FyEORftRe-x9PuYurq71bW3d8UnjK-0H0YSTpMGQ/360fx240f",
  "SSG 08|Blood in the Water": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLijZGwpR1Y-s29YKV_K8-fB2CY1aAmsbFtFnDilkUl5j7UzoqsInmVaFd0XMMlELYDshbuxNPvP-yxtlCMlcsbmlWiixNl/360fx240f",
  "Desert Eagle|Printstream": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL1m5fn8Sdk7OeRbKFsJ8-DHG6e1f1iouRoQha-kBkupjDLz9_6c3mWPFBxX8N0EOMIsULpmtHjPuvq41bc2dhAzy3_2ngfvHpt5_FCD_RJLjxjaQ/360fx240f",
  "Desert Eagle|Blaze": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL1m5fn8Sdk7OeRbKF-JeKHMWKRxuJzj-JmXTu8kRgpjDGMnYftb32UPwJxDJokRuUIsRi_lNPhM7izsg4Afe3t0Wyy2v2ysdu3lt4L4AUPct5OSJ2NDFf7C3/360fx240f",
  "USP-S|Kill Confirmed": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLkjYbf7itX6vytbbZSI-WsG3SA_uV_vO1WTCa9kxQ1vjiBpYL8JSLSMxghCMEjEeNe5BHpw9zhYuOz5VfcitpBmyqt3X9O6itrsesFUfYmrKzTkUifZqPQtnZK/360fx240f",
  "Glock-18|Bullet Queen": "https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL2kpnj9h1Y-s2pZKtuK6HLMXCR0-N3ueVsQRa_nBovp3PQydf4dXuSalUgCJZwRrILthi9kYDlMe_moiXkc6SZj_a9cBgLxwlYC/360fx240f",
};

const hydrateSkinImages = () => {
  skinCards.forEach((card) => {
    const key = `${card.dataset.weapon}|${card.dataset.skin}`;
    const imageUrl = card.dataset.image || skinImages[key];
    const art = card.querySelector(".skin-art");
    if (!art || !imageUrl) return;

    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "";
    image.setAttribute("aria-hidden", "true");
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      image.remove();
      art.classList.remove("has-image");
      art.classList.add("image-failed");
    });
    image.addEventListener("load", () => {
      art.classList.add("has-image");
      art.classList.remove("image-failed");
    });
    art.append(image);
  });
};

const setStatus = (messageKa, messageEn, type = "") => {
  if (!serverStatus) return;
  serverStatus.textContent = translate(messageKa, messageEn);
  serverStatus.classList.toggle("is-ok", type === "ok");
  serverStatus.classList.toggle("is-error", type === "error");
};

const showConnectCommand = (command) => {
  if (!connectOutput || !connectCommand || !command) return;
  connectCommand.textContent = command;
  connectOutput.hidden = false;
};

const setCountText = (element, value) => {
  if (!element) return;
  element.dataset.count = String(value);
  element.textContent = Number(value || 0).toLocaleString("en-US").replaceAll(",", " ");
};

const setTrustCountText = (element, value, fallbackLabel) => {
  if (!element) return;
  const numericValue = Number(value || 0);
  element.dataset.count = String(numericValue);
  element.textContent = numericValue > 0
    ? numericValue.toLocaleString("en-US").replaceAll(",", " ")
    : fallbackLabel;
  element.classList.toggle("is-estimate", numericValue <= 0);
};

const deriveStats = (servers = []) => {
  const playerIds = new Set();
  let playerSlots = 0;
  servers.forEach((server) => {
    const members = server.members || [];
    playerSlots += members.length;
    members.forEach((member) => {
      if (member.steamid) playerIds.add(member.steamid);
    });
  });

  return {
    playersRightNow: playerIds.size || playerSlots,
    liveServers: servers.length,
  };
};

const updateLiveStats = (stats = {}) => {
  const players = Number(stats.playersRightNow || 0);
  const liveServers = Number(stats.liveServers || 0);
  setTrustCountText(playersNowCount, players, "Cafe");
  setTrustCountText(heroPlayerCount, players, "Live");
  setTrustCountText(activeServerCount, liveServers, "Ready");
  setTrustCountText(heroServerCount, liveServers, "Open");
  setTrustCountText(statsOnline, players, "1 248");
  setTrustCountText(statsServers, liveServers, "128");
};

const setBadgeState = (element, state, label) => {
  if (!element) return;
  element.textContent = label || state;
  element.dataset.state = state || "unavailable";
};

const populateSelect = (select, values, currentValue) => {
  if (!select || !values.length) return;
  const existingValue = currentValue || select.value;
  select.innerHTML = "";
  values.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.value || item.name || item.label || item;
    option.textContent = item.label || item.name || item;
    select.append(option);
  });
  if ([...select.options].some((option) => option.value === existingValue)) {
    select.value = existingValue;
  }
};

const modeConfigFor = (mode) => platformModes.get(mode) || platformModes.get(settingModeToCreateMode[String(mode || "").toLowerCase()]) || {
  name: mode || "5v5",
  free: true,
  teamSize: mode === "2x2" ? 2 : 5,
  maxPlayers: mode === "2x2" ? 4 : 10,
  maps: platformMaps,
  defaultMap: mode === "2x2" ? "Nuke" : "Mirage",
};

const hasPremiumAccess = () => Boolean(currentPremium?.active);

const orderedModeNames = () => {
  const names = [...platformModes.keys()];
  const ordered = createModeOrder.filter((name) => names.includes(name));
  const rest = names.filter((name) => !ordered.includes(name));
  return [...ordered, ...rest];
};

const renderModeCards = () => {
  if (!createModeGrid || !modeSelect) return;
  createModeGrid.innerHTML = "";
  orderedModeNames().forEach((modeName) => {
    const config = modeConfigFor(modeName);
    const meta = modeMeta[modeName] || { icon: modeName.slice(0, 2), description: "Custom Arena X mode", teamFormat: `${config.maxPlayers || 10} players` };
    const premiumLocked = !config.free && !hasPremiumAccess();
    const card = document.createElement("button");
    card.type = "button";
    card.className = "create-mode-card";
    card.dataset.mode = modeName;
    card.disabled = premiumLocked;
    card.classList.toggle("is-active", modeSelect.value === modeName);
    card.classList.toggle("is-premium", !config.free);
    card.innerHTML = `
      <span>${meta.icon}</span>
      <strong>${modeName}</strong>
      <small>${meta.description}</small>
      <em>${meta.teamFormat || `${config.maxPlayers} players`}</em>
      <b>${config.free ? "Free" : "Premium"}</b>
    `;
    card.addEventListener("click", () => {
      if (premiumLocked) {
        setStatus("Premium or trial is required for this mode.", "Premium or trial is required for this mode.", "error");
        return;
      }
      modeSelect.value = modeName;
      syncCreateSettings();
    });
    createModeGrid.append(card);
  });
};

const renderMapCards = (maps, selectedMap) => {
  if (!createMapGrid || !mapSelect) return;
  createMapGrid.innerHTML = "";
  maps.forEach((map) => {
    verifyMapAsset(map);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "create-map-card";
    card.dataset.map = map;
    card.classList.toggle("is-active", selectedMap === map);
    card.innerHTML = `<span>${map}</span><small>${mapToLabel(map)}</small>`;
    applyMapPreview(card, map);
    card.addEventListener("click", () => {
      mapSelect.value = map;
      if (createSettingMap) createSettingMap.value = map;
      syncCreateSettings();
    });
    createMapGrid.append(card);
  });
};

const applyModeMapRules = () => {
  if (!modeSelect || !mapSelect) return;
  const config = modeConfigFor(modeSelect.value);
  const maps = Array.isArray(config.maps) && config.maps.length ? config.maps : platformMaps;
  const previousMap = mapSelect.value || createSettingMap?.value || config.defaultMap;
  populateSelect(mapSelect, maps, maps.includes(previousMap) ? previousMap : config.defaultMap);
  populateSelect(createSettingMap, maps.map((map) => ({ value: map, label: mapToLabel(map) })), mapSelect.value);
  renderModeCards();
  renderMapCards(maps, mapSelect.value);
};

const updateCreateSummary = () => {
  if (!createSummary) return;
  const settings = selectedMatchSettings();
  const publicMode = settingModeToPublicMode(settings.mode);
  const config = modeConfigFor(publicMode);
  const maps = Array.isArray(config.maps) && config.maps.length ? config.maps : platformMaps;
  const isValidMap = maps.includes(settings.map);
  const planText = config.free ? "Free mode" : "Premium mode";
  const pluginProfile = config.launchAlias || "competitive";
  createSummary.innerHTML = `<strong>${publicMode} on ${settings.map}</strong><span>${config.maxPlayers} players · ${settings.region} · ${planText} · ${pluginProfile}</span>`;
  if (createValidation) {
    createValidation.textContent = isValidMap ? "Ready to launch with the selected mode, map, and region." : `${settings.map} is not available for ${publicMode}.`;
    createValidation.classList.toggle("is-error", !isValidMap);
  }
};

const loadPlatformConfig = async () => {
  try {
    const [regionsResponse, modesResponse, mapsResponse] = await Promise.all([
      fetch(`${apiBase}/api/regions`, { credentials: "include" }),
      fetch(`${apiBase}/api/modes`, { credentials: "include" }),
      fetch(`${apiBase}/api/maps`, { credentials: "include" }),
    ]);

    const regionsPayload = regionsResponse.ok ? await regionsResponse.json() : { regions: [] };
    const modesPayload = modesResponse.ok ? await modesResponse.json() : { modes: [] };
    const mapsPayload = mapsResponse.ok ? await mapsResponse.json() : { maps: [] };
    const regions = regionsPayload.regions || [];
    const modeItems = modesPayload.modes || [];
    const modes = modeItems.map((mode) => mode.name || mode);
    const maps = (mapsPayload.maps || []).map((map) => map.name || map);
    platformMaps = maps.length ? maps : platformMaps;
    platformModes = new Map(modeItems.map((mode) => [mode.name || mode, mode]));

    populateSelect(createSettingRegion, regions.map((region) => ({ value: region.label, label: region.label })), "GE Tbilisi - 8 ms");
    populateSelect(modeSelect, modes);
    populateSelect(
      createSettingMode,
      modeItems.map((mode) => ({
        value: String(mode.settingsMode || mode.name || mode).toLowerCase(),
        label: String(mode.settingsMode || mode.name || mode).toLowerCase(),
      })),
      "competitive",
    );
    applyModeMapRules();
    populateSelect(serverMapFilter, [{ value: "all", label: "All maps" }, ...maps.map((map) => ({ value: map, label: map }))], "all");
    syncCreateSettings();
    updateCreateSummary();
  } catch {
    // Existing static options remain usable if config APIs are unavailable.
  }
};

const mapToLabel = (map) => {
  const value = String(map || "Mirage").toLowerCase();
  if (value.includes("dust")) return "de_dust2";
  return `de_${value.replace(/\s+/g, "_")}`;
};

const loadPluginStatus = async () => {
  try {
    const response = await fetch(`${apiBase}/api/plugin/status`, { credentials: "include" });
    if (!response.ok) throw new Error("Plugin unavailable");
    const plugin = await response.json();
    const label = plugin.state === "connected" ? "Plugin connected"
      : plugin.state === "syncing" ? "Plugin syncing"
        : "Plugin unavailable";
    setBadgeState(pluginStatusBadge, plugin.state, label);
  } catch {
    setBadgeState(pluginStatusBadge, "unavailable", "Plugin unavailable");
  }
};

const updatePremiumState = (premium) => {
  currentPremium = premium || null;
  const active = Boolean(currentPremium?.active);
  const label = active ? currentPremium?.trialActive ? "Premium trial active" : "Premium active" : "Premium required";
  setBadgeState(premiumStatusBadge, active ? "connected" : "premium-required", label);
  if (trialButton) {
    trialButton.hidden = Boolean(active || !currentPremium?.trialAvailable);
  }
  renderModeCards();
};

const startTrial = async () => {
  if (!currentUser) {
    window.location.href = `${apiBase}/auth/steam`;
    return;
  }

  try {
    const response = await fetch(`${apiBase}/api/premium/trial`, {
      method: "POST",
      credentials: "include",
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Could not start trial");
    updatePremiumState(payload.premium);
    setStatus("7-day Premium trial started.", "7-day Premium trial started.", "ok");
  } catch (error) {
    setStatus(error.message || "Trial could not start.", "Trial could not start.", "error");
  }
};

const setAvatarImage = (element, url) => {
  if (!element || !url) return;
  element.style.backgroundImage = `url("${url}")`;
};

const updateProfileCard = (user) => {
  if (!profileCard || !user) return;
  profileCard.href = "#create";
  const displayName = user.personaname && !String(user.personaname).startsWith("Steam ")
    ? user.personaname
    : "Steam Profile";
  if (profileName) profileName.textContent = displayName;
  if (skinProfileName) skinProfileName.textContent = displayName;
  setAvatarImage(profileAvatar, user.avatar);
  setAvatarImage(skinProfileAvatar, user.avatar);
};

const updateSkinPreview = () => {
  const count = currentLoadout.size;
  if (skinPreviewWeapon) skinPreviewWeapon.textContent = "Loadout";
  if (skinPreviewName) skinPreviewName.textContent = count === 1 ? "1 selected" : `${count} selected`;
};

const skinKey = (skin) => {
  if (skin.weapon === "Knife") return "Knife";
  if (skin.weapon === "Gloves") return "Gloves";
  if (skin.weapon === "Music Kit") return "Music Kit";
  return skin.classname || skin.weapon;
};

const cardSkinKey = (card) => skinKey({
  weapon: card.dataset.weapon || "AK-47",
  name: card.dataset.skin || "",
  classname: card.dataset.classname || "",
});

const cardCategory = (card) => {
  if (card.dataset.category) return card.dataset.category;
  const weapon = (card.dataset.weapon || "").toLowerCase();
  if (weapon === "agent") return "agents";
  if (weapon === "music kit") return "music";
  return "skins";
};

const cardMatchesFilter = (card) => {
  const category = cardCategory(card);
  const weapon = (card.dataset.weapon || "").toLowerCase();
  const filter = activeSkinFilter.toLowerCase();
  const query = skinSearchInput?.value.trim().toLowerCase() || "";
  const text = `${card.dataset.weapon || ""} ${card.dataset.skin || ""} ${card.querySelector("small")?.textContent || ""}`.toLowerCase();

  if (activeSkinSection !== "all" && category !== activeSkinSection) return false;
  if (query && !text.includes(query)) return false;
  if (filter === "all") return true;
  if (filter === "agents") return category === "agents";
  if (filter === "music") return category === "music";
  if (filter === "ak") return weapon.includes("ak");
  if (filter === "m4") return weapon.includes("m4");
  if (filter === "pistol") return ["desert eagle", "usp-s", "glock-18"].includes(card.dataset.weapon || "");
  return weapon.includes(filter);
};

const applySkinFilters = () => {
  skinCards.forEach((card) => {
    card.hidden = !cardMatchesFilter(card);
  });
};

const renderSelectedLoadout = () => {
  if (!selectedLoadout) return;
  selectedLoadout.innerHTML = "";

  if (!currentLoadout.size) {
    const empty = document.createElement("span");
    empty.className = "loadout-empty";
    empty.textContent = "Choose several skins, then save the full loadout.";
    selectedLoadout.append(empty);
    updateSkinPreview();
    return;
  }

  currentLoadout.forEach((skin, key) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "loadout-chip";
    chip.dataset.key = key;
    chip.innerHTML = `<strong>${skin.weapon}</strong><span>${skin.name}</span><em>Remove</em>`;
    chip.addEventListener("click", () => {
      currentLoadout.delete(key);
      syncSkinCardStates();
      renderSelectedLoadout();
    });
    selectedLoadout.append(chip);
  });

  updateSkinPreview();
};

const syncSkinCardStates = () => {
  skinCards.forEach((card) => {
    const key = cardSkinKey(card);
    const selected = currentLoadout.get(key);
    card.classList.toggle("is-active", Boolean(selected && selected.name === card.dataset.skin && selected.weapon === card.dataset.weapon));
  });
};

const addSkinToLoadout = (skin) => {
  currentLoadout.set(skinKey(skin), skin);
  syncSkinCardStates();
  renderSelectedLoadout();
};

const setSkinStatus = (message, type = "") => {
  if (!skinStatus) return;
  skinStatus.textContent = message;
  skinStatus.classList.toggle("is-ok", type === "ok");
  skinStatus.classList.toggle("is-error", type === "error");
};

const applyCurrentSkin = async () => {
  if (!currentUser) {
    window.location.href = `${apiBase}/auth/steam`;
    return;
  }

  if (!currentLoadout.size) {
    const selectedOption = skinNameSelect?.selectedOptions?.[0];
    addSkinToLoadout({
      weapon: skinWeaponSelect?.value || "AK-47",
      name: skinNameSelect?.value || "Neon Rider",
      classname: selectedOption?.dataset.classname || "",
      paintKit: Number(selectedOption?.dataset.paintKit || 0),
    });
  }

  try {
    const skins = Array.from(currentLoadout.values());
    for (const skin of skins) {
      const response = await fetch(`${apiBase}/api/skins`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(skin),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Skin save failed");
      currentSkin = payload.skin;
    }
    setSkinStatus(`Full loadout saved: ${skins.length} items. It syncs to the CS2 server in a few seconds; use !wp or reconnect if you are already in game.`, "ok");
    refreshLobby();
  } catch (error) {
    setSkinStatus("Loadout save failed. Check Steam login and backend.", "error");
  }
};

const selectSkinCard = (card) => {
  const skin = {
    weapon: card.dataset.weapon || "AK-47",
    name: card.dataset.skin || "Neon Rider",
    classname: card.dataset.classname || "",
    paintKit: Number(card.dataset.paintKit || 0),
  };
  if (skinWeaponSelect) skinWeaponSelect.value = skin.weapon;
  if (skinNameSelect) skinNameSelect.value = skin.name;
  addSkinToLoadout(skin);
  setSkinStatus(`${skin.weapon} | ${skin.name} added to loadout.`, "ok");
};

const createPlayerSlot = (member, index) => {
  const slot = document.createElement("div");
  slot.className = `team-slot${member ? " is-filled" : ""}`;

  const avatar = document.createElement("span");
  avatar.className = "player-avatar";
  setAvatarImage(avatar, member?.avatar);

  const body = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = member?.name || "Empty";
  const meta = document.createElement("small");
  meta.textContent = member ? "Ready" : `Slot ${index + 1}`;
  body.append(name, meta);
  if (member?.skin) {
    const skin = document.createElement("span");
    skin.className = "skin-tag";
    skin.textContent = `${member.skin.weapon} | ${member.skin.name}`;
    body.append(skin);
  }

  slot.append(avatar, body);
  return slot;
};

const renderTeam = (target, members, size = 5) => {
  if (!target) return;
  target.innerHTML = "";
  for (let index = 0; index < size; index += 1) {
    target.append(createPlayerSlot(members[index], index));
  }
};

const renderSpectators = (members) => {
  if (!spectatorList) return;
  spectatorList.innerHTML = "";

  if (!members.length) {
    const empty = document.createElement("div");
    empty.className = "spectator-card is-empty";
    empty.append(createPlayerSlot(null, 0).firstElementChild);
    const body = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = "No spectators";
    const meta = document.createElement("small");
    meta.textContent = "Invite players";
    body.append(name, meta);
    empty.append(body);
    spectatorList.append(empty);
    return;
  }

  members.forEach((member) => {
    const card = document.createElement("div");
    card.className = "spectator-card";
    const avatar = document.createElement("span");
    avatar.className = "player-avatar";
    setAvatarImage(avatar, member.avatar);
    const body = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = member.name || "Player";
    const meta = document.createElement("small");
    meta.textContent = "Spectator";
    body.append(name, meta);
    if (member.skin) {
      const skin = document.createElement("span");
      skin.className = "skin-tag";
      skin.textContent = `${member.skin.weapon} | ${member.skin.name}`;
      body.append(skin);
    }
    card.append(avatar, body);
    spectatorList.append(card);
  });
};

const showLobbyInvite = (server) => {
  if (!server) return;
  activeLobby = server;

  if (lobbyOutput && inviteText) {
    inviteText.textContent = server.inviteText || `${server.connect}\n${server.lobbyUrl || window.location.href}`;
    lobbyOutput.hidden = false;
  }

  if (steamConnectButton) {
    steamConnectButton.href = server.steamConnect || "#";
    steamConnectButton.classList.toggle("is-disabled", !server.steamConnect);
  }

  if (!siteLobby) return;
  siteLobby.classList.add("has-settings");
  const members = server.members || [];
  const team1 = members.filter((member) => member.team === "team1").slice(0, 5);
  const team2 = members.filter((member) => member.team === "team2").slice(0, 5);
  const spectators = members.filter((member) => !["team1", "team2"].includes(member.team));
  const playerCount = team1.length + team2.length;

  siteLobby.hidden = false;
  const teamSize = Number(server.teamSize || server.settings?.teamSize || 5);
  const maxPlayers = Number(server.maxPlayers || server.settings?.maxPlayers || teamSize * 2);
  lobbyMapName.textContent = server.map || "Mirage";
  lobbyIdLabel.textContent = `Lobby ID #${String(server.id || "000000").slice(-6).toUpperCase()}`;
  lobbyModeLabel.textContent = server.mode || "Competitive";
  lobbyWaiting.textContent = playerCount >= maxPlayers ? `Ready to play ${maxPlayers}/${maxPlayers}` : `Waiting for players ${playerCount}/${maxPlayers}`;
  team1Count.textContent = `${team1.length} / ${teamSize}`;
  team2Count.textContent = `${team2.length} / ${teamSize}`;
  applyMapPreview(lobbyMapCard, server.map);
  renderTeam(team1Slots, team1, teamSize);
  renderTeam(team2Slots, team2, teamSize);
  renderSpectators(spectators);
  renderMatchSettings(server.settings || {});
};

const setSettingText = (id, value) => {
  const element = document.querySelector(`#${id}`);
  if (element) element.textContent = value;
};

const setSettingToggle = (id, value) => {
  const element = document.querySelector(`#${id}`);
  if (!element) return;
  element.textContent = value ? "OK" : "NO";
  element.classList.toggle("is-off", !value);
};

const renderMatchSettings = (settings) => {
  setSettingText("setting-mode", settings.mode || "competitive");
  setSettingText("setting-lobby", settings.lobby || "closed");
  setSettingText("setting-map-selection", settings.mapSelection || "Selected");
  setSettingText("setting-map", settings.map || "de_mirage");
  setSettingText("setting-region", settings.region ? `GE ${settings.region}` : "GE Tbilisi - 8 ms");
  setSettingText("setting-team-selection", settings.teamSelection || "Knife round");
  setSettingText("setting-voice", settings.voiceChat || "Allies hear allies");
  setSettingToggle("setting-free-team", settings.freeTeamSelection !== false);
  setSettingToggle("setting-bots", Boolean(settings.bots));
  setSettingToggle("setting-ready", settings.readyCheck !== false);
  setSettingToggle("setting-additional", Boolean(settings.additionalSettings));
  setSettingToggle("setting-fun", Boolean(settings.funSettings));
};

const serverPlayerCount = (server) => (server.members || []).length;

const renderLiveServers = (servers = cachedServers) => {
  cachedServers = servers;
  if (!liveServerList) return;

  const visibleServers = servers.filter((server) => {
    const modeMatches = activeRoomFilter === "all" || server.mode === activeRoomFilter;
    const category = server.settings?.lobby || "closed";
    const region = server.settings?.region || "Tbilisi";
    const query = serverSearchFilter?.value.trim().toLowerCase() || "";
    const searchable = `${server.id || ""} ${server.mode || ""} ${server.map || ""} ${server.owner || ""} ${server.connect || ""}`.toLowerCase();
    const isFull = serverPlayerCount(server) >= 10;

    if (!modeMatches) return false;
    if (serverCategoryFilter?.value !== "all" && category !== serverCategoryFilter?.value) return false;
    if (serverLocationFilter?.value !== "all" && !region.includes(serverLocationFilter?.value || "")) return false;
    if (serverMapFilter?.value !== "all" && server.map !== serverMapFilter?.value) return false;
    if (serverHideFullFilter?.checked && isFull) return false;
    if (query && !searchable.includes(query)) return false;
    return true;
  });

  liveServerList.innerHTML = "";
  if (!visibleServers.length) {
    const empty = document.createElement("div");
    empty.className = "live-server-empty";
    empty.innerHTML = activeRoomFilter === "all"
      ? `<strong>No live lobbies right now.</strong><span>Start a new room and the IP appears here for everyone in the cafe.</span><div class="empty-actions"><a href="#create">Create 5v5 lobby</a><a href="#pricing">Unlock Premium</a></div>`
      : `<strong>No ${activeRoomFilter} lobbies are active right now.</strong><span>Choose another mode or start the first ${activeRoomFilter} room.</span><div class="empty-actions"><a href="#create">Create lobby</a></div>`;
    liveServerList.append(empty);
    return;
  }

  visibleServers.forEach((server) => {
    const row = document.createElement("article");
    row.className = "live-server-row";
    row.dataset.lobbyId = server.id;
    row.innerHTML = `
      <div class="live-server-map">
        <strong>${server.map || "Mirage"}</strong>
      </div>
      <div class="live-server-meta">
        <span>#${String(server.id || "").slice(-6).toUpperCase()} / ${server.mode || "5v5"} / ${server.settings?.lobby || "closed"}</span>
        <strong>${server.name || `Arena X #${String(server.id || "").slice(-6).toUpperCase()}`}</strong>
        <small>${server.settings?.region || "GE Tbilisi"} / ${server.status || "starting"} / ${serverPlayerCount(server)}/10 players</small>
      </div>
      <code>${server.connect || "Waiting for server IP"}</code>
      <div class="live-server-actions">
        <button type="button" data-live-action="copy">Copy</button>
        <button type="button" data-live-action="open">Open</button>
      </div>
    `;
    liveServerList.append(row);
    applyMapPreview(row.querySelector(".live-server-map"), server.map);
  });
};

const toggleSettingValue = (button, forcedValue) => {
  const isOn = typeof forcedValue === "boolean" ? forcedValue : button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(isOn));
  button.classList.toggle("is-on", isOn);
  button.textContent = isOn ? "OK" : "NO";
};

const readSettingToggle = (name) => {
  const button = document.querySelector(`[data-setting-toggle="${name}"]`);
  return button?.getAttribute("aria-pressed") === "true";
};

const selectedMatchSettings = () => ({
  mode: createSettingMode?.value || "competitive",
  lobby: createSettingLobby?.value || "closed",
  mapSelection: createSettingMapSelection?.value || "Selected",
  map: createSettingMap?.value || mapSelect?.value || "Mirage",
  region: createSettingRegion?.value || "Tbilisi - 8 ms",
  freeTeamSelection: readSettingToggle("freeTeamSelection"),
  bots: readSettingToggle("bots"),
  teamSelection: createSettingTeamSelection?.value || "Knife round",
  voiceChat: createSettingVoice?.value || "Allies hear allies",
  readyCheck: readSettingToggle("readyCheck"),
  additionalSettings: readSettingToggle("additionalSettings"),
  funSettings: readSettingToggle("funSettings"),
});

const settingModeToCreateMode = {
  competitive: "5v5",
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

const settingModeToPublicMode = (mode) => settingModeToCreateMode[String(mode || "").toLowerCase()] || "5v5";

const syncCreateSettings = () => {
  applyModeMapRules();
  if (createSettingMap && mapSelect) createSettingMap.value = mapSelect.value;
  if (createSettingMode && modeSelect) {
    const config = modeConfigFor(modeSelect.value);
    const mode = String(config.settingsMode || (modeSelect.value.toLowerCase() === "5v5" ? "competitive" : modeSelect.value)).toLowerCase();
    createSettingMode.value = [...createSettingMode.options].some((option) => option.value === mode) ? mode : "competitive";
  }
  updateCreateSummary();
};

const animateCounter = (counter) => {
  const target = Number(counter.dataset.count);
  const duration = 1000;
  const start = performance.now();

  const tick = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    counter.textContent = Math.round(target * eased).toLocaleString("en-US").replaceAll(",", " ");
    if (progress < 1) requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
};

const counterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      animateCounter(entry.target);
      counterObserver.unobserve(entry.target);
    });
  },
  { threshold: 0.5 },
);

counters.forEach((counter) => counterObserver.observe(counter));

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.14 },
);

revealItems.forEach((item) => revealObserver.observe(item));

const navObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      sideLinks.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`);
      });
    });
  },
  { rootMargin: "-38% 0px -54% 0px", threshold: 0 },
);

sections.forEach((section) => navObserver.observe(section));

const setLanguage = (language) => {
  currentLanguage = language;
  document.documentElement.lang = language;

  translatableItems.forEach((item) => {
    item.textContent = item.dataset[language];
  });

  langButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.lang === language);
  });

  if (currentUser) {
    setStatus(
      `Steam signed in: ${currentUser.personaname || currentUser.steamid}`,
      `Steam signed in: ${currentUser.personaname || currentUser.steamid}`,
      "ok",
    );
  }
};

langButtons.forEach((button) => {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
});

modeCards.forEach((card) => {
  card.addEventListener("click", () => {
    modeCards.forEach((modeCard) => modeCard.classList.toggle("is-active", modeCard === card));
    const mode = card.dataset.mode || card.querySelector("span")?.textContent?.trim();
    const hasMode = modeSelect && [...modeSelect.options].some((option) => option.value === mode);
    if (hasMode) modeSelect.value = mode;
    syncCreateSettings();
  });
});

const selectedServerPayload = () => {
  const settings = selectedMatchSettings();
  const selectedMode = settingModeToPublicMode(settings.mode);
  const selectedMap = settings.map || mapSelect?.value || "Mirage";
  const config = modeConfigFor(selectedMode);

  if (modeSelect && [...modeSelect.options].some((option) => option.value === selectedMode)) {
    modeSelect.value = selectedMode;
  }
  if (mapSelect && [...mapSelect.options].some((option) => option.value === selectedMap)) {
    mapSelect.value = selectedMap;
  }

  return {
    mode: selectedMode,
    map: selectedMap,
    pc: "PC 01",
    skin: "Premium Skinchanger locked",
    settings: {
      ...settings,
      teamSize: config.teamSize,
      maxPlayers: config.maxPlayers,
      launchAlias: config.launchAlias,
    },
  };
};

const fetchLobby = async (lobbyId) => {
  const response = await fetch(`${apiBase}/api/lobbies/${encodeURIComponent(lobbyId)}`, { credentials: "include" });
  if (!response.ok) throw new Error("Lobby not found");
  const payload = await response.json();
  return payload.lobby;
};

const refreshLobby = async () => {
  if (!activeLobby?.id) return;
  try {
    const lobby = await fetchLobby(activeLobby.id);
    showConnectCommand(lobby.connect);
    showLobbyInvite(lobby);
  } catch (error) {
    window.clearInterval(lobbyRefreshTimer);
  }
};

const startLobbyRefresh = () => {
  window.clearInterval(lobbyRefreshTimer);
  lobbyRefreshTimer = window.setInterval(refreshLobby, 2500);
};

const loadServers = async () => {
  try {
    if (requestedLobbyId) {
      const lobby = await fetchLobby(requestedLobbyId);
      updateLiveStats(deriveStats([lobby]));
      renderLiveServers([lobby]);
      showConnectCommand(lobby.connect);
      showLobbyInvite(lobby);
      startLobbyRefresh();
      return;
    }

    const response = await fetch(`${apiBase}/api/servers`, { credentials: "include" });
    const payload = await response.json();
    renderLiveServers(payload.servers || []);
    updateLiveStats(payload.stats || deriveStats(payload.servers || []));
    const latestServer = payload.servers?.[0];
    if (latestServer?.connect) {
      showConnectCommand(latestServer.connect);
      showLobbyInvite(latestServer);
      startLobbyRefresh();
    }
  } catch (error) {
    if (requestedLobbyId) {
      setStatus("Lobby was not found or already ended.", "Lobby was not found or already ended.", "error");
    }
  }
};

const loadStats = async () => {
  try {
    const response = await fetch(`${apiBase}/api/stats`, { credentials: "include" });
    if (!response.ok) return;
    const stats = await response.json();
    updateLiveStats(stats);
  } catch {
    updateLiveStats({ playersRightNow: 0, liveServers: 0 });
  }
};

const loadAdminOverview = async () => {
  if (!adminOverview) return;

  try {
    const response = await fetch(`${apiBase}/api/admin/overview`, { credentials: "include" });
    if (!response.ok) return;
    const payload = await response.json();
    adminOverview.innerHTML = `
      <span><b>${payload.stats?.liveServers || 0}</b><small>servers</small></span>
      <span><b>${payload.users?.total || 0}</b><small>users</small></span>
      <span><b>${payload.regions?.length || 0}</b><small>regions</small></span>
      <span><b>${payload.plugin?.state || "unavailable"}</b><small>plugin</small></span>
    `;
  } catch {
    adminOverview.innerHTML = "<span><b>offline</b><small>admin API</small></span>";
  }
};

const loadMe = async () => {
  try {
    const response = await fetch(`${apiBase}/api/me`, { credentials: "include" });
    const payload = await response.json();
      currentUser = payload.user;
      currentSkin = payload.skin;
      updatePremiumState(payload.premium);

    if (currentUser) {
      updateProfileCard(currentUser);
      const savedSkins = payload.loadout?.weapons ? Object.values(payload.loadout.weapons) : currentSkin ? [currentSkin] : [];
      currentLoadout.clear();
      savedSkins.forEach((skin) => currentLoadout.set(skinKey(skin), skin));
      if (currentSkin) {
        if (skinWeaponSelect) skinWeaponSelect.value = currentSkin.weapon;
        if (skinNameSelect) skinNameSelect.value = currentSkin.name;
      }
      syncSkinCardStates();
      renderSelectedLoadout();
      steamLinks.forEach((link) => {
        link.href = "#create";
        link.setAttribute("aria-label", currentUser.personaname || currentUser.steamid);
      });
      setStatus(
        `Steam signed in: ${currentUser.personaname || currentUser.steamid}`,
        `Steam signed in: ${currentUser.personaname || currentUser.steamid}`,
        "ok",
      );
      loadServers();
      return;
    }

    setStatus(
      "After Steam login you can create or join a lobby.",
      "After Steam login you can create or join a lobby.",
    );
    updatePremiumState(payload.premium);
    loadServers();
  } catch (error) {
    setStatus("Backend is not running. Start it with: npm start", "Backend is not running. Start it with: npm start", "error");
  }
};

const createServer = async () => {
  if (!currentUser) {
    window.location.href = `${apiBase}/auth/steam`;
    return;
  }

  const payload = selectedServerPayload();
  const config = modeConfigFor(payload.mode);
  const confirmed = window.confirm(
    [
      `Create ${payload.mode} lobby?`,
      `Map: ${payload.map}`,
      `Players: ${config.maxPlayers} (${config.teamSize}v${config.teamSize})`,
      `Region: ${payload.settings.region}`,
      `Lobby: ${payload.settings.lobby}`,
    ].join("\n"),
  );
  if (!confirmed) {
    setStatus("Lobby creation cancelled.", "Lobby creation cancelled.");
    return;
  }

  setStatus("Creating lobby and server...", "Creating lobby and server...");

  try {
    const response = await fetch(`${apiBase}/api/servers`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await parseApiResponse(response);
    if (!response.ok) throw new Error(result.error || "Lobby creation failed");

    setStatus(
      result.server.status === "queued"
        ? `Lobby queued: ${result.server.mode} / ${result.server.map} / waiting for lobby agent on the CS2 PC`
        : `Lobby ready: ${result.server.mode} / ${result.server.map} / ${result.server.pc}`,
      result.server.status === "queued"
        ? `Lobby queued: ${result.server.mode} / ${result.server.map} / waiting for lobby agent on the CS2 PC`
        : `Lobby ready: ${result.server.mode} / ${result.server.map} / ${result.server.pc}`,
      "ok",
    );
    showConnectCommand(result.server.connect);
    showLobbyInvite(result.server);
    startLobbyRefresh();
    window.history.replaceState({}, "", `?lobby=${encodeURIComponent(result.server.id)}#create`);
  } catch (error) {
    setStatus(error.message || "Could not create lobby. Check the backend terminal.", "Could not create lobby. Check the backend terminal.", "error");
  }
};

const joinLobby = async (team = "spectator") => {
  const lobbyId = activeLobby?.id || requestedLobbyId;
  if (!lobbyId) {
    setStatus("Create a lobby or open an invite link first.", "Create a lobby or open an invite link first.", "error");
    return;
  }

  if (!currentUser) {
    window.location.href = `${apiBase}/auth/steam`;
    return;
  }

  try {
    const response = await fetch(`${apiBase}/api/lobbies/${encodeURIComponent(lobbyId)}/join`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ team }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Join failed");

    setStatus("You are in the lobby. The IP is visible to everyone.", "You are in the lobby. The IP is visible to everyone.", "ok");
    showConnectCommand(payload.lobby.connect);
    showLobbyInvite(payload.lobby);
    startLobbyRefresh();
  } catch (error) {
    setStatus(error.message || "Could not join. The lobby may be closed.", error.message || "Could not join. The lobby may be closed.", "error");
  }
};

const deleteLobby = async () => {
  if (!activeLobby?.id) return;
  try {
    const response = await fetch(`${apiBase}/api/lobbies/${encodeURIComponent(activeLobby.id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!response.ok) throw new Error("Delete failed");
    window.clearInterval(lobbyRefreshTimer);
    activeLobby = null;
    siteLobby.hidden = true;
    lobbyOutput.hidden = true;
    connectOutput.hidden = true;
    window.history.replaceState({}, "", "#create");
    setStatus("Lobby deleted and match ended.", "Lobby deleted and match ended.", "ok");
  } catch (error) {
    setStatus("Only the creator can delete this lobby.", "Only the creator can delete this lobby.", "error");
  }
};

const copyText = async (text, button, label = "Copy") => {
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    const selection = window.getSelection();
    const range = document.createRange();
    const target = button === copyInviteButton ? inviteText : connectCommand;
    range.selectNodeContents(target);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  button?.classList.add("is-copied");
  if (button) {
    button.textContent = "Copied";
    window.setTimeout(() => {
      button.classList.remove("is-copied");
      button.textContent = label;
    }, 1400);
  }
};

const parseApiResponse = async (response) => {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 180) };
  }
};

const lobbyLink = () => activeLobby?.lobbyUrl || window.location.href;
const copyConnectCommand = () => copyText(connectCommand?.textContent, copyConnectButton, "Copy");
const copyInviteText = () => copyText(inviteText?.textContent, copyInviteButton, "Copy invite");
const copyLobbyLink = () => copyText(lobbyLink(), copyLobbyLinkButton, "+ Invite player");

createServerButton?.addEventListener("click", createServer);
joinTeamButtons.forEach((button) => {
  button.addEventListener("click", () => joinLobby(button.dataset.team));
});
deleteLobbyButton?.addEventListener("click", deleteLobby);
copyConnectButton?.addEventListener("click", copyConnectCommand);
copyInviteButton?.addEventListener("click", copyInviteText);
copyLobbyLinkButton?.addEventListener("click", copyLobbyLink);
trialButton?.addEventListener("click", startTrial);
liveServerList?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-live-action]");
  const row = event.target.closest(".live-server-row");
  if (!button || !row) return;

  const server = cachedServers.find((item) => item.id === row.dataset.lobbyId);
  if (!server) return;

  if (button.dataset.liveAction === "copy") {
    copyText(server.connect || "", button, "Copy");
    return;
  }

  activeLobby = server;
  showConnectCommand(server.connect);
  showLobbyInvite(server);
  startLobbyRefresh();
  document.querySelector("#create")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
roomFilterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeRoomFilter = button.dataset.roomFilter || "all";
    roomFilterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    renderLiveServers();
  });
});
[serverCategoryFilter, serverLocationFilter, serverMapFilter, serverHideFullFilter, serverSearchFilter].forEach((control) => {
  control?.addEventListener("input", () => renderLiveServers());
  control?.addEventListener("change", () => renderLiveServers());
});
createSettingButtons.forEach((button) => {
  button.addEventListener("click", () => {
    toggleSettingValue(button);
    updateCreateSummary();
  });
});
modeSelect?.addEventListener("change", syncCreateSettings);
mapSelect?.addEventListener("change", syncCreateSettings);
createSettingMode?.addEventListener("change", () => {
  if (!modeSelect) return;
  const mode = settingModeToCreateMode[createSettingMode.value] || "5v5";
  if ([...modeSelect.options].some((option) => option.value === mode)) modeSelect.value = mode;
  syncCreateSettings();
});
createSettingMap?.addEventListener("change", () => {
  if (mapSelect) mapSelect.value = createSettingMap.value;
  syncCreateSettings();
});
createSettingLobby?.addEventListener("change", updateCreateSummary);
createSettingRegion?.addEventListener("change", updateCreateSummary);
createSettingTeamSelection?.addEventListener("change", updateCreateSummary);
skinWeaponSelect?.addEventListener("change", updateSkinPreview);
skinNameSelect?.addEventListener("change", () => {
  const selectedOption = skinNameSelect.selectedOptions?.[0];
  if (selectedOption?.dataset.weapon && skinWeaponSelect) {
    skinWeaponSelect.value = selectedOption.dataset.weapon;
  }
  updateSkinPreview();
});
addSkinButton?.addEventListener("click", () => {
  const selectedOption = skinNameSelect?.selectedOptions?.[0];
  const skin = {
    weapon: skinWeaponSelect?.value || "AK-47",
    name: skinNameSelect?.value || "Neon Rider",
    classname: selectedOption?.dataset.classname || "",
    paintKit: Number(selectedOption?.dataset.paintKit || 0),
  };
  addSkinToLoadout(skin);
  setSkinStatus(`${skin.weapon} | ${skin.name} added to loadout.`, "ok");
});
skinCards.forEach((card) => {
  card.addEventListener("click", () => selectSkinCard(card));
});
applySkinButton?.addEventListener("click", applyCurrentSkin);
weaponFilterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    weaponFilterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    activeSkinFilter = button.dataset.filter || button.textContent.trim().toLowerCase();
    if (activeSkinFilter === "agents") activeSkinSection = "agents";
    if (activeSkinFilter === "music") activeSkinSection = "music";
    if (!["agents", "music"].includes(activeSkinFilter) && activeSkinSection !== "skins") {
      activeSkinSection = "skins";
    }
    skinSectionButtons.forEach((item) => item.classList.toggle("is-active", item.dataset.skinSection === activeSkinSection));
    applySkinFilters();
  });
});
skinSearchInput?.addEventListener("input", () => {
  applySkinFilters();
});
skinSectionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeSkinSection = button.dataset.skinSection || "skins";
    activeSkinFilter = activeSkinSection === "agents" ? "agents" : activeSkinSection === "music" ? "music" : "all";
    skinSectionButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    weaponFilterButtons.forEach((item) => {
      const itemFilter = item.dataset.filter || item.textContent.trim().toLowerCase();
      item.classList.toggle("is-active", itemFilter === activeSkinFilter);
    });
    applySkinFilters();
  });
});
hydrateSkinImages();
renderSelectedLoadout();
applySkinFilters();
syncCreateSettings();
setLanguage("en");
loadPlatformConfig();
loadPluginStatus();
loadAdminOverview();
loadStats();
loadMe();
const routedAnchor = routeAnchors[window.location.pathname] || (window.location.pathname.startsWith("/servers/") ? "create" : "");
if (routedAnchor) {
  window.requestAnimationFrame(() => document.getElementById(routedAnchor)?.scrollIntoView({ block: "start" }));
}
