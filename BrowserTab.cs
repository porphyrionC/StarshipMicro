using System.Text.Json;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace StarshipMicro;

/// <summary>
/// 一个标签页：独立的 WebView2 实例、导航/标题/图标/安全状态，以及这个标签页自己的性能注入与 CDP 诊断状态。
/// 原先单窗口版的注入逻辑（帧补丁、iframe CDP）全部搬到这里，按标签页各管各的。
/// </summary>
internal sealed partial class BrowserTab
{
    public const string NewTabTitle = "新建标签页";

    public string Id { get; }
    public MainWindow Host { get; }
    public WebView2 View { get; }
    public CoreWebView2? Core => View.CoreWebView2;

    public string DisplayUrl = "";
    public string Title = NewTabTitle;
    public string Favicon = "";
    public bool IsLoading;
    public bool StopRequested;
    public bool NavigatedOnce;
    /// <summary>当前页面里的注入代理是否已经上报 hello。</summary>
    public bool AgentSeen;
    /// <summary>当前页面里的注入代理最近一次上报的采集开关。</summary>
    public bool AgentRecording = true;
    /// <summary>最近一次后退(-1)/前进(1)的方向：CDP 不可用时，落在空白中转页或再次失败的地址上，由宿主继续同方向再走一步。</summary>
    public int HistorySkipDirection;
    /// <summary>加载失败过的地址：后退/前进时跳过这些历史条目（Chromium 会为失败的导航留下条目，回去只会再失败一次）。</summary>
    private readonly List<string> _failedUrls = new();
    /// <summary>按“跳过空白页/失败地址”规则算出的后退/前进可用性；null 表示尚未计算或 CDP 不可用，此时用 CoreWebView2 的原始值。</summary>
    public bool? HistoryBackAvailable;
    public bool? HistoryForwardAvailable;

    public bool HasFailedUrl(string? url) =>
        !string.IsNullOrEmpty(url) && _failedUrls.Contains(url, StringComparer.Ordinal);

    public void RememberFailedUrl(string? url)
    {
        if (string.IsNullOrEmpty(url) || HasFailedUrl(url)) return;
        _failedUrls.Add(url);
        if (_failedUrls.Count > 32) _failedUrls.RemoveAt(0);
    }
    public string PendingNavigationUrl = "";
    public string FailedNavigationUrl = "";
    public bool ErrorPageWasOffline;
    public bool ErrorPageFallbackAttempted;
    public bool IsSecure;
    public string SecurityHost = "";
    public int ZoomPercent = 100;
    public bool IsPlayingAudio;
    public bool IsMuted;
    public string FindQuery = "";
    public bool FindMatchCase;
    public bool FindWholeWord;
    public bool ReadingAvailable;
    public bool ReadingActive;
    public bool CaretBrowsingTemporary;

    public BrowserTab(string id, MainWindow host)
    {
        Id = id;
        Host = host;
        View = new WebView2 { Visibility = Visibility.Collapsed };
    }

    public async Task InitializeAsync()
    {
        View.DefaultBackgroundColor = System.Drawing.Color.White;
        await View.EnsureCoreWebView2Async(await AppHost.GetEnvironmentAsync());
        var core = View.CoreWebView2!;

        var settings = core.Settings;
        settings.AreDevToolsEnabled = true;
        settings.AreDefaultContextMenusEnabled = true;
        settings.AreBrowserAcceleratorKeysEnabled = true;
        settings.IsStatusBarEnabled = false;
        settings.HiddenPdfToolbarItems = CoreWebView2PdfToolbarItems.None;
        ApplyProfileSettings();

        if (!string.IsNullOrWhiteSpace(AppHost.AgentJs))
        {
            await core.AddScriptToExecuteOnDocumentCreatedAsync(AppHost.AgentJs);
        }

        if (!string.IsNullOrWhiteSpace(AppHost.MediaPlayerJs))
        {
            await core.AddScriptToExecuteOnDocumentCreatedAsync(AppHost.MediaPlayerJs);
        }

        core.SetVirtualHostNameToFolderMapping(
            AppHost.ContentHostName,
            AppHost.ContentDir,
            CoreWebView2HostResourceAccessKind.DenyCors);

        core.NavigationStarting += (_, e) => Host.OnTabNavigationStarting(this, e);
        core.SourceChanged += (_, _) => Host.OnTabSourceChanged(this);
        core.DocumentTitleChanged += (_, _) => Host.OnTabTitleChanged(this);
        core.FaviconChanged += (_, _) =>
        {
            Favicon = core.FaviconUri ?? "";
            Host.OnTabFaviconChanged(this);
        };
        core.HistoryChanged += (_, _) => Host.OnTabHistoryChanged(this);
        core.NavigationCompleted += (_, e) => Host.OnTabNavigationCompleted(this, e);
        core.NewWindowRequested += (_, e) => Host.OnTabNewWindowRequested(this, e);
        core.WindowCloseRequested += (_, _) => Host.OnTabWindowCloseRequested(this);
        core.ProcessFailed += (_, e) => Host.OnTabProcessFailed(this, e);
        core.FrameCreated += (_, e) => Host.OnTabFrameCreated(this, e);
        core.WebMessageReceived += (_, e) => Host.OnTabWebMessageReceived(this, e);
        core.PermissionRequested += (_, e) =>
        {
            if (!e.PermissionKind.ToString().Contains("Protected", StringComparison.OrdinalIgnoreCase)) return;
            e.State = AppHost.Profile.GetSettings().AllowProtectedMedia
                ? CoreWebView2PermissionState.Allow
                : CoreWebView2PermissionState.Deny;
        };
        core.DownloadStarting += (_, e) => Host.OnTabDownloadStarting(this, e);
        core.IsDocumentPlayingAudioChanged += (_, _) =>
        {
            IsPlayingAudio = core.IsDocumentPlayingAudio;
            Host.SendTabState(this);
        };
        core.IsMutedChanged += (_, _) =>
        {
            IsMuted = core.IsMuted;
            Host.SendTabState(this);
        };
        try
        {
            core.Find.MatchCountChanged += (_, _) => Host.OnTabFindChanged(this);
            core.Find.ActiveMatchIndexChanged += (_, _) => Host.OnTabFindChanged(this);
        }
        catch
        {
            // 较旧的运行时没有查找接口，查找栏会显示“没有任何结果”。
        }

        View.ZoomFactorChanged += (_, _) =>
        {
            ZoomPercent = (int)Math.Round(View.ZoomFactor * 100);
            Host.SendTabState(this);
        };

        await SetupFrameTurboAsync();
        await SetupIframeCdpAsync();
    }

