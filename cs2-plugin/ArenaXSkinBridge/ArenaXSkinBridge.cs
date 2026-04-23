using System.Net.Http.Json;
using System.Text.Json.Serialization;
using CounterStrikeSharp.API;
using CounterStrikeSharp.API.Core;
using CounterStrikeSharp.API.Core.Attributes;
using CounterStrikeSharp.API.Modules.Timers;
using CounterStrikeSharp.API.Modules.Utils;
using Microsoft.Extensions.Logging;

namespace ArenaXSkinBridge;

[MinimumApiVersion(80)]
public sealed class ArenaXSkinBridge : BasePlugin
{
    private readonly HttpClient _http = new();
    private readonly Dictionary<string, PlayerSkinSelection> _skins = new();
    private readonly Dictionary<ulong, string> _lastApplied = new();
    private readonly Dictionary<ulong, string> _lastAgentApplied = new();
    private long _nextItemId = 9000000000;
    private string _exportUrl = "http://127.0.0.1:3000/api/skins/export";

    public override string ModuleName => "Arena X Skin Bridge";
    public override string ModuleVersion => "0.1.0";
    public override string ModuleAuthor => "Arena X";
    public override string ModuleDescription => "Applies Arena X website skin selections on the CS2 server.";

    public override void Load(bool hotReload)
    {
        var envUrl = Environment.GetEnvironmentVariable("ARENA_X_SKIN_EXPORT_URL");
        if (!string.IsNullOrWhiteSpace(envUrl))
        {
            _exportUrl = envUrl;
        }

        AddTimer(5.0f, RefreshSelections, TimerFlags.REPEAT | TimerFlags.STOP_ON_MAPCHANGE);
        AddTimer(2.0f, ApplySelectionsToPlayers, TimerFlags.REPEAT | TimerFlags.STOP_ON_MAPCHANGE);

        RegisterEventHandler<EventPlayerSpawn>((@event, info) =>
        {
            var player = @event.Userid;
            if (player is null || !player.IsValid || player.IsBot)
            {
                return HookResult.Continue;
            }

            AddTimer(0.35f, () => ApplySelection(player));
            AddTimer(0.75f, () => ApplySelection(player));
            return HookResult.Continue;
        });

        Logger.LogInformation("Arena X Skin Bridge loaded. Reading {Url}", _exportUrl);
    }

    public override void Unload(bool hotReload)
    {
        _http.Dispose();
    }

    private void RefreshSelections()
    {
        _ = Task.Run(async () =>
        {
            try
            {
                var payload = await _http.GetFromJsonAsync<SkinExport>(_exportUrl);
                if (payload?.Skins is null)
                {
                    return;
                }

                lock (_skins)
                {
                    _skins.Clear();
                    foreach (var item in payload.Skins)
                    {
                        _skins[item.Key] = item.Value;
                    }
                }
            }
            catch (Exception ex)
            {
                Logger.LogWarning(ex, "Could not refresh Arena X skin selections");
            }
        });
    }

    private void ApplySelectionsToPlayers()
    {
        foreach (var player in Utilities.GetPlayers())
        {
            ApplySelection(player);
        }
    }

    private void ApplySelection(CCSPlayerController player)
    {
        if (!player.IsValid || player.IsBot)
        {
            return;
        }

        PlayerSkinSelection? playerSkins;
        lock (_skins)
        {
            _skins.TryGetValue(player.SteamID.ToString(), out playerSkins);
        }

        if (playerSkins is null)
        {
            return;
        }

        var pawn = player.PlayerPawn.Value;
        if (pawn is null || !pawn.IsValid)
        {
            return;
        }

        ApplyAgentSelection(player, pawn, playerSkins);

        var weapons = pawn?.WeaponServices?.MyWeapons;
        if (weapons is null)
        {
            return;
        }

        foreach (var weaponHandle in weapons)
        {
            var weapon = weaponHandle.Value;
            if (weapon is null || !weapon.IsValid)
            {
                continue;
            }

            var selection = FindSelectionForWeapon(weapon.DesignerName, playerSkins);
            if (selection is null || string.IsNullOrWhiteSpace(selection.Classname) || selection.PaintKit <= 0)
            {
                continue;
            }

            ApplyWeaponSkinFields(player, weapon, selection);

            var appliedKey = $"{selection.Weapon}:{selection.Name}:{selection.PaintKit}";
            if (!_lastApplied.TryGetValue(player.SteamID, out var previous) || previous != appliedKey)
            {
                _lastApplied[player.SteamID] = appliedKey;
                Logger.LogInformation(
                    "Applied {Weapon} | {Skin} ({PaintKit}) to {Player} on {Entity}",
                    selection.Weapon,
                    selection.Name,
                    selection.PaintKit,
                    player.PlayerName,
                    weapon.DesignerName
                );
            }

        }
    }

