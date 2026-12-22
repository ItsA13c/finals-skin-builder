using System.Text.Json;
using CUE4Parse.Compression;
using CUE4Parse.Encryption.Aes;
using CUE4Parse.FileProvider;
using CUE4Parse.MappingsProvider.Usmap;
using CUE4Parse.UE4.Assets.Exports;
using CUE4Parse.UE4.Assets.Exports.Material;
using CUE4Parse.UE4.Assets.Exports.SkeletalMesh;
using CUE4Parse.UE4.Assets.Exports.StaticMesh;
using CUE4Parse.UE4.Assets.Exports.Texture;
using CUE4Parse.UE4.Objects.Core.Misc;
using CUE4Parse.UE4.Versions;
using CUE4Parse_Conversion;
using CUE4Parse_Conversion.Options;

namespace FinalsExtractor;

public sealed class AssetExtractor : IDisposable
{
    private readonly DefaultFileProvider _provider;
    private readonly ExtractorConfig _config;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true
    };

    public AssetExtractor(ExtractorConfig config)
    {
        _config = config;

        if (string.IsNullOrWhiteSpace(config.PaksDirectory) || !Directory.Exists(config.PaksDirectory))
        {
            throw new DirectoryNotFoundException(
                $"Paks directory not found: '{config.PaksDirectory}'. Pass --paks \"<SteamPath>/steamapps/common/The Finals/Discovery/Content/Paks\".");
        }

        if (!Enum.TryParse<EGame>(config.GameVersion, ignoreCase: true, out var gameEnum))
        {
            gameEnum = EGame.GAME_TheFinals;
        }

        var versions = new VersionContainer(gameEnum);
        _provider = new DefaultFileProvider(config.PaksDirectory, SearchOption.TopDirectoryOnly, versions, StringComparer.OrdinalIgnoreCase);

        if (!string.IsNullOrWhiteSpace(config.MappingsPath) && File.Exists(config.MappingsPath))
        {
            _provider.MappingsContainer = new FileUsmapTypeMappingsProvider(config.MappingsPath);
        }

        // Initialize Oodle decompression helper if DLL is present alongside the binary
        OodleHelper.Initialize(Path.Combine(AppContext.BaseDirectory, OodleHelper.OODLE_NAME_CURRENT));

        _provider.Initialize();

        var aesKeyHex = string.IsNullOrWhiteSpace(config.AesKey)
            ? "0x0000000000000000000000000000000000000000000000000000000000000000"
            : config.AesKey;

        _provider.SubmitKey(new FGuid(), new FAesKey(aesKeyHex));
        _provider.PostMount();
        _provider.LoadVirtualPaths();
    }

    public int TotalArchiveFiles => _provider.Files.Count;

    public void RunDoctor()
    {
        Console.WriteLine($"[doctor] Paks directory : {_config.PaksDirectory}");
        Console.WriteLine($"[doctor] Game version   : {_config.GameVersion}");
        Console.WriteLine($"[doctor] Mappings file  : {(_config.MappingsPath ?? "(none — pass --mappings <.usmap> if properties fail to parse)")}");
        Console.WriteLine($"[doctor] Mounted files  : {_provider.Files.Count:N0}");

        var candidates = EnumerateCosmeticPaths().ToList();
        Console.WriteLine($"[doctor] Cosmetic mesh candidates found: {candidates.Count:N0}");

        var bySlot = candidates
            .GroupBy(p => PathClassifier.ClassifySlot(p) ?? "unclassified")
            .OrderByDescending(g => g.Count());

        foreach (var group in bySlot)
        {
            Console.WriteLine($"  - {group.Key,-14}: {group.Count(),5:N0}");
        }
    }

    public CosmeticCatalog ScanCatalogOnly()
    {
        var catalog = new CosmeticCatalog
        {
            Source = "scanned",
            GameVersion = _config.GameVersion,
            TotalArchiveFiles = _provider.Files.Count
        };

        var seenIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var path in EnumerateCosmeticPaths())
        {
            if (PathClassifier.IsBaseBodyMesh(path, out var bodyType))
            {
                catalog.BaseBodies.TryAdd(bodyType, path);
                continue;
            }

            var slot = PathClassifier.ClassifySlot(path) ?? "upper_body";
            if (!MatchesFilters(path, slot))
                continue;

            var slug = MakeUniqueSlug(PathClassifier.MakeSlug(path), seenIds);
            catalog.Items.Add(new CosmeticItem
            {
                Id = slug,
                Name = PathClassifier.HumanizeName(path),
                Slot = slot,
                BodyTypes = PathClassifier.DetectBodyTypes(path),
                Rarity = PathClassifier.InferRarity(path),
                SetName = PathClassifier.InferSetName(path),
                PackagePath = path,
                Tags = BuildTags(path, slot)
            });

            if (_config.Limit.HasValue && catalog.Items.Count >= _config.Limit.Value)
                break;
        }

        Directory.CreateDirectory(_config.OutputDirectory);
        var catalogPath = Path.Combine(_config.OutputDirectory, "catalog.json");
        File.WriteAllText(catalogPath, JsonSerializer.Serialize(catalog, _jsonOptions));
        Console.WriteLine($"[scan] Wrote {catalog.Items.Count:N0} items to {catalogPath}");
        return catalog;
    }

    public CosmeticCatalog ExtractAll()
    {
        var modelsDir = Path.Combine(_config.OutputDirectory, "models");
        var iconsDir = Path.Combine(_config.OutputDirectory, "icons");
        var stagingDir = Path.Combine(_config.OutputDirectory, ".staging");
        Directory.CreateDirectory(modelsDir);
        Directory.CreateDirectory(iconsDir);
        Directory.CreateDirectory(stagingDir);

        var exportOptions = new ExportOptions(
            meshFormat: EMeshFormat.Gltf2,
            textureFormat: ETextureFormat.Png,
            materialDepth: EMaterialDepth.AllLayers,
            exportMaterials: true);

        var catalog = new CosmeticCatalog
        {
            Source = "extracted",
            GameVersion = _config.GameVersion,
            TotalArchiveFiles = _provider.Files.Count
        };

        var seenIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var candidates = EnumerateCosmeticPaths().ToList();
        var iconLookup = BuildIconLookup();

        Console.WriteLine($"[extract] Found {candidates.Count:N0} candidate paths. Exporting to {_config.OutputDirectory}...");

        int exported = 0;
        int failed = 0;

        foreach (var path in candidates)
        {
            if (PathClassifier.IsBaseBodyMesh(path, out var bodyType))
            {
                var baseOut = TryExportMesh(path, Path.Combine(modelsDir, $"base_{bodyType}"), stagingDir, exportOptions);
                if (baseOut is not null)
                {
                    catalog.BaseBodies[bodyType] = $"/extracted/models/{Path.GetFileName(baseOut)}";
                }
                continue;
            }

            var slot = PathClassifier.ClassifySlot(path) ?? "upper_body";
            if (!MatchesFilters(path, slot))
                continue;

            var slug = MakeUniqueSlug(PathClassifier.MakeSlug(path), seenIds);
            var targetSubDir = Path.Combine(modelsDir, slot);
            Directory.CreateDirectory(targetSubDir);

            try
            {
                var exportedFile = TryExportMesh(path, Path.Combine(targetSubDir, slug), stagingDir, exportOptions);
                if (exportedFile is null)
                    continue;

                var relModelUrl = "/extracted/models/" + Path.GetRelativePath(modelsDir, exportedFile).Replace('\\', '/');
                string? relIconUrl = null;

                if (!_config.SkipIcons && iconLookup.TryGetValue(Path.GetFileNameWithoutExtension(path), out var iconPath))
                {
                    var iconOut = TryExportIcon(iconPath, Path.Combine(iconsDir, $"{slug}.png"), stagingDir, exportOptions);
                    if (iconOut is not null)
                    {
                        relIconUrl = $"/extracted/icons/{Path.GetFileName(iconOut)}";
                    }
                }

                catalog.Items.Add(new CosmeticItem
                {
                    Id = slug,
                    Name = PathClassifier.HumanizeName(path),
                    Slot = slot,
                    BodyTypes = PathClassifier.DetectBodyTypes(path),
                    Rarity = PathClassifier.InferRarity(path),
                    SetName = PathClassifier.InferSetName(path),
                    ModelUrl = relModelUrl,
                    IconUrl = relIconUrl,
                    PackagePath = path,
                    Tags = BuildTags(path, slot)
                });

                exported++;
                if (exported % 25 == 0)
                {
                    Console.WriteLine($"[extract] Exported {exported:N0} meshes ({failed} skipped/failed)...");
                }

                if (_config.Limit.HasValue && exported >= _config.Limit.Value)
                    break;
            }
            catch (Exception ex)
            {
                if (ex.Message.Contains("mapping file is missing", StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException(
                        "THE FINALS packages use UE5 unversioned properties and require a .usmap mappings file. " +
                        "Place the current season's .usmap file inside extractor/ (auto-detected) or pass --mappings <path/to/file.usmap>.",
                        ex);
                }
                failed++;
                Console.Error.WriteLine($"[warn] Failed {path}: {ex.Message}");
            }
        }

        try { Directory.Delete(stagingDir, recursive: true); } catch { /* ignore cleanup errors */ }

        var catalogPath = Path.Combine(_config.OutputDirectory, "catalog.json");
        File.WriteAllText(catalogPath, JsonSerializer.Serialize(catalog, _jsonOptions));
        Console.WriteLine($"[extract] Complete: {exported:N0} meshes exported, {failed:N0} failed.");
        Console.WriteLine($"[extract] Catalog written to: {catalogPath}");
        return catalog;
    }

    public void InspectAsset(string assetPath)
    {
        var exports = _provider.LoadPackage(assetPath).GetExports().ToList();
        Console.WriteLine($"[inspect] {assetPath} -> {exports.Count} export(s):");
        foreach (var obj in exports)
        {
            Console.WriteLine($"  - {obj.Name} ({obj.ExportType})");
            if (obj is USkeletalMesh skMesh)
            {
                Console.WriteLine($"      Skeleton : {skMesh.Skeleton?.Name}");
                Console.WriteLine($"      Materials: {skMesh.Materials?.Length ?? 0}");
            }
            else if (obj is UStaticMesh stMesh)
            {
                Console.WriteLine($"      Materials: {stMesh.Materials?.Length ?? 0}");
            }
        }
    }

    private string? TryExportMesh(string packagePath, string outputBasePath, string stagingDir, ExportOptions options)
    {
        var glbTarget = outputBasePath + ".glb";
        var gltfTarget = outputBasePath + ".gltf";
        if (!_config.Overwrite)
        {
            if (File.Exists(glbTarget)) return glbTarget;
            if (File.Exists(gltfTarget)) return gltfTarget;
        }

        var exports = _provider.LoadPackage(packagePath).GetExports();
        UObject? meshObj = exports.FirstOrDefault(e => e is USkeletalMesh or UStaticMesh);
        if (meshObj is null)
            return null;

        var itemStage = Path.Combine(stagingDir, Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(itemStage);

        try
        {
            var session = new ExportSession();
            session.Add(meshObj);
            session.RunAsync(itemStage, options).GetAwaiter().GetResult();

            var exported = Directory.EnumerateFiles(itemStage, "*.glb", SearchOption.AllDirectories).FirstOrDefault()
                        ?? Directory.EnumerateFiles(itemStage, "*.gltf", SearchOption.AllDirectories).FirstOrDefault();

            if (exported is null)
                return null;

            var ext = Path.GetExtension(exported);
            var desiredPath = outputBasePath + ext;
            File.Move(exported, desiredPath, overwrite: true);
            return desiredPath;
        }
        finally
        {
            try { Directory.Delete(itemStage, recursive: true); } catch { /* ignore */ }
        }
    }

    private string? TryExportIcon(string texturePackagePath, string outputPngPath, string stagingDir, ExportOptions options)
    {
        if (!_config.Overwrite && File.Exists(outputPngPath))
            return outputPngPath;

        var exports = _provider.LoadPackage(texturePackagePath).GetExports();
        var tex = exports.OfType<UTexture2D>().FirstOrDefault();
        if (tex is null)
            return null;

        var itemStage = Path.Combine(stagingDir, Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(itemStage);

        try
        {
            var session = new ExportSession();
            session.Add(tex);
            session.RunAsync(itemStage, options).GetAwaiter().GetResult();

            var exported = Directory.EnumerateFiles(itemStage, "*.png", SearchOption.AllDirectories).FirstOrDefault();
            if (exported is null)
                return null;

            File.Move(exported, outputPngPath, overwrite: true);
            return outputPngPath;
        }
        finally
        {
            try { Directory.Delete(itemStage, recursive: true); } catch { /* ignore */ }
        }
    }

    private IEnumerable<string> EnumerateCosmeticPaths()
    {
        return _provider.Files.Keys
            .Where(PathClassifier.IsCharacterCosmeticCandidate)
            .OrderBy(p => p, StringComparer.OrdinalIgnoreCase);
    }

    private Dictionary<string, string> BuildIconLookup()
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var path in _provider.Files.Keys)
        {
            var lower = path.ToLowerInvariant();
            if (!lower.EndsWith(".uasset")) continue;
            if (!lower.Contains("/icons/") && !lower.Contains("/ui/") && !lower.Contains("t_ui_")) continue;

            var name = Path.GetFileNameWithoutExtension(path);
            map.TryAdd(name, path);
        }
        return map;
    }

    private bool MatchesFilters(string path, string slot)
    {
        if (!string.IsNullOrWhiteSpace(_config.SlotFilter)
            && !string.Equals(slot, _config.SlotFilter, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (!string.IsNullOrWhiteSpace(_config.NameFilter)
            && !path.Contains(_config.NameFilter, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return true;
    }

    private static string MakeUniqueSlug(string baseSlug, HashSet<string> seen)
    {
        if (seen.Add(baseSlug)) return baseSlug;
        int i = 2;
        while (!seen.Add($"{baseSlug}-{i}")) i++;
        return $"{baseSlug}-{i}";
    }

    private static List<string> BuildTags(string path, string slot)
    {
        var tags = new List<string> { slot };
        var lower = path.ToLowerInvariant();
        if (lower.Contains("ospuze")) tags.Add("OSPUZE");
        if (lower.Contains("holtow")) tags.Add("HOLTOW");
        if (lower.Contains("iseult") || lower.Contains("iseul")) tags.Add("ISEUL-T");
        if (lower.Contains("engimo")) tags.Add("ENGIMO");
        if (lower.Contains("vaiiya")) tags.Add("VAIIYA");
        if (lower.Contains("dissun")) tags.Add("DISSUN");
        if (lower.Contains("alfa")) tags.Add("ALFA ACTA");
        return tags;
    }

    public void Dispose()
    {
        _provider.Dispose();
    }
}
