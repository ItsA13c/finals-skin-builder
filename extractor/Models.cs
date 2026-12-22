using System.Text.Json.Serialization;

namespace FinalsExtractor;

public sealed class ExtractorConfig
{
    public string Command { get; set; } = "help";
    public string? PaksDirectory { get; set; }
    public string? MappingsPath { get; set; }
    public string? AesKey { get; set; }
    public string GameVersion { get; set; } = "GAME_TheFinals";
    public string OutputDirectory { get; set; } = "../web/public/extracted";
    public string? SlotFilter { get; set; }
    public string? NameFilter { get; set; }
    public int? Limit { get; set; }
    public bool SkipIcons { get; set; }
    public bool Overwrite { get; set; }
    public string? InspectPath { get; set; }
}

public sealed class CosmeticCatalog
{
    [JsonPropertyName("schemaVersion")]
    public int SchemaVersion { get; set; } = 1;

    [JsonPropertyName("source")]
    public string Source { get; set; } = "extracted";

    [JsonPropertyName("generatedAt")]
    public string GeneratedAt { get; set; } = DateTimeOffset.UtcNow.ToString("O");

    [JsonPropertyName("gameVersion")]
    public string GameVersion { get; set; } = "GAME_TheFinals";

    [JsonPropertyName("totalArchiveFiles")]
    public int TotalArchiveFiles { get; set; }

    [JsonPropertyName("baseBodies")]
    public Dictionary<string, string> BaseBodies { get; set; } = new();

    [JsonPropertyName("items")]
    public List<CosmeticItem> Items { get; set; } = new();
}

public sealed class CosmeticItem
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("slot")]
    public string Slot { get; set; } = "upper_body";

    [JsonPropertyName("bodyTypes")]
    public List<string> BodyTypes { get; set; } = new() { "light", "medium", "heavy" };

    [JsonPropertyName("rarity")]
    public string Rarity { get; set; } = "common";

    [JsonPropertyName("setName")]
    public string? SetName { get; set; }

    [JsonPropertyName("modelUrl")]
    public string? ModelUrl { get; set; }

    [JsonPropertyName("iconUrl")]
    public string? IconUrl { get; set; }

    [JsonPropertyName("packagePath")]
    public string PackagePath { get; set; } = string.Empty;

    [JsonPropertyName("hidesSlots")]
    public List<string> HidesSlots { get; set; } = new();

    [JsonPropertyName("tags")]
    public List<string> Tags { get; set; } = new();
}

public static class CosmeticSlots
{
    public static readonly string[] All =
    {
        "face",
        "hair",
        "facial_hair",
        "body_paint",
        "headwear",
        "facewear",
        "eyewear",
        "upper_body",
        "lower_body",
        "hands",
        "feet",
        "upper_back",
        "lower_back",
        "crossbody",
        "nails"
    };
}
