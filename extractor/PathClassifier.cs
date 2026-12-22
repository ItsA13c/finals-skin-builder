using System.Text.RegularExpressions;

namespace FinalsExtractor;

public static partial class PathClassifier
{
    private static readonly string[] ExcludedSegments =
    {
        "/weapons/",
        "/weapon/",
        "/gadgets/",
        "/gadget/",
        "/props/",
        "/environments/",
        "/maps/",
        "/vfx/",
        "/fx/",
        "/audio/",
        "/animations/",
        "/anim/",
        "/cinematics/",
        "/rig/",
        "/physics/",
        "/collision/",
        "/debug/",
        "/test/"
    };

    private static readonly (string Slot, string[] Tokens)[] SlotRules =
    {
        ("headwear",    new[] { "headwear", "hat", "helmet", "hood", "cap", "beanie", "crown", "beret", "headgear", "hairpiece" }),
        ("facewear",    new[] { "facewear", "mask", "bandana", "respirator", "balaclava", "gasmask", "visor", "muzzle" }),
        ("eyewear",     new[] { "eyewear", "glasses", "goggles", "shades", "sunglasses", "monocle" }),
        ("facial_hair", new[] { "facialhair", "facial_hair", "beard", "mustache", "moustache", "stubble", "goatee" }),
        ("hair",        new[] { "/hair/", "_hair_", "hairstyle", "ponytail", "mohawk", "afro", "braids", "dreads", "mullet" }),
        ("face",        new[] { "/heads/", "/head/", "/faces/", "_face_", "head_base", "sk_head" }),
        ("body_paint",  new[] { "bodypaint", "body_paint", "tattoo", "makeup", "facepaint", "warpaint" }),
        ("upper_back",  new[] { "upperback", "upper_back", "backpack", "wings", "cape", "jetpack", "quiver", "backpiece" }),
        ("lower_back",  new[] { "lowerback", "lower_back", "tail", "hippack", "fannypack", "waistbag", "beltbag" }),
        ("crossbody",   new[] { "crossbody", "sling", "bandolier", "holster", "shoulderbag", "satchel", "harness" }),
        ("hands",       new[] { "/hands/", "/gloves/", "glove", "gauntlet", "mitts", "wrist", "watch", "bracelet" }),
        ("nails",       new[] { "/nails/", "nailpolish", "manicure", "claws" }),
        ("feet",        new[] { "/feet/", "/shoes/", "/boots/", "shoe", "boot", "sneaker", "footwear", "sandal", "heel", "loafer" }),
        ("lower_body",  new[] { "lowerbody", "lower_body", "/pants/", "/legs/", "pants", "trousers", "shorts", "skirt", "jeans", "leggings", "joggers" }),
        ("upper_body",  new[] { "upperbody", "upper_body", "/torso/", "/tops/", "/jackets/", "jacket", "shirt", "hoodie", "coat", "vest", "sweater", "suit", "jersey", "trench", "tunic", "top", "outfit", "costume" }),
    };

    public static bool IsCharacterCosmeticCandidate(string virtualPath)
    {
        var lower = virtualPath.Replace('\\', '/').ToLowerInvariant();
        if (!lower.EndsWith(".uasset"))
            return false;

        foreach (var excluded in ExcludedSegments)
        {
            if (lower.Contains(excluded))
                return false;
        }

        // Must be under a character/cosmetic/customization tree or have skeletal mesh prefix SK_/SKM_
        var fileName = Path.GetFileNameWithoutExtension(lower);
        var looksLikeMesh = fileName.StartsWith("sk_") || fileName.StartsWith("skm_") || fileName.StartsWith("sm_");
        var inCosmeticTree = lower.Contains("/characters/")
            || lower.Contains("/character/")
            || lower.Contains("/cosmetics/")
            || lower.Contains("/customization/")
            || lower.Contains("/contestants/")
            || lower.Contains("/outfits/")
            || lower.Contains("/apparel/")
            || lower.Contains("/clothing/");

        if (!inCosmeticTree)
            return false;

        // Skip non-mesh assets (data assets, Niagara FX, texture arrays, control rigs, merge targets)
        if (!looksLikeMesh)
            return false;

        if (lower.Contains("/meshmerge/") || lower.Contains("/previewmesh/"))
            return false;

        if (fileName.Contains("_skel") || fileName.Contains("_physics") || fileName.Contains("_phys")
            || fileName.Contains("_anim") || fileName.Contains("_lod") || fileName.Contains("_shadow")
            || fileName.Contains("_ctrlrig"))
        {
            return false;
        }

        return true;
    }