    /// <summary>按当前配置更新 WebView 自身的开关（密码保存、表单填充、信誉检查）。</summary>
    public void ApplyProfileSettings()
    {
        if (Core == null) return;
        var profile = AppHost.Profile.GetSettings();
        try
        {
            Core.Settings.IsPasswordAutosaveEnabled = profile.OfferToSavePasswords;
            Core.Settings.IsGeneralAutofillEnabled = profile.SaveFormEntries;
            Core.Settings.IsReputationCheckingRequired = profile.EnableSmartScreen;
        }
        catch
        {
            // 个别属性在旧运行时上可能不存在。
        }
    }

    public string Source
    {
        get
        {
            try { return Core?.Source ?? ""; }
            catch { return ""; }
        }
    }

    public void Close()
    {
        try
        {
            Host.ContentHostPanel.Children.Remove(View);
            View.Dispose();
        }
        catch
        {
            // ignore
        }
    }

    // ------------------------------------------------------------------ URL 分类

    /// <summary>与 Assets/perf-agent.js 里的 isWorkflowUrl 规则一致：只有这些页面会启用注入探针。</summary>
    public static bool IsWorkflowUrl(string? address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri)) return false;
        if (!string.Equals(uri.Host, "172.1.0.112", StringComparison.Ordinal) || uri.Port != 5678) return false;
        var hash = uri.Fragment ?? "";
        return hash.Contains("/wujie/", StringComparison.Ordinal) ||
               hash.Contains("workflowMarket", StringComparison.Ordinal) ||
               hash.Contains("workflowConfig", StringComparison.Ordinal) ||
               hash.Contains("toolCenter", StringComparison.Ordinal);
    }

    public static bool IsInternalUrl(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) &&
        string.Equals(uri.Host, AppHost.ContentHostName, StringComparison.OrdinalIgnoreCase);

    public static bool IsNewTabUrl(string? address) =>
        IsInternalUrl(address) &&
        Uri.TryCreate(address, UriKind.Absolute, out var uri) &&
        string.Equals(uri.AbsolutePath, "/newtab.html", StringComparison.OrdinalIgnoreCase);

    public static bool IsBlankUrl(string? address) =>
        IsInternalUrl(address) &&
        Uri.TryCreate(address, UriKind.Absolute, out var uri) &&
        string.Equals(uri.AbsolutePath, "/blank.html", StringComparison.OrdinalIgnoreCase);

    public static bool IsErrorPageUrl(string? address)
    {
        if (!IsInternalUrl(address) || !Uri.TryCreate(address, UriKind.Absolute, out var uri)) return false;
        return string.Equals(uri.AbsolutePath, "/error.html", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(uri.AbsolutePath, "/http-error.html", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(uri.AbsolutePath, "/offline.html", StringComparison.OrdinalIgnoreCase) ||
               uri.AbsolutePath.StartsWith("/errorpages/", StringComparison.OrdinalIgnoreCase);
    }

    public static bool IsMediaNavigationUrl(string? address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return false;
        }
        var path = uri.AbsolutePath.ToLowerInvariant();
        return path.EndsWith(".mp4", StringComparison.Ordinal) ||
               path.EndsWith(".webm", StringComparison.Ordinal) ||
               path.EndsWith(".m3u8", StringComparison.Ordinal) ||
               path.EndsWith(".mp3", StringComparison.Ordinal) ||
               path.EndsWith(".wav", StringComparison.Ordinal) ||
               path.EndsWith(".ogg", StringComparison.Ordinal) ||
               path.EndsWith(".flac", StringComparison.Ordinal) ||
               path.EndsWith(".m4a", StringComparison.Ordinal);
    }

    private async Task<string> CdpAsync(string method, object? args = null)
    {
        if (Core == null) throw new InvalidOperationException("WebView2 尚未初始化");
        var json = args == null ? "{}" : JsonSerializer.Serialize(args);
        return await Core.CallDevToolsProtocolMethodAsync(method, json);
    }
}
