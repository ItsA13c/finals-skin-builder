using System.Text.RegularExpressions;

namespace FinalsExtractor;

public static partial class SteamLocator
{
    private const string RelativePaksPath = "steamapps/common/The Finals/Discovery/Content/Paks";

    public static string? TryFindPaksDirectory()
    {
        var candidates = new List<string>();

        if (OperatingSystem.IsWindows())
        {
            var steamRoots = new[]
            {
                @"C:\Program Files (x86)\Steam",
                @"C:\Program Files\Steam",
                @"D:\SteamLibrary",
                @"E:\SteamLibrary",
                @"F:\SteamLibrary"
            };

            foreach (var root in steamRoots)
            {
                candidates.Add(Path.Combine(root, RelativePaksPath.Replace('/', Path.DirectorySeparatorChar)));
                AddFromLibraryFoldersVdf(Path.Combine(root, "steamapps", "libraryfolders.vdf"), candidates);
            }
        }
        else
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var linuxRoots = new[]
            {
                Path.Combine(home, ".local", "share", "Steam"),
                Path.Combine(home, ".steam", "steam"),
                Path.Combine(home, ".var", "app", "com.valvesoftware.Steam", ".local", "share", "Steam")
            };

            foreach (var root in linuxRoots)
            {
                candidates.Add(Path.Combine(root, RelativePaksPath));
                AddFromLibraryFoldersVdf(Path.Combine(root, "steamapps", "libraryfolders.vdf"), candidates);
            }
        }

        foreach (var path in candidates.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            if (Directory.Exists(path) && Directory.EnumerateFiles(path, "*.utoc").Any())
            {
                return path;
            }
        }

        return null;
    }

    private static void AddFromLibraryFoldersVdf(string vdfPath, List<string> candidates)
    {
        if (!File.Exists(vdfPath))
            return;

        try
        {
            var content = File.ReadAllText(vdfPath);
            foreach (Match match in VdfPathRegex().Matches(content))
            {
                var libRoot = match.Groups[1].Value.Replace(@"\\", @"\");
                candidates.Add(Path.Combine(libRoot, RelativePaksPath.Replace('/', Path.DirectorySeparatorChar)));
            }
        }
        catch
        {
            // Ignore unreadable VDF files
        }
    }

    [GeneratedRegex(@"""path""\s+""([^""]+)""", RegexOptions.IgnoreCase)]
    private static partial Regex VdfPathRegex();
}