    private void ApplyWeaponSkinFields(CCSPlayerController player, CBasePlayerWeapon weapon, SkinSelection selection)
    {
        var item = weapon.AttributeManager.Item;

        item.AttributeList.Attributes.RemoveAll();
        item.NetworkedDynamicAttributes.Attributes.RemoveAll();
        UpdateEconItemId(item);

        item.AccountID = (uint)player.SteamID;
        item.EntityQuality = selection.StatTrak >= 0 ? 9 : 0;
        item.CustomName = $"Arena X {selection.Name}";

        weapon.FallbackPaintKit = selection.PaintKit;
        weapon.FallbackSeed = selection.Seed;
        weapon.FallbackWear = selection.Wear;
        weapon.FallbackStatTrak = selection.StatTrak;
        weapon.OriginalOwnerXuidLow = (uint)(player.SteamID & 0xffffffff);
        weapon.OriginalOwnerXuidHigh = (uint)(player.SteamID >> 32);

        if (selection.Weapon == "Knife")
        {
            var defIndex = selection.DefIndex > 0 ? selection.DefIndex : KnifeDefIndexFromClassname(selection.Classname);
            if (defIndex <= 0)
            {
                Logger.LogWarning("Skipping invalid knife selection {Name} / {Classname}", selection.Name, selection.Classname);
                return;
            }

            weapon.AcceptInput("ChangeSubclass", value: defIndex.ToString());
            item.ItemDefinitionIndex = (ushort)defIndex;
            item.EntityQuality = 3;
        }

        weapon.AcceptInput("SetBodygroup", value: "body,0");
        Utilities.SetStateChanged(weapon, "CEconEntity", "m_AttributeManager");
        Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackPaintKit");
        Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackSeed");
        Utilities.SetStateChanged(weapon, "CEconEntity", "m_flFallbackWear");
        Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackStatTrak");
    }

    private void ApplyAgentSelection(CCSPlayerController player, CCSPlayerPawn pawn, PlayerSkinSelection playerSkins)
    {
        var currentTeam = player.Team;
        var desiredTeam = currentTeam == CsTeam.CounterTerrorist ? "ct" : currentTeam == CsTeam.Terrorist ? "t" : "";
        var agent = playerSkins.Weapons.Values.FirstOrDefault((skin) =>
            skin.Weapon == "Agent" &&
            (string.IsNullOrWhiteSpace(skin.Team) || string.Equals(skin.Team, desiredTeam, StringComparison.OrdinalIgnoreCase))
        );
        if (agent is null || string.IsNullOrWhiteSpace(agent.Classname))
        {
            return;
        }

        var appliedKey = $"{desiredTeam}:{agent.Name}:{agent.Classname}";
        if (_lastAgentApplied.TryGetValue(player.SteamID, out var previous) && previous == appliedKey)
        {
            return;
        }

        try
        {
            pawn.SetModel(agent.Classname);
            _lastAgentApplied[player.SteamID] = appliedKey;
            Logger.LogInformation("Applied agent {Agent} ({Model}) to {Player}", agent.Name, agent.Classname, player.PlayerName);
        }
        catch (Exception ex)
        {
            Logger.LogWarning(ex, "Could not apply agent {Agent} ({Model}) to {Player}", agent.Name, agent.Classname, player.PlayerName);
        }
    }

    private static int KnifeDefIndexFromClassname(string classname)
    {
        return classname switch
        {
            "weapon_bayonet" => 500,
            "weapon_knife_css" => 503,
            "weapon_knife_flip" => 505,
            "weapon_knife" => 506,
            "weapon_knife_gut" => 506,
            "weapon_knife_karambit" => 507,
            "weapon_knife_m9_bayonet" => 508,
            "weapon_knife_tactical" => 509,
            "weapon_knife_falchion" => 512,
            "weapon_knife_survival_bowie" => 514,
            "weapon_knife_butterfly" => 515,
            "weapon_knife_push" => 516,
            "weapon_knife_cord" => 517,
            "weapon_knife_canis" => 518,
            "weapon_knife_ursus" => 519,
            "weapon_knife_gypsy_jackknife" => 520,
            "weapon_knife_outdoor" => 521,
            "weapon_knife_stiletto" => 522,
            "weapon_knife_widowmaker" => 523,
            "weapon_knife_skeleton" => 525,
            _ => 0,
        };
    }

    private void UpdateEconItemId(CEconItemView item)
    {
        var itemId = _nextItemId++;
        item.ItemID = (ulong)itemId;
        item.ItemIDLow = (uint)itemId & 0xffffffff;
        item.ItemIDHigh = (uint)(itemId >> 32);
    }

    private static SkinSelection? FindSelectionForWeapon(string designerName, PlayerSkinSelection playerSkins)
    {
        if (designerName.Contains("knife", StringComparison.OrdinalIgnoreCase))
        {
            return playerSkins.Weapons.Values.FirstOrDefault((skin) => skin.Weapon == "Knife");
        }

        return playerSkins.Weapons.Values.FirstOrDefault((skin) =>
            string.Equals(designerName, skin.Classname, StringComparison.OrdinalIgnoreCase)
        );
    }
}

public sealed class SkinExport
{
    [JsonPropertyName("skins")]
    public Dictionary<string, PlayerSkinSelection> Skins { get; set; } = new();
}

public sealed class PlayerSkinSelection
{
    [JsonPropertyName("selected")]
    public SkinSelection? Selected { get; set; }

    [JsonPropertyName("weapons")]
    public Dictionary<string, SkinSelection> Weapons { get; set; } = new();
}

public sealed class SkinSelection
{
    [JsonPropertyName("weapon")]
    public string Weapon { get; set; } = "";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("classname")]
    public string Classname { get; set; } = "";

    [JsonPropertyName("paintKit")]
    public int PaintKit { get; set; }

    [JsonPropertyName("defIndex")]
    public int DefIndex { get; set; }

    [JsonPropertyName("team")]
    public string Team { get; set; } = "";

    [JsonPropertyName("seed")]
    public int Seed { get; set; }

    [JsonPropertyName("wear")]
    public float Wear { get; set; } = 0.0001f;

    [JsonPropertyName("statTrak")]
    public int StatTrak { get; set; } = -1;
}
