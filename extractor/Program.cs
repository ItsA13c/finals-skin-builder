namespace FinalsExtractor;

public static class Program
{
    public static int Main(string[] args)
    {
        var config = ParseArgs(args);

        if (config.Command == "help")
        {
            PrintUsage();
            return 0;
        }

        config.PaksDirectory ??= SteamLocator.TryFindPaksDirectory();
        if (string.IsNullOrWhiteSpace(config.PaksDirectory))
        {
            Console.Error.WriteLine("Could not auto-detect THE FINALS Steam installation.");
            Console.Error.WriteLine("Pass --paks \"C:\\Program Files (x86)\\Steam\\steamapps\\common\\The Finals\\Discovery\\Content\\Paks\"");
            return 2;
        }

        if (string.IsNullOrWhiteSpace(config.MappingsPath))
        {
            config.MappingsPath = Directory.EnumerateFiles(Directory.GetCurrentDirectory(), "*.usmap").FirstOrDefault()
                ?? Directory.EnumerateFiles(Path.GetFullPath(".."), "*.usmap").FirstOrDefault();
            if (config.MappingsPath is not null)
            {
                Console.WriteLine($"[init] Auto-detected mappings file: {config.MappingsPath}");
            }
        }

        try
        {
            using var extractor = new AssetExtractor(config);

            switch (config.Command)
            {
                case "doctor":
                    extractor.RunDoctor();
                    return 0;

                case "scan":
                    extractor.ScanCatalogOnly();
                    return 0;

                case "extract":
                    extractor.ExtractAll();
                    return 0;

                case "inspect":
                    if (string.IsNullOrWhiteSpace(config.InspectPath))
                    {
                        Console.Error.WriteLine("Usage: finals-extract inspect <virtual/asset/path.uasset> [--paks <dir>]");
                        return 2;
                    }
                    extractor.InspectAsset(config.InspectPath);
                    return 0;

                default:
                    Console.Error.WriteLine($"Unknown command: {config.Command}");
                    PrintUsage();
                    return 2;
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[error] {ex.Message}");
            return 1;
        }
    }

    private static ExtractorConfig ParseArgs(string[] args)
    {
        var cfg = new ExtractorConfig();
        if (args.Length == 0)
            return cfg;

        int i = 0;
        if (!args[0].StartsWith('-'))
        {
            cfg.Command = args[0].ToLowerInvariant();
            i = 1;
        }

        if (cfg.Command == "inspect" && i < args.Length && !args[i].StartsWith('-'))
        {
            cfg.InspectPath = args[i++];
        }

        for (; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--paks" when i + 1 < args.Length:
                    cfg.PaksDirectory = args[++i];
                    break;
                case "--mappings" when i + 1 < args.Length:
                    cfg.MappingsPath = args[++i];
                    break;
                case "--aes" when i + 1 < args.Length:
                    cfg.AesKey = args[++i];
                    break;
                case "--game" when i + 1 < args.Length:
                    cfg.GameVersion = args[++i];
                    break;
                case "--out" when i + 1 < args.Length:
                    cfg.OutputDirectory = args[++i];
                    break;
                case "--slot" when i + 1 < args.Length:
                    cfg.SlotFilter = args[++i];
                    break;
                case "--filter" when i + 1 < args.Length:
                    cfg.NameFilter = args[++i];
                    break;
                case "--limit" when i + 1 < args.Length && int.TryParse(args[i + 1], out var limit):
                    cfg.Limit = limit;
                    i++;
                    break;
                case "--skip-icons":
                    cfg.SkipIcons = true;
                    break;
                case "--overwrite":
                    cfg.Overwrite = true;
                    break;
                case "-h":
                case "--help":
                    cfg.Command = "help";
                    break;
            }
        }

        return cfg;
    }

    private static void PrintUsage()
    {
        Console.WriteLine("""
            THE FINALS Skin Builder — CUE4Parse Asset Extractor CLI

            Usage:
              dotnet run -- <command> [options]

            Commands:
              doctor              Verify Paks folder, archive mount, and count cosmetic meshes
              scan                Enumerate cosmetics and write catalog.json without exporting GLBs
              extract             Export contestant cosmetic meshes (.glb), icons (.png), and catalog.json
              inspect <path>      Inspect a single virtual .uasset path (exports, skeleton, materials)

            Options:
              --paks <dir>        Path to Discovery/Content/Paks (auto-detected from Steam if omitted)
              --mappings <file>   Path to .usmap mappings file for the current season build
              --aes <hex>         Optional AES key (0x...) if archives are encrypted
              --game <EGame>      CUE4Parse EGame override (default: GAME_TheFinals)
              --out <dir>         Output directory (default: ../web/public/extracted)
              --slot <slot>       Filter by slot (e.g. headwear, upper_body, lower_body, feet)
              --filter <text>     Only include virtual paths containing <text>
              --limit <n>         Export at most <n> items (great for quick tests)
              --skip-icons        Skip PNG icon extraction
              --overwrite         Re-export existing .glb / .png files
            """);
    }
}
