using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// 主窗口的第二部分：外壳消息路由、窗口动作（拖动/缩放/最大化/全屏）、标签页命令、
/// 设置存储、浏览器快捷键、会话保存，以及网页（内容页）发给宿主的消息。
/// </summary>
public partial class MainWindow
{
    private string _currentFindQuery = "";
    private bool _currentFindMatchCase;
    private bool _currentFindWholeWord;

    // ------------------------------------------------------------------ 外壳 → 宿主

    private void Shell_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        // 只信任外壳自己的页面；网页无法伪造这些命令。
        if (e.Source == null || !e.Source.StartsWith(ShellOrigin, StringComparison.OrdinalIgnoreCase)) return;

        string json;
        try { json = e.WebMessageAsJson; } catch { return; }
        var message = DeserializeMessage(json);
        if (message?.scope == null || message.action == null) return;

        try
        {
            switch (message.scope)
            {
                case "window": HandleWindowScope(message); break;
                case "shell": HandleShellScope(message); break;
                case "tabs": HandleTabsScope(message); break;
                case "settings": HandleSettingsMessage(message); break;
                case "favorites": HandleFavoritesScope(message); break;
                case "favorites-import": HandleFavoritesImportScope(message); break;
                case "reading-list": HandleReadingListScope(message); break;
                case "history": HandleHistoryScope(message); break;
                case "downloads": HandleDownloadMessage(message); break;
                case "clear-data": _ = HandleClearBrowsingDataAsync(message); break;
                case "find": _ = HandleFindMessageAsync(message); break;
                case "reading-view": _ = ToggleReadingViewAsync(message.tabId); break;
                case "perf": HandlePerfScope(message); break;
            }
        }
        catch (Exception ex)
        {
            Log(new
            {
                type = "shell-message-error",
                scope = message.scope,
                action = message.action,
                error = ex.ToString(),
                hostTs = Now()
            });
        }
    }

    // ------------------------------------------------------------------ window.*

    private void HandleWindowScope(UiMessage message)
    {
        switch (message.action)
        {
            case "minimize":
                WindowState = WindowState.Minimized;
                break;
            case "toggle-maximize":
                ToggleMaximize();
                break;
            case "toggle-fullscreen":
                ToggleFullscreen();
                break;
            case "drag":
                BeginNativeMove(Native.HtCaption);
                break;
            case "close-confirmed":
                _closeConfirmed = true;
                Close();
                break;
            case "new-window":
                OpenBrowserWindow(null);
                break;
            case "print":
                try { ActiveTab?.Core?.ShowPrintUI(); } catch { }
                break;
            case "devtools":
                try { ActiveTab?.Core?.OpenDevToolsWindow(); } catch { }
                break;
            case "pin-to-start":
                PinTabToStart(message.tabId, message.title, message.url);
                break;
            case "open-internet-explorer":
                OpenTabInInternetExplorer(message.tabId, message.url);
                break;
            default:
                {
                    var hit = GetResizeHit(message.action);
                    if (hit != 0) BeginNativeMove(hit);
                    break;
                }
        }
    }

    private static int GetResizeHit(string? action) => action switch
    {
        "resize-left" => Native.HtLeft,
        "resize-right" => Native.HtRight,
        "resize-top" => Native.HtTop,
        "resize-top-left" => Native.HtTopLeft,
        "resize-top-right" => Native.HtTopRight,
        "resize-bottom" => Native.HtBottom,
        "resize-bottom-left" => Native.HtBottomLeft,
        "resize-bottom-right" => Native.HtBottomRight,
        _ => 0,
    };

    /// <summary>由外壳里的拖动/缩放手柄触发原生的窗口移动或缩放循环（带系统贴靠）。</summary>
    private void BeginNativeMove(int hitTest)
    {
        if (_fullscreen) return;
        if (WindowState == WindowState.Maximized && hitTest != Native.HtCaption) return;

        var handle = new WindowInteropHelper(this).Handle;
        Native.ReleaseCapture();
        Native.SendMessage(handle, Native.WmNcLButtonDown, (IntPtr)hitTest, IntPtr.Zero);
    }

    private void ToggleMaximize()
    {
        if (_fullscreen)
        {
            ToggleFullscreen();
            return;
        }
        WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    }

    private void ToggleFullscreen()
    {
        if (_fullscreen)
        {
            _fullscreen = false;
            ResizeMode = ResizeMode.CanResize;
            // 重新走一次 Normal → 目标状态，让最大化范围（工作区）重新生效。
            WindowState = WindowState.Normal;
            if (_fullscreenRestoreState == WindowState.Maximized)
            {
                WindowState = WindowState.Maximized;
            }
            else
            {
                Left = _fullscreenRestoreBounds.Left;
                Top = _fullscreenRestoreBounds.Top;
                Width = _fullscreenRestoreBounds.Width;
                Height = _fullscreenRestoreBounds.Height;
            }
        }
        else
        {
            _fullscreenRestoreState = WindowState;
            _fullscreenRestoreBounds = WindowState == WindowState.Normal
                ? new Rect(Left, Top, Width, Height)
                : RestoreBounds;
            _fullscreen = true;
            ResizeMode = ResizeMode.NoResize;
            WindowState = WindowState.Maximized;
        }

        UpdateFullscreenTopmost();
        SendWindowState();
        QueueRegionUpdate();
    }

    private void OpenBrowserWindow(string? url)
    {
        // 和 Edge 一样：新窗口打开新建标签页，而不是“启动时要打开的页面”。
        var window = new MainWindow(string.IsNullOrWhiteSpace(url) ? NewTabUrl : url);
        window.Show();
        window.Activate();
    }

    // ------------------------------------------------------------------ shell.*

    private void HandleShellScope(UiMessage message)
    {
        switch (message.action)
        {
            case "overlay-changed":
                _overlay = message.overlay ?? "none";
                Log(new { type = "overlay-changed", overlay = _overlay, hostTs = Now() });
                QueueRegionUpdate();
                break;
            case "layout":
                if (message.chromeHeight > 0) _shellChromeHeight = message.chromeHeight;
                _pinnedWidth = Math.Max(0, message.pinnedWidth);
                _extraRects = message.extraRects ?? new List<ShellRect>();
                UpdateNativeLayout();
                QueueRegionUpdate();
                break;
            case "splash-done":
                Log(new { type = "splash-done-received", hostTs = Now() });
                _splashPending = false;
                QueueRegionUpdate();
                break;
            case "zoom":
                SetUiZoom(message.zoom);
                break;
            case "theme-changed":
                ApplyThemeToTabs(message.theme);
                break;
            case "download-shelf-changed":
                _shellDownloadShelf = message.enabled;
                QueueRegionUpdate();
                break;
            case "find-bar-changed":
                _shellFindBar = message.enabled;
                if (!message.enabled) _findOptionsRect = null;
                QueueRegionUpdate();
                break;
            case "find-options-changed":
                _findOptionsRect = message.enabled
                    ? new Rect(message.left, message.top, Math.Max(0, message.width), Math.Max(0, message.height))
                    : null;
                QueueRegionUpdate();
                break;
        }
    }

    // ------------------------------------------------------------------ tabs.*

    private void HandleTabsScope(UiMessage message)
    {
        var tab = FindTab(message.tabId) ?? ActiveTab;
        switch (message.action)
        {
            case "create":
                _ = CreateTabFromShellAsync(message.tabId, message.activate);
                break;
            case "activate":
                ActivateTab(message.tabId);
                break;
            case "close":
                CloseTab(message.tabId);
                break;
            case "close-many":
                foreach (var id in (message.ids ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries))
                {
                    CloseTab(id);
                }
                break;
            case "detach":
                DetachTab(message.tabId);
                break;
            case "reorder":
                ReorderTabs(message.ids);
                break;
            case "navigate":
                NavigateTab(message.tabId, message.url);
                if (FindTab(message.tabId) is { } navigated) FocusContent(navigated);
                break;
            case "go-back":
                NavigateHistory(tab, -1);
                break;
            case "go-forward":
                NavigateHistory(tab, 1);
                break;
            case "reload":
                ReloadTab(tab);
                break;
            case "home":
                GoHome(message.tabId);
                break;
            case "zoom":
                SetUiZoom(message.zoom);
                break;
            case "toggle-mute":
                if (tab?.Core != null)
                {
                    tab.Core.IsMuted = !tab.Core.IsMuted;
                    tab.IsMuted = tab.Core.IsMuted;
                    SendTabState(tab);
                }
                break;
            case "duplicate":
                _ = DuplicateTabAsync(message.tabId);
                break;
        }
    }

    private async Task CreateTabFromShellAsync(string? tabId, bool activate)
    {
        var tab = await CreateTabAsync(tabId, activate, NewTabUrl);
        if (tab != null && tab == ActiveTab) FocusContent(tab);
    }

    private async Task DuplicateTabAsync(string? tabId)
    {
        var source = FindTab(tabId);
        if (source == null) return;
        var url = source.Source;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) ||
            BrowserTab.IsInternalUrl(url))
        {
            url = NewTabUrl;
        }
        await CreateTabAsync(null, true, url);
    }

    private static void ReloadTab(BrowserTab? tab)
    {
        if (tab?.Core == null) return;
        if (tab.IsLoading)
        {
            tab.StopRequested = true;
            tab.Core.Stop();
        }
        else
        {
            tab.Core.Reload();
        }
    }

    private void GoHome(string? tabId)
    {
        var tab = FindTab(tabId);
        if (tab?.Core == null) return;
        var home = AppHost.Profile.GetSettings().HomePageUrl;
        if (string.IsNullOrWhiteSpace(home) || string.Equals(home, "about:start", StringComparison.OrdinalIgnoreCase))
        {
            NavigateTab(tab.Id, NewTabUrl, true);
        }
        else
        {
            NavigateTab(tab.Id, home);
        }
        FocusContent(tab);
    }

    /// <summary>
    /// 缩放同时作用于微端自身 UI（外壳 WebView2）和所有标签页，并记住到设置里。
    /// 外壳布局在 UpdateNativeLayout/UpdateShellRegion 里按 _uiZoom 换算，所以区域裁剪会跟着一起变。
    /// </summary>
    private void SetUiZoom(int zoomPercent)
    {
        zoomPercent = Math.Max(25, Math.Min(500, zoomPercent));
        var factor = zoomPercent / 100.0;
        if (Math.Abs(factor - _uiZoom) < 0.0005) return;
        _uiZoom = factor;

        try { ShellView.ZoomFactor = factor; } catch { }
        foreach (var tab in _tabs)
        {
            tab.ZoomPercent = zoomPercent;
            try { tab.View.ZoomFactor = factor; } catch { }
        }

        var settings = AppHost.Profile.GetSettings();
        if (settings.DefaultZoom != zoomPercent)
        {
            settings.DefaultZoom = zoomPercent;
            AppHost.Profile.SaveSettings(settings);
        }

        UpdateNativeLayout();
        QueueRegionUpdate();
        if (ActiveTab is { } active) SendTabState(active);
    }

    /// <summary>把标签页拖出标签栏：在本窗口关闭它，并在鼠标位置新开一个窗口承接。</summary>
    private void DetachTab(string? tabId)
    {
        var tab = FindTab(tabId);
        if (tab?.Core == null) return;

        string? target = null;
        var source = tab.Source;
        if (!BrowserTab.IsInternalUrl(source))
        {
            target = source;
        }
        else if (!string.IsNullOrWhiteSpace(tab.FailedNavigationUrl))
        {
            target = tab.FailedNavigationUrl;
        }

        CloseTab(tab.Id);
        Log(new { type = "tab-detach", url = target ?? "", hostTs = Now() });

        var window = new MainWindow(target ?? NewTabUrl);
        Native.GetCursorPos(out var cursor);
        var workArea = SystemParameters.WorkArea;
        window.Left = Math.Max(workArea.Left, Math.Min(cursor.X - window.Width / 2, workArea.Right - window.Width));
        window.Top = Math.Max(workArea.Top, Math.Min(cursor.Y - 24, workArea.Bottom - window.Height));
        window.Show();
        window.Activate();
    }

    // ------------------------------------------------------------------ perf.*（星舰优化面板）

    private void HandlePerfScope(UiMessage message)
    {
        if (_perf == null) return;
        switch (message.action)
        {
            case "set-recording":
                _perf.SetRecording(message.enabled, "host");
                break;
            case "set-hud":
                _perf.SetOption("hud", message.enabled);
                break;
            case "set-turbo":
                _perf.SetOption("turbo", message.enabled);
                break;
            case "set-css-var-coalescing":
                _perf.SetOption("cssVar", message.enabled);
                break;
            case "set-run-header-click-fix":
                _perf.SetOption("clickFix", message.enabled);
                break;
            case "set-deep-profile":
                _perf.SetOption("deepProfile", message.enabled);
                break;
            case "marker":
                _perf.MarkFromHost();
                break;
            case "open-logs":
                OpenLogsDirectory();
                break;
        }
    }

    private void OpenLogsDirectory()
    {
        try
        {
            Directory.CreateDirectory(AppHost.LogDir);
            Process.Start(new ProcessStartInfo { FileName = AppHost.LogDir, UseShellExecute = true });
        }
        catch (Exception ex)
        {
            ShowToast("无法打开日志目录：" + ex.Message);
        }
    }

    // ------------------------------------------------------------------ 设置

    private static SearchProviderRecord? SelectedSearchProvider()
    {
        var settings = AppHost.Profile.GetSettings();
        return settings.SearchProviders.Find(provider => provider.Id == settings.SearchEngine) ??
               settings.SearchProviders.FirstOrDefault();
    }

    private void SendSettingsState()
    {
        var settings = AppHost.Profile.GetSettings();
        var providers = settings.SearchProviders
            .Select(provider => new Dictionary<string, object>
            {
                ["id"] = provider.Id,
                ["name"] = provider.Name,
                ["urlTemplate"] = provider.UrlTemplate,
            })
            .ToList();

        string runtimeVersion;
        try { runtimeVersion = ShellView.CoreWebView2?.Environment.BrowserVersionString ?? ""; }
        catch { runtimeVersion = ""; }
        var separator = runtimeVersion.IndexOf(' ');
        if (separator > 0) runtimeVersion = runtimeVersion[..separator];

        PostShell(new
        {
            type = "settings-state",
            version = settings.Version,
            theme = settings.Theme,
            startupMode = settings.StartupMode,
            startupPageKind = settings.StartupPageKind,
            startupUrl = settings.StartupUrl,
            startupUrls = settings.StartupUrls ?? new List<string>(),
            newTabMode = settings.NewTabMode,
            searchEngine = settings.SearchEngine,
            searchProviders = providers,
            showSearchSuggestions = settings.ShowSearchSuggestions,
            cookiePolicy = settings.CookiePolicy,
            allowProtectedMedia = settings.AllowProtectedMedia,
            enablePagePrediction = settings.EnablePagePrediction,
            enableSmartScreen = settings.EnableSmartScreen,
            readingStyle = settings.ReadingStyle,
            readingSize = settings.ReadingSize,
            defaultZoom = settings.DefaultZoom,
            showHomeButton = settings.ShowHomeButton,
            homePageUrl = settings.HomePageUrl,
            blockPopups = settings.BlockPopups,
            enableFlash = settings.EnableFlash,
            alwaysUseCaretBrowsing = settings.AlwaysUseCaretBrowsing,
            offerToSavePasswords = settings.OfferToSavePasswords,
            saveFormEntries = settings.SaveFormEntries,
            sendDoNotTrack = settings.SendDoNotTrack,
            enableCortanaAssistance = false,
            cortanaAvailable = false,
            webViewVersion = runtimeVersion,
        });
    }

    private static bool TryNormalizeStartupUrl(string? rawAddress, out Uri target)
    {
        target = null!;
        var input = (rawAddress ?? "").Trim();
        if (input.Length == 0 || input.IndexOfAny(new[] { ' ', '\t', '\r', '\n' }) >= 0) return false;

        if (Uri.TryCreate(input, UriKind.Absolute, out var absolute) &&
            (absolute.Scheme == Uri.UriSchemeHttp || absolute.Scheme == Uri.UriSchemeHttps))
        {
            target = absolute;
            return true;
        }

        if (!Uri.TryCreate("https://" + input, UriKind.Absolute, out var candidate) ||
            string.IsNullOrWhiteSpace(candidate.Host))
        {
            return false;
        }

        var hostType = Uri.CheckHostName(candidate.Host);
        var scheme = hostType == UriHostNameType.IPv4 || hostType == UriHostNameType.IPv6 ? "http://" : "https://";
        return Uri.TryCreate(scheme + input, UriKind.Absolute, out target);
    }

    private void HandleSettingsMessage(UiMessage message)
    {
        if (message.action == "refresh")
        {
            SendSettingsState();
            return;
        }

        if (message.action != "set" || string.IsNullOrWhiteSpace(message.key)) return;

        var settings = AppHost.Profile.GetSettings();
        switch (message.key)
        {
            case "theme": settings.Theme = message.value ?? "light"; break;
            case "startup-mode": settings.StartupMode = message.value ?? "specific"; break;
            case "startup-page-kind":
                settings.StartupPageKind = message.value ?? "custom";
                break;
            case "startup-url":
                if (!TryNormalizeStartupUrl(message.value, out var startupTarget)) return;
                settings.StartupPageKind = "custom";
                settings.StartupUrl = startupTarget.AbsoluteUri;
                settings.StartupUrls = new List<string> { startupTarget.AbsoluteUri };
                break;
            case "startup-urls":
            {
                List<string>? requested;
                try { requested = JsonSerializer.Deserialize<List<string>>(message.value ?? "[]"); }
                catch { return; }
                var normalized = new List<string>();
                foreach (var candidate in requested ?? new List<string>())
                {
                    if (!TryNormalizeStartupUrl(candidate, out var normalizedUrl)) continue;
                    var absolute = normalizedUrl.AbsoluteUri;
                    if (!normalized.Exists(item => string.Equals(item, absolute, StringComparison.OrdinalIgnoreCase)))
                    {
                        normalized.Add(absolute);
                    }
                }
                settings.StartupPageKind = "custom";
                settings.StartupUrls = normalized;
                settings.StartupUrl = normalized.Count > 0 ? normalized[0] : "";
                break;
            }
            case "new-tab-mode": settings.NewTabMode = message.value ?? "blank"; break;
            case "search-engine": settings.SearchEngine = message.value ?? "bing"; break;
            case "show-search-suggestions": settings.ShowSearchSuggestions = message.enabled; break;
            case "search-provider-upsert":
            {
                SearchProviderRecord? requestedProvider;
                try { requestedProvider = JsonSerializer.Deserialize<SearchProviderRecord>(message.value ?? "{}", ShellJson); }
                catch { return; }
                if (string.IsNullOrWhiteSpace(requestedProvider?.Name) ||
                    string.IsNullOrWhiteSpace(requestedProvider.UrlTemplate))
                {
                    return;
                }
                var requestedTemplate = requestedProvider.UrlTemplate.Trim().Replace("%s", "{searchTerms}");
                if (requestedTemplate.IndexOf("{searchTerms}", StringComparison.Ordinal) < 0 ||
                    !Uri.TryCreate(requestedTemplate.Replace("{searchTerms}", "test"), UriKind.Absolute, out var requestedUri) ||
                    (requestedUri.Scheme != Uri.UriSchemeHttp && requestedUri.Scheme != Uri.UriSchemeHttps))
                {
                    return;
                }
                var existing = settings.SearchProviders.Find(item =>
                    string.Equals(item.Name, requestedProvider.Name.Trim(), StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(item.UrlTemplate, requestedTemplate, StringComparison.OrdinalIgnoreCase));
                if (existing == null)
                {
                    existing = new SearchProviderRecord { Id = Guid.NewGuid().ToString("N") };
                    settings.SearchProviders.Add(existing);
                }
                existing.Name = requestedProvider.Name.Trim();
                existing.UrlTemplate = requestedTemplate;
                if (message.enabled) settings.SearchEngine = existing.Id;
                break;
            }
            case "search-provider-delete":
            {
                SearchProviderRecord? deleteRequest;
                try { deleteRequest = JsonSerializer.Deserialize<SearchProviderRecord>(message.value ?? "{}", ShellJson); }
                catch { return; }
                settings.SearchProviders.RemoveAll(item =>
                    (!string.IsNullOrWhiteSpace(deleteRequest?.Name) &&
                     string.Equals(item.Name, deleteRequest.Name.Trim(), StringComparison.OrdinalIgnoreCase)) ||
                    (!string.IsNullOrWhiteSpace(deleteRequest?.UrlTemplate) &&
                     string.Equals(item.UrlTemplate, deleteRequest.UrlTemplate.Trim().Replace("%s", "{searchTerms}"),
                         StringComparison.OrdinalIgnoreCase)));
                if (!settings.SearchProviders.Exists(item => item.Id == settings.SearchEngine))
                {
                    settings.SearchEngine = settings.SearchProviders.Count > 0 ? settings.SearchProviders[0].Id : "";
                }
                break;
            }
            case "reading-style": settings.ReadingStyle = message.value ?? "default"; break;
            case "reading-size": settings.ReadingSize = message.value ?? "medium"; break;
            case "default-zoom": settings.DefaultZoom = Math.Max(25, Math.Min(500, message.zoom)); break;
            case "show-home-button": settings.ShowHomeButton = message.enabled; break;
            case "block-popups": settings.BlockPopups = message.enabled; break;
            case "enable-flash": settings.EnableFlash = message.enabled; break;
            case "caret-browsing": settings.AlwaysUseCaretBrowsing = message.enabled; break;
            case "offer-save-passwords": settings.OfferToSavePasswords = message.enabled; break;
            case "save-form-entries": settings.SaveFormEntries = message.enabled; break;
            case "send-do-not-track": settings.SendDoNotTrack = message.enabled; break;
            case "cookie-policy":
                if (message.value != "allow" && message.value != "third-party" && message.value != "block-all") return;
                settings.CookiePolicy = message.value;
                break;
            case "allow-protected-media": settings.AllowProtectedMedia = message.enabled; break;
            case "enable-page-prediction": settings.EnablePagePrediction = message.enabled; break;
            case "enable-smartscreen": settings.EnableSmartScreen = message.enabled; break;
            case "enable-cortana-assistance": return;
            case "home-page-url":
            {
                var homeAddress = (message.value ?? "").Trim();
                if (string.Equals(homeAddress, "about:start", StringComparison.OrdinalIgnoreCase))
                {
                    settings.HomePageUrl = "about:start";
                }
                else if (TryNormalizeStartupUrl(homeAddress, out var homeTarget))
                {
                    settings.HomePageUrl = homeTarget.AbsoluteUri;
                }
                else
                {
                    return;
                }
                break;
            }
            default:
                return;
        }

        AppHost.Profile.SaveSettings(settings);
    }

    private void Profile_SettingsChanged()
    {
        var settings = AppHost.Profile.GetSettings();
        foreach (var tab in _tabs)
        {
            tab.ApplyProfileSettings();
            ApplyThemeToTab(tab);
            ApplyCaretBrowsingToTab(tab);
        }
        if (Math.Abs(settings.DefaultZoom / 100.0 - _uiZoom) > 0.0005)
        {
            SetUiZoom(settings.DefaultZoom);
        }
        SendSettingsState();
        SendFavoritesState();
        _ = ApplyReadingSettingsToTabsAsync(settings);
        QueueRegionUpdate();
    }

    // ------------------------------------------------------------------ 网页（内容页）→ 宿主

    private void HandleContentErrorAction(BrowserTab tab, UiMessage message)
    {
        switch (message.action)
        {
            case "retry":
                NavigateTab(tab.Id, message.url);
                break;
            case "search":
                NavigateTab(tab.Id, "https://cn.bing.com/search?q=" + Uri.EscapeDataString(message.url ?? ""));
                break;
            case "go-back":
                NavigateHistory(tab, -1);
                break;
            case "query-history":
                // 错误页询问是否有可返回的历史，用来决定是否显示“返回上一页”。
                if (tab.Core != null)
                {
                    tab.Core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "error-history", canGoBack = CanNavigateBack(tab) }));
                }
                break;
            case "open-network-settings":
                OpenSystemSettings("ms-settings:network-wifi");
                break;
            case "open-proxy-settings":
                OpenSystemSettings("ms-settings:network-proxy");
                break;
            case "continue-certificate":
                if (!string.IsNullOrWhiteSpace(message.url)) NavigateTab(tab.Id, message.url);
                break;
        }
    }

    private static void OpenSystemSettings(string settingsUri)
    {
        try
        {
            Process.Start(new ProcessStartInfo(settingsUri) { UseShellExecute = true });
        }
        catch
        {
            // 系统无法打开设置页时保持浏览器可用
        }
    }

    private void HandleNewTabAction(BrowserTab tab, UiMessage message)
    {
        switch (message.action)
        {
            case "focus-address":
                FocusNewTabAddressBar(tab);
                break;
            case "restore-start":
                try { tab.Core?.Navigate(NewTabUrl); } catch { }
                break;
            case "ready":
                PostNewTabLinks(tab);
                break;
        }
    }

    private void FocusNewTabAddressBar(BrowserTab tab)
    {
        if (tab.Core == null || tab != ActiveTab) return;
        // 新建标签页里点搜索框：内容区换成空白底，输入焦点交给外壳地址栏（与浏览器行为一致）。
        tab.Core.Navigate(BlankUrl);
        FocusShellAddressBar(newTab: true);
    }

    private void FocusShellAddressBar(bool newTab = false)
    {
        if (!_shellReady) return;
        try { ShellView.Focus(); } catch { }
        PostShell(new { type = "focus-address", inPrivate = false, newTab });
    }

    private void PostNewTabLinks(BrowserTab tab)
    {
        var core = tab.Core;
        if (core == null || !BrowserTab.IsNewTabUrl(tab.Source)) return;

        var links = new List<object>();
        if (AppHost.Profile.GetSettings().NewTabMode != "blank")
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var favorites = AppHost.Profile.GetFavorites();
            foreach (var favorite in favorites.Take(12))
            {
                if (string.IsNullOrWhiteSpace(favorite.Url) || !seen.Add(favorite.Url)) continue;
                links.Add(new { Title = favorite.Title, Url = favorite.Url, Favicon = favorite.Favicon });
            }
            if (links.Count == 0)
            {
                links.Add(new { Title = "星舰智能工作流", Url = AppHost.DefaultTargetUrl, Favicon = "" });
            }
        }

        try
        {
            core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "newtab-links", links }, ShellJson));
        }
        catch
        {
            // ignore
        }
    }

    // ------------------------------------------------------------------ 浏览器快捷键（网页或外壳拥有焦点时）

    private void Window_PreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.System && Keyboard.Modifiers == ModifierKeys.None) return;

        var key = e.Key == Key.System ? e.SystemKey : e.Key;
        var modifiers = Keyboard.Modifiers;
        var control = modifiers.HasFlag(ModifierKeys.Control);
        var shift = modifiers.HasFlag(ModifierKeys.Shift);
        var alt = modifiers.HasFlag(ModifierKeys.Alt);

        if (control && !alt)
        {
            switch (key)
            {
                case Key.T when !shift:
                    PostShell(new { type = "new-tab" });
                    e.Handled = true;
                    return;
                case Key.W when !shift:
                    PostShell(new { type = "close-active-tab" });
                    e.Handled = true;
                    return;
                case Key.Tab:
                    PostShell(new { type = "cycle-tab", direction = shift ? -1 : 1 });
                    e.Handled = true;
                    return;
                case Key.N when !shift:
                    OpenBrowserWindow(null);
                    e.Handled = true;
                    return;
                case Key.L when !shift:
                    FocusShellAddressBar();
                    e.Handled = true;
                    return;
                case Key.F when !shift:
                    if (_shellReady) PostShell(new { type = "open-find" });
                    e.Handled = true;
                    return;
                case Key.R when !shift:
                    ReloadTab(ActiveTab);
                    e.Handled = true;
                    return;
                case Key.P when !shift:
                    try { ActiveTab?.Core?.ShowPrintUI(); } catch { }
                    e.Handled = true;
                    return;
            }
            return;
        }

        if (!control && !alt && !shift)
        {
            switch (key)
            {
                case Key.F5:
                    ReloadTab(ActiveTab);
                    e.Handled = true;
                    return;
                case Key.F11:
                    ToggleFullscreen();
                    e.Handled = true;
                    return;
                case Key.F12:
                    try { ActiveTab?.Core?.OpenDevToolsWindow(); } catch { }
                    e.Handled = true;
                    return;
                case Key.F7:
                    ToggleTemporaryCaretBrowsing();
                    e.Handled = true;
                    return;
            }
            return;
        }

        if (alt && !control)
        {
            var active = ActiveTab;
            if (active?.Core == null) return;
            if (key == Key.Left && CanNavigateBack(active))
            {
                NavigateHistory(active, -1);
                e.Handled = true;
            }
            else if (key == Key.Right && CanNavigateForward(active))
            {
                NavigateHistory(active, 1);
                e.Handled = true;
            }
        }
    }

    // ------------------------------------------------------------------ 会话

    /// <summary>最后一个窗口关闭时记下打开的标签页，供“打开方式：前页”恢复。</summary>
    private void SaveSession(bool otherWindowsRemain)
    {
        if (otherWindowsRemain) return;
        try
        {
            var record = new SessionRecord();
            foreach (var tab in _tabs)
            {
                var source = !string.IsNullOrWhiteSpace(tab.PendingNavigationUrl)
                    ? tab.PendingNavigationUrl
                    : !string.IsNullOrWhiteSpace(tab.FailedNavigationUrl)
                        ? tab.FailedNavigationUrl
                        : tab.Source;
                if (BrowserTab.IsInternalUrl(source) || string.IsNullOrWhiteSpace(source)) continue;
                if (!Uri.TryCreate(source, UriKind.Absolute, out var uri) ||
                    (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    continue;
                }
                record.Tabs.Add(new SessionTab { Url = source, Title = tab.Title });
                if (tab.Id == _activeTabId) record.ActiveIndex = record.Tabs.Count - 1;
            }
            AppHost.Profile.SaveSession(record);
        }
        catch
        {
            // 会话保存失败不影响关闭
        }
    }

    // ------------------------------------------------------------------ 收藏夹导入（未移植扫描器，返回空结果）

    private void HandleFavoritesImportScope(UiMessage message)
    {
        if (message.action == "scan")
        {
            PostShell(new { type = "favorites-import-sources", sources = new List<object>() });
        }
        else if (message.action == "import")
        {
            PostShell(new { type = "favorites-import-result", count = 0 });
        }
    }
}
