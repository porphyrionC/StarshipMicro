using System.IO;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace StarshipMicro;

public sealed class FavoriteRecord
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public string Favicon { get; set; } = "";
    public string FolderId { get; set; } = "root";
    public string CreatedAt { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}

public sealed class FavoriteFolderRecord
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string ParentId { get; set; } = "root";
    public string CreatedAt { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}

public sealed class HistoryRecord
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public string Favicon { get; set; } = "";
    public string VisitedAt { get; set; } = "";
    public int VisitCount { get; set; }
}

public sealed class ReadingListRecord
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public string Favicon { get; set; } = "";
    public string CreatedAt { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}

public sealed class DownloadRecord
{
    public string Id { get; set; } = "";
    public string FileName { get; set; } = "";
    public string SourceUrl { get; set; } = "";
    public string TargetPath { get; set; } = "";
    public string State { get; set; } = "";
    public long ReceivedBytes { get; set; }
    public long TotalBytes { get; set; }
    public string CreatedAt { get; set; } = "";
    public string CompletedAt { get; set; } = "";
}

public sealed class SearchProviderRecord
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string UrlTemplate { get; set; } = "";
}

public sealed class SessionTab
{
    public string Url { get; set; } = "";
    public string Title { get; set; } = "";
}

public sealed class SessionRecord
{
    public int Version { get; set; } = 1;
    public List<SessionTab> Tabs { get; set; } = new();
    public int ActiveIndex { get; set; }
}

public sealed class BrowserProfileSettings
{
    public int Version { get; set; } = 1;
    public string Theme { get; set; } = "light";
    public string StartupMode { get; set; } = "specific";
    public string StartupPageKind { get; set; } = "custom";
    public string StartupUrl { get; set; } = AppHost.DefaultTargetUrl;
    public List<string> StartupUrls { get; set; } = new() { AppHost.DefaultTargetUrl };
    public string LastSessionUrl { get; set; } = "";
    public string NewTabMode { get; set; } = "top-sites-and-content";
    public string SearchEngine { get; set; } = "bing";
    public List<SearchProviderRecord> SearchProviders { get; set; } = new();
    public bool ShowSearchSuggestions { get; set; } = true;
    public string CookiePolicy { get; set; } = "allow";
    public bool AllowProtectedMedia { get; set; } = true;
    public bool EnablePagePrediction { get; set; } = true;
    public bool EnableSmartScreen { get; set; } = true;
    public string ReadingStyle { get; set; } = "default";
    public string ReadingSize { get; set; } = "medium";
    public int DefaultZoom { get; set; } = 100;
    public bool ShowHomeButton { get; set; } = true;
    public string HomePageUrl { get; set; } = "";
    public bool BlockPopups { get; set; } = true;
    public bool EnableFlash { get; set; } = true;
    public bool AlwaysUseCaretBrowsing { get; set; }
    // 密码保存/表单自动填充沿用 WebView2 自带能力，默认关闭（与旧版行为一致），可在设置里打开。
    public bool OfferToSavePasswords { get; set; }
    public bool SaveFormEntries { get; set; }
    public bool SendDoNotTrack { get; set; }
}