    public static bool IsBaseBodyMesh(string virtualPath, out string bodyType)
    {
        bodyType = "medium";
        var lower = virtualPath.Replace('\\', '/').ToLowerInvariant();
        var fileName = Path.GetFileNameWithoutExtension(lower);

        if (!fileName.StartsWith("sk_") && !fileName.StartsWith("skm_"))
            return false;

        if (!lower.Contains("basebody") && !lower.Contains("base_body") && !lower.Contains("/body/sk_body"))
            return false;

        if (lower.Contains("light") || lower.Contains("_l_") || fileName.EndsWith("_l") || lower.Contains("_sml"))
            bodyType = "light";
        else if (lower.Contains("heavy") || lower.Contains("_h_") || fileName.EndsWith("_h") || lower.Contains("_lrg"))
            bodyType = "heavy";
        else
            bodyType = "medium";

        return true;
    }

    public static string? ClassifySlot(string virtualPath)
    {
        var lower = virtualPath.Replace('\\', '/').ToLowerInvariant();
        foreach (var (slot, tokens) in SlotRules)
        {
            foreach (var token in tokens)
            {
                if (lower.Contains(token))
                    return slot;
            }
        }
        return null;
    }

    public static List<string> DetectBodyTypes(string virtualPath)
    {
        var lower = virtualPath.Replace('\\', '/').ToLowerInvariant();
        var fileName = Path.GetFileNameWithoutExtension(lower);
        var found = new List<string>();

        if (lower.Contains("light") || lower.Contains("_l_") || fileName.EndsWith("_l") || lower.Contains("/l/"))
            found.Add("light");
        if (lower.Contains("medium") || lower.Contains("_m_") || fileName.EndsWith("_m") || lower.Contains("/m/"))
            found.Add("medium");
        if (lower.Contains("heavy") || lower.Contains("_h_") || fileName.EndsWith("_h") || lower.Contains("/h/"))
            found.Add("heavy");

        return found.Count > 0 ? found : new List<string> { "light", "medium", "heavy" };
    }

    public static string InferRarity(string virtualPath)
    {
        var lower = virtualPath.ToLowerInvariant();
        if (lower.Contains("mythic") || lower.Contains("legendary")) return "legendary";
        if (lower.Contains("epic")) return "epic";
        if (lower.Contains("rare")) return "rare";
        if (lower.Contains("uncommon")) return "uncommon";
        return "common";
    }

    public static string HumanizeName(string virtualPath)
    {
        var raw = Path.GetFileNameWithoutExtension(virtualPath);
        raw = PrefixRegex().Replace(raw, "");
        raw = SuffixRegex().Replace(raw, "");
        raw = raw.Replace('_', ' ').Replace('-', ' ');
        raw = CamelCaseRegex().Replace(raw, "$1 $2");
        raw = MultiSpaceRegex().Replace(raw, " ").Trim();

        if (string.IsNullOrWhiteSpace(raw))
            return Path.GetFileNameWithoutExtension(virtualPath);

        return string.Join(' ', raw.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Select(w => char.ToUpperInvariant(w[0]) + (w.Length > 1 ? w[1..].ToLowerInvariant() : "")));
    }

    public static string MakeSlug(string virtualPath)
    {
        var fileName = Path.GetFileNameWithoutExtension(virtualPath).ToLowerInvariant();
        var slug = NonAlphaNumRegex().Replace(fileName, "-").Trim('-');
        return string.IsNullOrEmpty(slug) ? Guid.NewGuid().ToString("N")[..10] : slug;
    }

    public static string? InferSetName(string virtualPath)
    {
        var parts = virtualPath.Replace('\\', '/').Split('/', StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < parts.Length - 1; i++)
        {
            var seg = parts[i].ToLowerInvariant();
            if ((seg == "sets" || seg == "bundles" || seg == "outfits" || seg == "cosmetics") && i + 1 < parts.Length - 1)
            {
                return HumanizeName(parts[i + 1]);
            }
        }
        return null;
    }

    [GeneratedRegex(@"^(SKM?|SM|T|MI|M|BP|DA)_+", RegexOptions.IgnoreCase)]
    private static partial Regex PrefixRegex();

    [GeneratedRegex(@"(_(LOD\d+|L|M|H|Light|Medium|Heavy|Male|Female|01|02|Mesh|Skel))+$", RegexOptions.IgnoreCase)]
    private static partial Regex SuffixRegex();

    [GeneratedRegex(@"([a-z])([A-Z])")]
    private static partial Regex CamelCaseRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"[^a-z0-9]+")]
    private static partial Regex NonAlphaNumRegex();
}