/// <summary>
/// 浏览器配置的本地 JSON 存储（设置、收藏夹、历史、阅读列表、下载、上次会话）。只在 UI 线程使用。
/// </summary>
internal sealed class ProfileStore
{
    private const int MaxHistoryItems = 10000;
    private const int MaxDownloadItems = 2000;
    private const int MaxReadingListItems = 5000;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = true,
    };

    private readonly string _directory;
    private List<FavoriteRecord> _favorites = new();
    private List<FavoriteFolderRecord> _folders = new();
    private List<HistoryRecord> _history = new();
    private List<ReadingListRecord> _readingList = new();
    private List<DownloadRecord> _downloads = new();
    private BrowserProfileSettings _settings = new();

    /// <summary>设置在任一窗口被修改后触发，用于同步其它窗口。</summary>
    public event Action? SettingsChanged;

    public ProfileStore(string directory)
    {
        _directory = directory;
        Directory.CreateDirectory(directory);
        Load();
    }

    /// <summary>收藏夹不再有独立“收藏夹栏”；旧版本存在该栏里的条目按根目录处理，避免升级后看不到。</summary>
    private static string MigrateFolderId(string? folderId) =>
        string.Equals(folderId, "favorites-bar", StringComparison.OrdinalIgnoreCase) ? "root" : (folderId ?? "root");

    public List<FavoriteRecord> GetFavorites()
    {
        var items = Clone(_favorites);
        foreach (var item in items) item.FolderId = MigrateFolderId(item.FolderId);
        return items;
    }

    public List<FavoriteFolderRecord> GetFavoriteFolders()
    {
        var folders = Clone(_folders);
        foreach (var folder in folders) folder.ParentId = MigrateFolderId(folder.ParentId);
        return folders;
    }
    public List<HistoryRecord> GetHistory() => Clone(_history);
    public List<ReadingListRecord> GetReadingList() => Clone(_readingList);
    public List<DownloadRecord> GetDownloads() => Clone(_downloads);

    public BrowserProfileSettings GetSettings()
    {
        var raw = JsonSerializer.SerializeToUtf8Bytes(_settings, JsonOptions);
        return JsonSerializer.Deserialize<BrowserProfileSettings>(raw, JsonOptions) ?? new BrowserProfileSettings();
    }

    public bool SaveFavorites(List<FavoriteRecord> items)
        => SaveFavoritesAndFolders(items, _folders);

    public bool SaveFavoritesAndFolders(List<FavoriteRecord> items, List<FavoriteFolderRecord> folders)
    {
        _favorites = Clone(items);
        _folders = Clone(folders);
        return TryWrite("favorites.json", new { Version = 1, Items = _favorites, Folders = _folders });
    }

    public bool SaveHistory(List<HistoryRecord> items)
    {
        Trim(items, MaxHistoryItems);
        _history = Clone(items);
        return TryWrite("history.json", new { Version = 1, Items = _history });
    }

    public bool SaveReadingList(List<ReadingListRecord> items)
    {
        Trim(items, MaxReadingListItems);
        _readingList = Clone(items);
        return TryWrite("reading-list.json", new { Version = 1, Items = _readingList });
    }

    public bool SaveDownloads(List<DownloadRecord> items)
    {
        Trim(items, MaxDownloadItems);
        _downloads = Clone(items);
        return TryWrite("downloads.json", new { Version = 1, Items = _downloads });
    }

    public bool SaveSettings(BrowserProfileSettings settings)
    {
        _settings = Clone(settings) ?? new BrowserProfileSettings();
        var saved = TryWrite("settings.json", _settings);
        if (saved) SettingsChanged?.Invoke();
        return saved;
    }

    public SessionRecord LoadSession()
    {
        var record = Read<SessionRecord>("session.json") ?? new SessionRecord();
        record.Tabs ??= new List<SessionTab>();
        return record;
    }

    public bool SaveSession(SessionRecord record) => TryWrite("session.json", record);

    private void Load()
    {
        var favorites = Read<FavoritesDocument>("favorites.json");
        if (favorites != null)
        {
            _favorites = favorites.Items ?? new List<FavoriteRecord>();
            _folders = favorites.Folders ?? new List<FavoriteFolderRecord>();
        }
        _history = ReadItems<HistoryRecord>("history.json", MaxHistoryItems);
        _readingList = ReadItems<ReadingListRecord>("reading-list.json", MaxReadingListItems);
        _downloads = ReadItems<DownloadRecord>("downloads.json", MaxDownloadItems);
        _settings = Read<BrowserProfileSettings>("settings.json") ?? new BrowserProfileSettings();

        // 默认搜索引擎与默认主页：星舰智能站点根地址。
        _settings.SearchProviders ??= new List<SearchProviderRecord>();
        if (_settings.SearchProviders.Count == 0)
        {
            _settings.SearchProviders.Add(new SearchProviderRecord
            {
                Id = "bing",
                Name = "必应",
                UrlTemplate = "https://cn.bing.com/search?q={searchTerms}",
            });
        }
        if (string.IsNullOrWhiteSpace(_settings.SearchEngine) ||
            !_settings.SearchProviders.Any(provider => provider.Id == _settings.SearchEngine))
        {
            _settings.SearchEngine = _settings.SearchProviders[0].Id;
        }
        if (string.IsNullOrWhiteSpace(_settings.HomePageUrl))
        {
            _settings.HomePageUrl = AppHost.DefaultHomePageUrl;
        }
        _settings.StartupUrls ??= new List<string>();
    }

    private List<T> ReadItems<T>(string fileName, int maximum) where T : class
    {
        var document = Read<ProfileDocument<T>>(fileName);
        var items = document?.Items ?? new List<T>();
        Trim(items, maximum);
        return items;
    }

    private T? Read<T>(string fileName) where T : class
    {
        var path = Path.Combine(_directory, fileName);
        if (!File.Exists(path)) return null;
        try
        {
            return JsonSerializer.Deserialize<T>(File.ReadAllText(path), JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private bool TryWrite<T>(string fileName, T value)
    {
        var path = Path.Combine(_directory, fileName);
        var temp = path + ".tmp";
        try
        {
            File.WriteAllText(temp, JsonSerializer.Serialize(value, JsonOptions));
            File.Move(temp, path, true);
            return true;
        }
        catch
        {
            try { File.Delete(temp); } catch { }
            return false;
        }
    }

    private static List<T> Clone<T>(List<T> items) where T : class
    {
        var raw = JsonSerializer.SerializeToUtf8Bytes(items ?? new List<T>(), JsonOptions);
        return JsonSerializer.Deserialize<List<T>>(raw, JsonOptions) ?? new List<T>();
    }

    private static T? Clone<T>(T value) where T : class
    {
        var raw = JsonSerializer.SerializeToUtf8Bytes(value, JsonOptions);
        return JsonSerializer.Deserialize<T>(raw, JsonOptions);
    }

    private static void Trim<T>(List<T> items, int maximum)
    {
        if (items.Count > maximum) items.RemoveRange(maximum, items.Count - maximum);
    }

    private sealed class ProfileDocument<T> where T : class
    {
        public int Version { get; set; }
        public List<T>? Items { get; set; }
    }

    private sealed class FavoritesDocument
    {
        public int Version { get; set; }
        public List<FavoriteRecord>? Items { get; set; }
        public List<FavoriteFolderRecord>? Folders { get; set; }
    }
}
