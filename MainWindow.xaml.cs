using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace StarshipMicro;

/// <summary>
/// 浏览器主窗口（Edge 10240 风格外壳）。
/// 结构：一个覆盖整窗的透明 HTML 外壳 WebView2（标签栏/工具栏/浮层），下面是每个标签页各自的 WebView2。
/// 外壳所在的原生窗口用 Region 裁剪：平时只露出顶部常驻条和边缘缩放条，有浮层打开时再展开。
/// </summary>
public partial class MainWindow : Window
{
    private const double ResizeBorderDip = 7;

    public static readonly string NewTabUrl = "https://" + AppHost.ContentHostName + "/newtab.html";
    public static readonly string BlankUrl = "https://" + AppHost.ContentHostName + "/blank.html";
    public static readonly string ShellOrigin = "https://" + AppHost.ShellHostName;
    public static readonly string ContentOrigin = "https://" + AppHost.ContentHostName;

    internal static readonly List<MainWindow> OpenWindows = new();

    private static readonly JsonSerializerOptions ShellJson = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNameCaseInsensitive = true,
    };

    private readonly string? _initialUrl;
    private readonly List<BrowserTab> _tabs = new();

    // 下载提示与进行中的下载
    private readonly Dictionary<string, PendingDownloadPrompt> _pendingDownloads = new(StringComparer.Ordinal);
    private readonly List<string> _pendingDownloadOrder = new();
    private readonly Dictionary<string, CoreWebView2DownloadOperation> _downloadOperations = new(StringComparer.Ordinal);
    private readonly HashSet<string> _currentSessionDownloadIds = new(StringComparer.Ordinal);

    private PerfController? _perf;
    private string? _activeTabId;
    private int _nextTabId = 2;
    private bool _shellReady;
    private bool _closeConfirmed;
    private bool _fullscreen;
    private bool _splashPending = true;
    private IntPtr _shellHwnd;
    private double _shellChromeHeight = 88;
    /// <summary>界面缩放倍数（同时作用于外壳 UI 与所有标签页）。1.0 表示 100%。</summary>
    private double _uiZoom = 1.0;
    private double _pinnedWidth;
    private string _overlay = "none";
    private bool _shellDownloadShelf;
    private bool _shellFindBar;
    private Rect? _findOptionsRect;
    private List<ShellRect> _extraRects = new();
    private bool _regionUpdateQueued;
    private WindowState _fullscreenRestoreState;
    private Rect _fullscreenRestoreBounds;
    private string _accentColor = "#0078D7";

    public MainWindow() : this(ReadInitialUrl())
    {
    }

    public MainWindow(string? initialUrl)
    {
        _initialUrl = initialUrl;
        InitializeComponent();
        OpenWindows.Add(this);

        var workArea = SystemParameters.WorkArea;
        Width = Math.Min(1520, Math.Max(MinWidth, workArea.Width - 48));
        Height = Math.Min(920, Math.Max(MinHeight, workArea.Height - 48));
        Left = workArea.Left + Math.Max(0, (workArea.Width - Width) / 2);
        Top = workArea.Top + Math.Max(0, (workArea.Height - Height) / 2);

        try
        {
            Icon = System.Windows.Media.Imaging.BitmapFrame.Create(
                new Uri(Path.Combine(AppHost.ShellDir, "edge-logo-blue.png"), UriKind.Absolute));
        }
        catch
        {
            // 图标缺失不影响使用
        }

        _accentColor = ReadWindowsAccentColor();
        Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(_accentColor));

        Loaded += MainWindow_Loaded;
        SourceInitialized += (_, _) =>
        {
            var source = (HwndSource?)HwndSource.FromVisual(this);
            source?.AddHook(WindowProc);
        };
        StateChanged += (_, _) =>
        {
            SendWindowState();
            QueueRegionUpdate();
        };
        LocationChanged += (_, _) => SendWindowState();
        SizeChanged += (_, _) =>
        {
            QueueRegionUpdate();
            SendWindowState();
        };
        PreviewKeyDown += Window_PreviewKeyDown;
        Activated += (_, _) => UpdateFullscreenTopmost();
        Deactivated += (_, _) => UpdateFullscreenTopmost();
    }

    /// <summary>
    /// 全屏时盖住任务栏。窗口被裁出了 Region（只露出顶部工具栏），资源管理器不会把它当成全屏窗口来自动隐藏任务栏，
    /// 所以只在“全屏且处于激活状态”期间置顶；切到别的程序后立即恢复，不影响其它窗口。
    /// </summary>
    private void UpdateFullscreenTopmost()
    {
        var topmost = _fullscreen && IsActive;
        if (Topmost != topmost) Topmost = topmost;
    }

    // ------------------------------------------------------------------ 给标签页 / 性能控制器用的入口

    internal System.Windows.Controls.Panel ContentHostPanel => ContentHost;

    internal IReadOnlyList<BrowserTab> Tabs => _tabs;

    internal BrowserTab? ActiveTab => FindTab(_activeTabId);

    public bool IsShellReady => _shellReady;

    private static long Now() => DateTimeOffset.Now.ToUnixTimeMilliseconds();

    private static void Log(object record) => AppHost.Logger.Write(record);

    private static string? ReadInitialUrl()
    {
        var args = Environment.GetCommandLineArgs();
        if (args.Length > 1 && Uri.TryCreate(args[1], UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return uri.AbsoluteUri;
        }
        return null;
    }

    public void PostShell(object payload)
    {
        if (!_shellReady) return;
        try
        {
            ShellView.CoreWebView2!.PostWebMessageAsJson(JsonSerializer.Serialize(payload, ShellJson));
        }
        catch
        {
            // ignore
        }
    }

    public void ShowToast(string text)
    {
        PostShell(new { type = "toast", text });
    }

    // ------------------------------------------------------------------ 启动

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        Log(new
        {
            type = "session-start",
            app = "StarshipMicro",
            version = AppHost.AppVersion,
            session = AppHost.SessionId,
            url = _initialUrl ?? "",
            logFile = AppHost.Logger.FilePath,
            os = Environment.OSVersion.ToString(),
            arch = System.Runtime.InteropServices.RuntimeInformation.ProcessArchitecture.ToString(),
            agentChars = AppHost.AgentJs.Length,
            hostTs = Now()
        });

        _perf = new PerfController(this);
        AppHost.Profile.SettingsChanged += Profile_SettingsChanged;

        try
        {
            var environment = await AppHost.GetEnvironmentAsync();

            // 外壳先于任何标签页创建，这样主窗口的直接子窗口里只有它一个。
            ShellView.Visibility = Visibility.Visible;
            ShellView.DefaultBackgroundColor = System.Drawing.Color.Transparent;
            await ShellView.EnsureCoreWebView2Async(environment);
            var shellCore = ShellView.CoreWebView2!;
            var shellSettings = shellCore.Settings;
            shellSettings.AreDevToolsEnabled = true;
            shellSettings.AreDefaultContextMenusEnabled = false;
            shellSettings.AreBrowserAcceleratorKeysEnabled = false;
            shellSettings.IsStatusBarEnabled = false;
            shellSettings.IsZoomControlEnabled = false;
            shellCore.SetVirtualHostNameToFolderMapping(
                AppHost.ShellHostName,
                AppHost.ShellDir,
                CoreWebView2HostResourceAccessKind.DenyCors);
            shellCore.WebMessageReceived += Shell_WebMessageReceived;
            shellCore.NavigationCompleted += Shell_NavigationCompleted;
            ShellView.SizeChanged += (_, _) =>
            {
                QueueRegionUpdate();
                BringShellToFront();
            };

            _uiZoom = Math.Max(25, Math.Min(500, AppHost.Profile.GetSettings().DefaultZoom)) / 100.0;
            try { ShellView.ZoomFactor = _uiZoom; } catch { }
            LocateShellWindow();
            UpdateNativeLayout();
            UpdateShellRegion();
            ShellView.Source = new Uri(ShellOrigin + "/index.html");

            Log(new
            {
                type = "webview2-ready",
                browserVersion = shellCore.Environment.BrowserVersionString,
                agentChars = AppHost.AgentJs.Length,
                shellHwnd = _shellHwnd.ToInt64(),
                hostTs = Now()
            });

            await CreateStartupTabsAsync();
            BringShellToFront();
        }
        catch (Exception ex)
        {
            ShowInitializationError(ex);
        }
    }

    private void ShowInitializationError(Exception ex)
    {
        Log(new { type = "init-error", error = ex.ToString(), hostTs = Now() });
        try { ShellView.Visibility = Visibility.Collapsed; } catch { }
        ErrorOverlayText.Text = "WebView2 初始化失败：\n" + ex.Message +
                                "\n\n请确认已安装 Microsoft Edge WebView2 Runtime 后重试。";
        ErrorOverlay.Visibility = Visibility.Visible;
    }

    private void LocateShellWindow()
    {
        var main = new WindowInteropHelper(this).Handle;
        var children = Native.GetDirectChildren(main);
        _shellHwnd = children.Count > 0 ? children[^1] : IntPtr.Zero;
        Log(new
        {
            type = "shell-window",
            children = children.Count,
            className = _shellHwnd == IntPtr.Zero ? "" : Native.GetWindowClass(_shellHwnd),
            hostTs = Now()
        });
    }

    private void Shell_NavigationCompleted(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        if (!e.IsSuccess)
        {
            ShowInitializationError(new InvalidOperationException("外壳界面加载失败：" + e.WebErrorStatus));
            return;
        }

        _shellReady = true;
        BringShellToFront();
        SendWindowState();
        SendSettingsState();
        SendFavoritesState();
        SendReadingListState();
        SendHistoryState();
        SendDownloadsState();
        foreach (var tab in _tabs)
        {
            if (tab.Id != "1") SendCreateShellTab(tab, false);
        }
        if (ActiveTab is { } active) SendTabState(active);
        _perf?.PushState();
        PostShell(new { type = "shell-ready", version = "v" + AppHost.AppVersion });
        QueueRegionUpdate();
    }

    /// <summary>启动时要打开的标签页；IsActive 标出恢复会话时最后查看的那个标签页。</summary>
    private IEnumerable<(string Url, bool IsNewTab, bool IsActive)> ResolveStartupTabs()
    {
        if (!string.IsNullOrWhiteSpace(_initialUrl))
        {
            yield return (_initialUrl, false, true);
            yield break;
        }

        var settings = AppHost.Profile.GetSettings();
        switch (settings.StartupMode)
        {
            case "start":
            case "new-tab":
                yield return (NewTabUrl, true, true);
                yield break;
            case "previous":
            {
                var session = AppHost.Profile.LoadSession();
                var restored = session.Tabs.Where(item => !string.IsNullOrWhiteSpace(item.Url)).ToList();
                if (restored.Count == 0)
                {
                    yield return (NewTabUrl, true, true);
                }
                else
                {
                    var activeIndex = session.ActiveIndex >= 0 && session.ActiveIndex < restored.Count ? session.ActiveIndex : restored.Count - 1;
                    for (var i = 0; i < restored.Count; i += 1) yield return (restored[i].Url, false, i == activeIndex);
                }
                yield break;
            }
            default:
            {
                var urls = settings.StartupPageKind == "custom"
                    ? settings.StartupUrls
                    : new List<string> { settings.StartupUrl };
                if (urls.Count == 0)
                {
                    yield return (NewTabUrl, true, true);
                }
                else
                {
                    // 多个启动页时最后一个置为当前标签页，前面的在后台加载。
                    for (var i = 0; i < urls.Count; i += 1) yield return (urls[i], false, i == urls.Count - 1);
                }
                yield break;
            }
        }
    }

    private async Task CreateStartupTabsAsync()
    {
        var first = true;
        foreach (var item in ResolveStartupTabs())
        {
            var target = item.IsNewTab ? NewTabUrl : item.Url;
            if (!Uri.TryCreate(target, UriKind.Absolute, out var uri) ||
                (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            {
                target = NewTabUrl;
            }
            await CreateTabAsync(first ? "1" : null, item.IsActive, target);
            first = false;
        }

        if (first) await CreateTabAsync("1", true, NewTabUrl);
    }

    // ------------------------------------------------------------------ 原生窗口：布局与区域裁剪

    private bool OverlayExpanded => _overlay is "menu" or "address-suggestions" or "settings" or "settings-pinned"
        or "modal" or "security" or "hub" or "hub-pinned" or "favorite";

    private void UpdateNativeLayout()
    {
        // 外壳上报的是 CSS 像素；界面缩放过以后 1 CSS 像素 = _uiZoom 个设备无关像素。
        ContentHost.Margin = new Thickness(0, _shellChromeHeight * _uiZoom, _pinnedWidth * _uiZoom, 0);
    }

    private void QueueRegionUpdate()
    {
        if (_regionUpdateQueued) return;
        _regionUpdateQueued = true;
        Dispatcher.BeginInvoke(DispatcherPriority.Background, () =>
        {
            _regionUpdateQueued = false;
            UpdateShellRegion();
        });
    }

    /// <summary>
    /// 外壳窗口覆盖整个窗口，这里决定它哪些部分“存在”：
    /// 启动页期间 / 有浮层时整窗可见；否则只保留顶部常驻条、固定面板、边缘缩放条和提示条。
    /// </summary>
    private void UpdateShellRegion()
    {
        if (_shellHwnd == IntPtr.Zero || !Native.GetWindowRect(_shellHwnd, out var windowRect)) return;
        var width = windowRect.Width;
        var height = windowRect.Height;
        if (width <= 0 || height <= 0) return;

        var scale = ShellView.ActualWidth > 0 ? width / ShellView.ActualWidth : 1.0;
        int Px(double dip) => (int)Math.Round(dip * scale);

        var rects = new List<Native.RECT>();
        if (_splashPending || OverlayExpanded)
        {
            rects.Add(new Native.RECT { Left = 0, Top = 0, Right = width, Bottom = height });
        }
        else
        {
            var chrome = Math.Min(height, Px(_shellChromeHeight * _uiZoom));
            rects.Add(new Native.RECT { Left = 0, Top = 0, Right = width, Bottom = chrome });

            if (_pinnedWidth > 0)
            {
                var pinned = Math.Min(width, Px(_pinnedWidth * _uiZoom));
                rects.Add(new Native.RECT { Left = width - pinned, Top = chrome, Right = width, Bottom = height });
            }

            if (!_fullscreen && WindowState != WindowState.Maximized)
            {
                var border = Px(ResizeBorderDip);
                rects.Add(new Native.RECT { Left = 0, Top = 0, Right = border, Bottom = height });
                rects.Add(new Native.RECT { Left = width - border, Top = 0, Right = width, Bottom = height });
                rects.Add(new Native.RECT { Left = 0, Top = height - border, Right = width, Bottom = height });
            }

            foreach (var rect in _extraRects)
            {
                rects.Add(new Native.RECT
                {
                    Left = Px(rect.Left * _uiZoom),
                    Top = Px(rect.Top * _uiZoom),
                    Right = Px((rect.Left + rect.Width) * _uiZoom),
                    Bottom = Px((rect.Top + rect.Height) * _uiZoom),
                });
            }

            if (_shellDownloadShelf)
            {
                // 下载状态栏：在（扣除固定面板后的）剩余区域底部居中，与外壳 .download-shelf 的定位一致。
                // 外壳 .download-shelf 的定位都在 CSS 像素里，先把控件尺寸换算回 CSS 像素再算。
                var shellWidth = ShellView.ActualWidth / _uiZoom;
                var shellHeight = ShellView.ActualHeight / _uiZoom;
                var available = Math.Max(0, shellWidth - _pinnedWidth);
                var shelfWidth = Math.Min(960, Math.Max(0, available - 24));
                var shelfLeft = Math.Max(0, (available - shelfWidth) / 2);
                var shelfHeight = Math.Min(62, Math.Max(0, shellHeight - _shellChromeHeight));
                if (shelfHeight > 0)
                {
                    rects.Add(new Native.RECT
                    {
                        Left = Px(shelfLeft * _uiZoom),
                        Top = Px((shellHeight - shelfHeight) * _uiZoom),
                        Right = Px((shelfLeft + shelfWidth) * _uiZoom),
                        Bottom = height,
                    });
                }
            }

            if (_findOptionsRect is { } options)
            {
                rects.Add(new Native.RECT
                {
                    Left = Px(options.Left * _uiZoom),
                    Top = Px(options.Top * _uiZoom),
                    Right = Px(options.Right * _uiZoom),
                    Bottom = Px(options.Bottom * _uiZoom),
                });
            }

        }

        var applied = Native.ApplyWindowRegion(_shellHwnd, rects);
        Log(new { type = "region-apply", ok = applied, hwnd = _shellHwnd.ToInt64(), splash = _splashPending, overlay = _overlay, chrome = _shellChromeHeight, pinned = _pinnedWidth, w = width, h = height, count = rects.Count, first = rects.Count > 0 ? rects[0].Bottom : -1, hostTs = Now() });
        FixFullscreenMainWindowRegion();
    }

    /// <summary>
    /// WPF 的 WindowChrome 在窗口最大化/全屏切换时会按“工作区”大小给主窗口设置 Region。
    /// 全屏窗口比工作区高（要盖住任务栏），这个旧 Region 会把窗口底部一条裁掉，任务栏就从裁掉的缝隙里露出来。
    /// </summary>
    private void FixFullscreenMainWindowRegion()
    {
        if (!_fullscreen || WindowState != WindowState.Maximized) return;
        var main = new WindowInteropHelper(this).Handle;
        if (main == IntPtr.Zero) return;
        // GetWindowRgnBox 在窗口没有 Region 时返回 ERROR(0)，这时不需要处理。
        if (Native.GetWindowRgnBox(main, out _) == 0) return;
        Native.SetWindowRgn(main, IntPtr.Zero, true);
    }

    private void BringShellToFront()
    {
        if (_shellHwnd == IntPtr.Zero) return;
        Native.SetWindowPos(_shellHwnd, Native.HwndTop, 0, 0, 0, 0,
            Native.SwpNoMove | Native.SwpNoSize | Native.SwpNoActivate);
    }

    private IntPtr WindowProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        // 无边框窗口最大化时，Windows 会把窗口放大到屏幕外一圈并盖住任务栏；这里把最大化范围钉在工作区（全屏时用整个屏幕）。
        if (msg == Native.WmGetMinMaxInfo && WindowState == WindowState.Maximized)
        {
            var monitor = Native.MonitorFromWindow(hwnd, Native.MonitorDefaultToNearest);
            var info = new Native.MONITORINFO { cbSize = Marshal.SizeOf<Native.MONITORINFO>() };
            if (monitor != IntPtr.Zero && Native.GetMonitorInfo(monitor, ref info))
            {
                var area = _fullscreen ? info.rcMonitor : info.rcWork;
                var mmi = Marshal.PtrToStructure<Native.MINMAXINFO>(lParam);
                mmi.ptMaxPosition.X = area.Left - info.rcMonitor.Left;
                mmi.ptMaxPosition.Y = area.Top - info.rcMonitor.Top;
                mmi.ptMaxSize.X = area.Width;
                mmi.ptMaxSize.Y = area.Height;
                Marshal.StructureToPtr(mmi, lParam, false);
            }
            handled = true;
            return IntPtr.Zero;
        }

        if (msg == Native.WmDwmColorizationColorChanged)
        {
            RefreshAccentColor();
        }

        return IntPtr.Zero;
    }

    private static string ReadWindowsAccentColor()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\DWM");
            if (key?.GetValue("ColorizationColor") is int value)
            {
                var color = System.Drawing.Color.FromArgb(value);
                return string.Format("#{0:X2}{1:X2}{2:X2}", color.R, color.G, color.B);
            }
        }
        catch
        {
            // 读取失败用默认强调色
        }
        return "#0078D7";
    }

    private void RefreshAccentColor()
    {
        var color = ReadWindowsAccentColor();
        if (color == _accentColor) return;
        _accentColor = color;
        Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(color));
        SendWindowState();
    }

    private void SendWindowState()
    {
        if (!_shellReady) return;
        PostShell(new
        {
            type = "window-state",
            maximized = WindowState == WindowState.Maximized,
            fullscreen = _fullscreen,
            accentColor = _accentColor,
        });
    }

    // ------------------------------------------------------------------ 标签页管理

    private BrowserTab? FindTab(string? id) =>
        id == null ? null : _tabs.FirstOrDefault(tab => tab.Id == id);

    private string NextTabId()
    {
        string id;
        do
        {
            id = _nextTabId.ToString();
            _nextTabId += 1;
        } while (FindTab(id) != null);
        return id;
    }

    internal async Task<BrowserTab?> CreateTabAsync(string? tabId, bool activate, string? url = null)
    {
        if (!string.IsNullOrWhiteSpace(tabId) && FindTab(tabId) is { } existing)
        {
            if (activate) ActivateTab(existing.Id);
            return existing;
        }

        var tab = new BrowserTab(tabId ?? NextTabId(), this);
        var start = string.IsNullOrWhiteSpace(url) ? NewTabUrl : url!;
        tab.ZoomPercent = (int)Math.Round(_uiZoom * 100);
        if (BrowserTab.IsInternalUrl(start))
        {
            tab.DisplayUrl = "";
            tab.Title = BrowserTab.IsNewTabUrl(start) ? BrowserTab.NewTabTitle : "";
        }
        else
        {
            tab.DisplayUrl = FormatAddressForDisplay(start);
            tab.Title = tab.DisplayUrl;
            UpdateSecurityState(tab, start);
        }

        _tabs.Add(tab);
        ContentHost.Children.Add(tab.View);
        try
        {
            await tab.InitializeAsync();
        }
        catch (Exception ex)
        {
            Log(new { type = "tab-init-error", tabId = tab.Id, error = ex.Message, hostTs = Now() });
            _tabs.Remove(tab);
            tab.Close();
            return null;
        }

        if (int.TryParse(tab.Id, out var numeric) && numeric >= _nextTabId) _nextTabId = numeric + 1;
        if (Math.Abs(tab.View.ZoomFactor - _uiZoom) > 0.001)
        {
            try { tab.View.ZoomFactor = _uiZoom; } catch { }
        }

        if (tab.Id != "1") SendCreateShellTab(tab, activate);
        if (activate)
        {
            ActivateTab(tab.Id);
        }
        else
        {
            // 先让它按完整尺寸布局一次，再收起：这样后台标签页里的网页是按真实视口排版的。
            tab.View.Visibility = Visibility.Visible;
            _ = Dispatcher.BeginInvoke(DispatcherPriority.Background, () =>
            {
                if (ActiveTab != tab) tab.View.Visibility = Visibility.Collapsed;
                BringShellToFront();
            });
            SendTabState(tab);
        }

        tab.Core?.Navigate(start);
        return tab;
    }

    public void ActivateTab(string? tabId)
    {
        var target = FindTab(tabId);
        if (target == null) return;

        foreach (var tab in _tabs)
        {
            tab.View.Visibility = tab == target ? Visibility.Visible : Visibility.Collapsed;
        }

        _activeTabId = target.Id;
        BringShellToFront();
        FocusContent(target);
        SendTabState(target);
        _perf?.RestartMetricsLoop();
        _perf?.PushState();
    }

    private static void FocusContent(BrowserTab tab)
    {
        try { tab.View.Focus(); } catch { }
    }

    /// <summary>外壳发起的关闭：外壳已经移除了标签元素，需要时也会自己指定下一个激活的标签页。</summary>
    private void CloseTab(string? tabId)
    {
        var tab = FindTab(tabId);
        if (tab == null) return;
        Log(new { type = "tab-close", tabId = tab.Id, source = "shell", hostTs = Now() });
        RemoveTab(tab);
    }

    /// <summary>
    /// 宿主侧发起的关闭（页面自己调用 window.close() 等）：由宿主挑相邻标签页激活，
    /// 并通知外壳移除对应的标签元素。关掉最后一个标签页时关闭窗口。
    /// </summary>
    internal void OnTabWindowCloseRequested(BrowserTab tab)
    {
        var index = _tabs.IndexOf(tab);
        if (index < 0) return;
        var wasActive = tab.Id == _activeTabId;
        Log(new { type = "tab-close", tabId = tab.Id, source = "page", hostTs = Now() });
        RemoveTab(tab);

        var next = _tabs.Count == 0 ? null : _tabs[Math.Min(index, _tabs.Count - 1)];
        PostShell(new { type = "tab-closed", tabId = tab.Id, activateId = next?.Id ?? "" });
        if (next == null)
        {
            Close();
            return;
        }
        if (wasActive) ActivateTab(next.Id);
    }

    /// <summary>按外壳标签栏里的视觉顺序重排，保证会话恢复、关闭其他标签页等操作的顺序和界面一致。</summary>
    private void ReorderTabs(string? ids)
    {
        var order = (ids ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries);
        if (order.Length < 2) return;
        static int Rank(BrowserTab tab, string[] order)
        {
            var index = Array.IndexOf(order, tab.Id);
            return index < 0 ? int.MaxValue : index;
        }
        _tabs.Sort((a, b) => Rank(a, order).CompareTo(Rank(b, order)));
    }

    private void RemoveTab(BrowserTab tab)
    {
        _tabs.Remove(tab);
        var wasActive = _activeTabId == tab.Id;
        if (wasActive) _activeTabId = null;
        tab.Close();
        if (!wasActive) return;

        // 外壳关闭当前标签页后会紧接着指定下一个激活的标签页；等本轮消息处理完仍未指定时再兜底，
        // 避免工具栏/性能面板指向空标签页。
        System.Windows.Threading.Dispatcher.CurrentDispatcher.BeginInvoke(
            System.Windows.Threading.DispatcherPriority.Background,
            new Action(() =>
            {
                if (ActiveTab == null && _tabs.Count > 0) ActivateTab(_tabs[^1].Id);
            }));
    }

    private async Task OpenUriInNewTabAsync(string uri)
    {
        var tab = await CreateTabAsync(null, true, uri);
        if (tab != null) Log(new { type = "new-tab", tabId = tab.Id, url = uri, hostTs = Now() });
    }

    private void SendCreateShellTab(BrowserTab tab, bool activate)
    {
        PostShell(new
        {
            type = "tab-created",
            tabId = tab.Id,
            title = tab.Title,
            favicon = tab.Favicon ?? "",
            url = tab.DisplayUrl ?? "",
            playingAudio = tab.IsPlayingAudio,
            muted = tab.IsMuted,
            activate
        });
    }

    internal void SendTabState(BrowserTab tab)
    {
        var core = tab.Core;
        if (core == null) return;
        PostShell(new
        {
            type = "tab-state",
            tabId = tab.Id,
            url = tab.DisplayUrl ?? "",
            title = tab.Title ?? "",
            loading = tab.IsLoading,
            canGoBack = CanNavigateBack(tab),
            canGoForward = CanNavigateForward(tab),
            secure = tab.IsSecure,
            securityHost = tab.SecurityHost ?? "",
            zoom = tab.ZoomPercent <= 0 ? 100 : tab.ZoomPercent,
            favicon = tab.Favicon ?? "",
            playingAudio = tab.IsPlayingAudio,
            muted = tab.IsMuted,
            readingAvailable = tab.ReadingAvailable,
            readingActive = tab.ReadingActive
        });
    }

    // ------------------------------------------------------------------ 标签页事件

    internal void OnTabNavigationStarting(BrowserTab tab, CoreWebView2NavigationStartingEventArgs e)
    {
        Log(new { type = "navigation-start", tabId = tab.Id, url = e.Uri, hostTs = Now() });
        // 新文档会重新注入代理，等它再次上报 hello。
        tab.AgentSeen = false;
        if (!BrowserTab.IsInternalUrl(e.Uri))
        {
            tab.ReadingAvailable = false;
            tab.ReadingActive = false;
            tab.DisplayUrl = FormatAddressForDisplay(e.Uri);
            tab.Favicon = "";
            tab.ErrorPageFallbackAttempted = false;
            UpdateSecurityState(tab, e.Uri);
            tab.StopRequested = false;
            tab.IsLoading = true;
            if (tab.Id == _activeTabId)
            {
                _perf?.ClearError();
                _perf?.PushState();
            }
        }
        SendTabState(tab);
    }

    internal void OnTabSourceChanged(BrowserTab tab)
    {
        var source = tab.Source;
        if (!BrowserTab.IsInternalUrl(source))
        {
            tab.DisplayUrl = FormatAddressForDisplay(source);
            UpdateSecurityState(tab, source);
        }
        SendTabState(tab);
    }

    internal void OnTabTitleChanged(BrowserTab tab)
    {
        var source = tab.Source;
        var title = tab.Core?.DocumentTitle ?? "";
        if (!BrowserTab.IsBlankUrl(source) && !string.IsNullOrWhiteSpace(title))
        {
            tab.Title = title;
        }
        SendTabState(tab);
        UpdateWindowTitle();
    }

    internal void OnTabFaviconChanged(BrowserTab tab)
    {
        UpdateLatestHistoryFavicon(tab);
        SendTabState(tab);
    }

    internal void OnTabHistoryChanged(BrowserTab tab)
    {
        if (tab.Id == _activeTabId) SendTabState(tab);
    }

    internal void OnTabFindChanged(BrowserTab tab)
    {
        if (_shellFindBar && tab.Id == _activeTabId) SendFindState(tab);
    }

    private void UpdateWindowTitle()
    {
        var active = ActiveTab;
        if (active == null) return;
        Title = string.IsNullOrWhiteSpace(active.Title) ? "星舰微端" : active.Title + " - 星舰微端";
    }

    internal async void OnTabNavigationCompleted(BrowserTab tab, CoreWebView2NavigationCompletedEventArgs e)
    {
        var core = tab.Core;
        if (core == null) return;

        tab.IsLoading = false;
        var source = core.Source ?? "";
        Log(new
        {
            type = "navigation-completed",
            tabId = tab.Id,
            url = source,
            success = e.IsSuccess,
            httpStatus = e.HttpStatusCode,
            error = e.WebErrorStatus.ToString(),
            hostTs = Now()
        });

        if (tab.StopRequested)
        {
            tab.StopRequested = false;
            tab.HistorySkipDirection = 0;
            SendTabState(tab);
            return;
        }

        // 后退/前进的回退路径（CDP 不可用时）：落在空白中转页或再次失败的地址上，继续同方向再走一步。
        // 任何一次导航完成都会清掉方向标记，不会影响后续的普通导航。
        var skipDirection = tab.HistorySkipDirection;
        tab.HistorySkipDirection = 0;
        RefreshHistoryStateAsync(tab);
        if (skipDirection != 0 && string.IsNullOrWhiteSpace(tab.PendingNavigationUrl) &&
            (BrowserTab.IsBlankUrl(source) || (!e.IsSuccess && !BrowserTab.IsInternalUrl(source) && !BrowserTab.IsMediaNavigationUrl(source))))
        {
            if (skipDirection < 0 ? core.CanGoBack : core.CanGoForward)
            {
                Log(new { type = "history-skip", tabId = tab.Id, direction = skipDirection, url = source, hostTs = Now() });
                NavigateHistory(tab, skipDirection);
                return;
            }
        }

        if (BrowserTab.IsBlankUrl(source) && !string.IsNullOrWhiteSpace(tab.PendingNavigationUrl))
        {
            var pending = tab.PendingNavigationUrl;
            tab.PendingNavigationUrl = "";
            tab.IsLoading = true;
            core.Navigate(pending);
            SendTabState(tab);
            return;
        }

        if (!e.IsSuccess && !BrowserTab.IsInternalUrl(source) && !BrowserTab.IsMediaNavigationUrl(source))
        {
            await ShowNavigationErrorPageAsync(tab, source, e.WebErrorStatus, e.HttpStatusCode);
            return;
        }

        if (!e.IsSuccess && BrowserTab.IsErrorPageUrl(source))
        {
            FallbackToStableErrorPage(tab);
            return;
        }

        if (!e.IsSuccess && BrowserTab.IsMediaNavigationUrl(source))
        {
            SendTabState(tab);
            return;
        }

        if (BrowserTab.IsErrorPageUrl(source))
        {
            // 后退/前进回到错误页时，地址栏要显示当初失败的地址，而不是上一个页面的地址。
            if (Uri.TryCreate(source, UriKind.Absolute, out var errorUri) && errorUri.Fragment.Length > 1)
            {
                string failed;
                try { failed = Uri.UnescapeDataString(errorUri.Fragment[1..]); }
                catch { failed = ""; }
                if (!string.IsNullOrWhiteSpace(failed)) tab.DisplayUrl = FormatAddressForDisplay(failed);
            }
            if (!await IsErrorPageDocumentHealthyAsync(tab))
            {
                FallbackToStableErrorPage(tab);
                return;
            }
        }

        var internalPage = BrowserTab.IsInternalUrl(source);
        if (!internalPage && !string.IsNullOrWhiteSpace(core.DocumentTitle))
        {
            tab.Title = core.DocumentTitle;
        }

        if (BrowserTab.IsNewTabUrl(source))
        {
            tab.Title = BrowserTab.NewTabTitle;
            tab.DisplayUrl = "";
            PostNewTabLinks(tab);
        }

        if (!internalPage)
        {
            RecordHistoryVisit(tab, source);
            tab.NavigatedOnce = true;
        }

        ApplyThemeToTab(tab);
        ApplyCaretBrowsingToTab(tab);
        tab.ReadingAvailable = await DetectReadingAvailabilityAsync(tab, source);
        if (!tab.ReadingAvailable) _ = RefreshReadingAvailabilityAfterDelayAsync(tab, source);

        if (_shellFindBar && tab.Id == _activeTabId)
        {
            await StartFindInTabAsync(tab, _currentFindQuery, _currentFindMatchCase, _currentFindWholeWord);
        }

        tab.OnNavigated();
        UpdateWindowTitle();

        if (tab.Id == _activeTabId)
        {
            _perf?.RestartMetricsLoop();
            _perf?.PushState();
        }

        if (!internalPage) _ = _perf?.ResendStateAsync(tab, 800) ?? Task.CompletedTask;
        SendTabState(tab);
    }

    internal void OnTabNewWindowRequested(BrowserTab tab, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return;
        }

        var blockPopups = AppHost.Profile.GetSettings().BlockPopups;
        Log(new
        {
            type = "new-window",
            tabId = tab.Id,
            url = e.Uri,
            action = blockPopups && !e.IsUserInitiated ? "blocked" : "open-new-tab",
            hostTs = Now()
        });
        if (blockPopups && !e.IsUserInitiated) return;
        _ = OpenUriInNewTabAsync(e.Uri);
    }

    internal void OnTabProcessFailed(BrowserTab tab, CoreWebView2ProcessFailedEventArgs e)
    {
        Log(new { type = "process-failed", tabId = tab.Id, kind = e.ProcessFailedKind.ToString(), hostTs = Now() });
        if (tab.Id == _activeTabId)
        {
            _perf?.ShowError("渲染进程异常，请刷新重试");
            ShowToast("页面渲染进程异常（" + e.ProcessFailedKind + "），请点击刷新按钮重试。");
        }
    }

    internal void OnTabFrameCreated(BrowserTab tab, CoreWebView2FrameCreatedEventArgs e)
    {
        string frameName = "";
        try { frameName = e.Frame.Name ?? ""; } catch { }

        Log(new { type = "frame-created", tabId = tab.Id, name = frameName, hostTs = Now() });

        if (!string.IsNullOrWhiteSpace(AppHost.AgentJs)) _ = InjectAgentIntoFrameAsync(e.Frame);
        _ = tab.InjectFrameTurboIntoFrameAsync(e.Frame, 0);
        _ = tab.InjectFrameTurboIntoFrameAsync(e.Frame, 900);
        _ = tab.InjectFrameTurboIntoFrameAsync(e.Frame, 2600);
    }

    private static async Task InjectAgentIntoFrameAsync(CoreWebView2Frame frame)
    {
        try
        {
            await frame.ExecuteScriptAsync(AppHost.AgentJs);
        }
        catch
        {
            // 个别沙箱帧不允许注入
        }
    }

    internal void OnTabWebMessageReceived(BrowserTab tab, CoreWebView2WebMessageReceivedEventArgs e)
    {
        string json;
        try { json = e.WebMessageAsJson; } catch { return; }
        if (string.IsNullOrWhiteSpace(json)) return;

        JsonNode? parsed;
        try { parsed = JsonNode.Parse(json); } catch { return; }
        if (parsed is not JsonObject obj) return;

        // 页面里的“大窗口”按钮：打开独立的输出查看器（不记录输出内容）。
        if (TryGetBool(obj["__starshipOutputViewer"], out var viewer) && viewer)
        {
            OpenOutputViewer(tab, obj["title"]?.GetValue<string>() ?? "", obj["text"]?.GetValue<string>() ?? "");
            return;
        }

        if (TryGetBool(obj["__starshipPerf"], out var perfMessage) && perfMessage)
        {
            if (string.Equals(obj["type"]?.GetValue<string>(), "hello", StringComparison.Ordinal))
            {
                tab.NavigatedOnce = true;
            }
            _perf?.TryHandleAgentMessage(tab, json);
            return;
        }

        var message = DeserializeMessage(json);
        if (message?.scope == null || message.action == null) return;

        var internalSource = e.Source != null &&
                             e.Source.StartsWith(ContentOrigin, StringComparison.OrdinalIgnoreCase);
        switch (message.scope)
        {
            case "tabs" when internalSource && message.action == "navigate":
                NavigateTab(tab.Id, message.url);
                FocusContent(tab);
                break;
            case "error" when internalSource:
                HandleContentErrorAction(tab, message);
                break;
            case "newtab" when internalSource:
                HandleNewTabAction(tab, message);
                break;
        }
    }

    private static bool TryGetBool(JsonNode? node, out bool value)
    {
        value = false;
        try
        {
            if (node is JsonValue jsonValue)
            {
                value = jsonValue.GetValue<bool>();
                return true;
            }
        }
        catch
        {
            // 不是布尔值
        }
        return false;
    }

    private void OpenOutputViewer(BrowserTab tab, string title, string text)
    {
        Log(new
        {
            type = "output-viewer-open",
            tabId = tab.Id,
            title,
            chars = text.Length,
            hostTs = Now()
        });

        try
        {
            var viewer = new OutputViewerWindow(title, text) { Owner = this };
            viewer.Show();
        }
        catch (Exception ex)
        {
            Log(new { type = "output-viewer-error", error = ex.Message, hostTs = Now() });
        }
    }

    // ------------------------------------------------------------------ 导航

    public void NavigateTab(string? tabId, string? rawAddress, bool replaceInitialPage = false)
    {
        // 没带 tabId 时作用于当前标签页。
        var tab = FindTab(tabId) ?? (string.IsNullOrEmpty(tabId) ? ActiveTab : null);
        if (tab?.Core == null || !TryNormalizeNavigationInput(rawAddress, out var target))
        {
            if (!string.IsNullOrWhiteSpace(rawAddress)) ShowToast("地址无效，无法打开。");
            return;
        }

        tab.DisplayUrl = FormatAddressForDisplay(target.AbsoluteUri);
        tab.Title = tab.DisplayUrl;
        tab.Favicon = "";
        UpdateSecurityState(tab, target.AbsoluteUri);
        tab.StopRequested = false;
        tab.IsLoading = true;
        tab.PendingNavigationUrl = target.AbsoluteUri;
        SendTabState(tab);

        // 与 v0.21.1 一致：直接导航到目标地址，不经过内部空白中转页。
        // 空白中转会让页面看到 content.starship.local 的 Referer，并多出一次无意义的导航。
        tab.PendingNavigationUrl = "";
        tab.Core.Navigate(target.AbsoluteUri);
    }

    private static bool TryNormalizeNavigationInput(string? rawAddress, out Uri target)
    {
        target = null!;
        var input = (rawAddress ?? "").Trim();
        if (input.Length == 0) return false;

        var localPath = input.Trim('"');
        if (File.Exists(localPath))
        {
            target = new Uri(Path.GetFullPath(localPath));
            return true;
        }

        if (Uri.TryCreate(input, UriKind.Absolute, out var absolute) &&
            (absolute.Scheme == Uri.UriSchemeHttp || absolute.Scheme == Uri.UriSchemeHttps ||
             (absolute.Scheme == Uri.UriSchemeFile && File.Exists(absolute.LocalPath))))
        {
            target = absolute;
            return true;
        }

        var containsWhitespace = input.IndexOfAny(new[] { ' ', '\t', '\r', '\n' }) >= 0;
        if (!containsWhitespace && input.IndexOf("://", StringComparison.Ordinal) < 0)
        {
            if (Uri.TryCreate("https://" + input, UriKind.Absolute, out var httpsCandidate))
            {
                var host = httpsCandidate.Host;
                var hostType = Uri.CheckHostName(host);
                var looksLikeHost = host.IndexOf('.') >= 0 ||
                                    string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase) ||
                                    hostType == UriHostNameType.IPv4 ||
                                    hostType == UriHostNameType.IPv6;
                if (looksLikeHost)
                {
                    if ((hostType == UriHostNameType.IPv4 || hostType == UriHostNameType.IPv6) &&
                        Uri.TryCreate("http://" + input, UriKind.Absolute, out var httpCandidate))
                    {
                        // 内网地址按老习惯走 http。
                        target = httpCandidate;
                        return true;
                    }
                    target = httpsCandidate;
                    return true;
                }
            }
        }

        var template = SelectedSearchProvider()?.UrlTemplate ?? "https://cn.bing.com/search?q={searchTerms}";
        target = new Uri(template.Replace("{searchTerms}", Uri.EscapeDataString(input)));
        return true;
    }

    public static string FormatAddressForDisplay(string? address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri)) return address ?? "";

        if (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
        {
            var result = uri.Host;
            if (!uri.IsDefaultPort) result += ":" + uri.Port;
            result += uri.PathAndQuery + uri.Fragment;
            return result.EndsWith("/", StringComparison.Ordinal) &&
                   uri.PathAndQuery == "/" && string.IsNullOrEmpty(uri.Fragment)
                ? result[..^1]
                : result;
        }

        return uri.AbsoluteUri;
    }

    private static void UpdateSecurityState(BrowserTab tab, string? address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            tab.IsSecure = false;
            tab.SecurityHost = "";
            return;
        }

        // 新建标签页/错误页等内置页面是本地生成的，不该显示“安全连接”的锁图标。
        if (BrowserTab.IsInternalUrl(address))
        {
            tab.IsSecure = false;
            tab.SecurityHost = "";
            return;
        }

        tab.IsSecure = uri.Scheme == Uri.UriSchemeHttps;
        tab.SecurityHost = uri.Host;
    }

    private static string BuildInternalErrorPageUrl(string pageName, string failedAddress) =>
        "https://" + AppHost.ContentHostName + "/" + pageName + "#" + Uri.EscapeDataString(failedAddress ?? "");

    private static string ResolveErrorPageName(CoreWebView2WebErrorStatus webErrorStatus, int httpStatusCode, bool online)
    {
        if (!online) return "offline.html";

        // 服务器/网关返回的 HTTP 错误统一用带真实状态码的中文页面（参考项目里是写死 405 的英文静态页）。
        if (httpStatusCode >= 400 && httpStatusCode < 600) return "http-error.html?status=" + httpStatusCode;

        switch (webErrorStatus)
        {
            case CoreWebView2WebErrorStatus.CertificateCommonNameIsIncorrect:
            case CoreWebView2WebErrorStatus.CertificateExpired:
            case CoreWebView2WebErrorStatus.ClientCertificateContainsErrors:
            case CoreWebView2WebErrorStatus.CertificateRevoked:
            case CoreWebView2WebErrorStatus.CertificateIsInvalid:
                return "errorpages/invalidcert.htm";
            case CoreWebView2WebErrorStatus.ValidProxyAuthenticationRequired:
                return "errorpages/proxyerror.htm";
            case CoreWebView2WebErrorStatus.Timeout:
                return "errorpages/servbusy.htm";
            case CoreWebView2WebErrorStatus.OperationCanceled:
                return "errorpages/navcancl.htm";
            case CoreWebView2WebErrorStatus.ErrorHttpInvalidServerResponse:
                return "errorpages/tlserror.htm";
            case CoreWebView2WebErrorStatus.HostNameNotResolved:
            case CoreWebView2WebErrorStatus.CannotConnect:
            case CoreWebView2WebErrorStatus.ServerUnreachable:
            case CoreWebView2WebErrorStatus.ConnectionAborted:
            case CoreWebView2WebErrorStatus.ConnectionReset:
            case CoreWebView2WebErrorStatus.Disconnected:
                return "errorpages/dnserror.html";
            default:
                return "error.html";
        }
    }

    private async Task ShowNavigationErrorPageAsync(
        BrowserTab tab,
        string failedAddress,
        CoreWebView2WebErrorStatus webErrorStatus,
        int httpStatusCode)
    {
        if (tab.Core == null || string.IsNullOrWhiteSpace(failedAddress) || BrowserTab.IsErrorPageUrl(failedAddress))
        {
            return;
        }

        var online = System.Net.NetworkInformation.NetworkInterface.GetIsNetworkAvailable();
        try
        {
            var result = await tab.Core.ExecuteScriptAsync("navigator.onLine");
            online = !string.Equals((result ?? "").Trim().Trim('"'), "false", StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            // 保持网络接口探测的结果
        }

        tab.Title = httpStatusCode >= 400 && httpStatusCode < 600
            ? "无法访问此页 (HTTP " + httpStatusCode + ")"
            : "无法访问此页";
        tab.Favicon = "";
        tab.IsLoading = false;
        tab.FailedNavigationUrl = failedAddress;
        tab.RememberFailedUrl(failedAddress);
        tab.ErrorPageWasOffline = !online;
        tab.ErrorPageFallbackAttempted = false;
        tab.DisplayUrl = FormatAddressForDisplay(failedAddress);
        UpdateSecurityState(tab, failedAddress);
        Log(new
        {
            type = "navigation-error-page",
            tabId = tab.Id,
            url = failedAddress,
            status = webErrorStatus.ToString(),
            httpStatusCode,
            online,
            hostTs = Now()
        });
        if (tab.Id == _activeTabId) _perf?.ShowError("加载失败 · 请检查网络或地址");
        tab.Core.Navigate(BuildInternalErrorPageUrl(
            ResolveErrorPageName(webErrorStatus, httpStatusCode, online), failedAddress));
        SendTabState(tab);
    }

    private void FallbackToStableErrorPage(BrowserTab tab)
    {
        if (tab.Core == null || tab.ErrorPageFallbackAttempted || string.IsNullOrWhiteSpace(tab.FailedNavigationUrl))
        {
            SendTabState(tab);
            return;
        }

        tab.ErrorPageFallbackAttempted = true;
        tab.Title = tab.ErrorPageWasOffline ? "你尚未连接" : "无法访问此页";
        tab.Favicon = "";
        tab.DisplayUrl = FormatAddressForDisplay(tab.FailedNavigationUrl);
        tab.IsLoading = true;
        tab.Core.Navigate(BuildInternalErrorPageUrl(
            tab.ErrorPageWasOffline ? "offline.html" : "error.html", tab.FailedNavigationUrl));
        SendTabState(tab);
    }

    private static async Task<bool> IsErrorPageDocumentHealthyAsync(BrowserTab tab)
    {
        if (tab.Core == null) return false;
        try
        {
            var result = await tab.Core.ExecuteScriptAsync(
                "(function(){var b=document.body;return !!b && b.innerText.trim().length > 0;})()");
            return string.Equals((result ?? "").Trim(), "true", StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    // ------------------------------------------------------------------ 关闭

    private void Window_Closing(object? sender, CancelEventArgs e)
    {
        if (!_closeConfirmed && _shellReady)
        {
            // 交给外壳显示“要关闭所有标签页吗?”；只有一个标签页时外壳会直接回发 close-confirmed。
            e.Cancel = true;
            PostShell(new { type = "request-close" });
            return;
        }

        OpenWindows.Remove(this);
        var lastWindow = OpenWindows.Count == 0;
        SaveSession(!lastWindow);
        _perf?.Stop();
        foreach (var tab in _tabs) tab.Close();
        _tabs.Clear();
        Log(new { type = lastWindow ? "session-end" : "window-closed", session = AppHost.SessionId, hostTs = Now() });
        if (lastWindow) AppHost.Logger.Dispose();
    }

    // ------------------------------------------------------------------ 消息类型

    private sealed class UiMessage
    {
        public string? scope { get; set; }
        public string? action { get; set; }
        public string? tabId { get; set; }
        public string? theme { get; set; }
        public string? overlay { get; set; }
        public string? url { get; set; }
        public string? title { get; set; }
        public string? id { get; set; }
        public string? ids { get; set; }
        public string? domain { get; set; }
        public string? favicon { get; set; }
        public string? color { get; set; }
        public string? destination { get; set; }
        public string? folderId { get; set; }
        public string? key { get; set; }
        public string? value { get; set; }
        public int zoom { get; set; }
        public int width { get; set; }
        public int height { get; set; }
        public int left { get; set; }
        public int top { get; set; }
        public bool activate { get; set; }
        public bool enabled { get; set; }
        public bool matchCase { get; set; }
        public bool wholeWord { get; set; }
        public double chromeHeight { get; set; }
        public double pinnedWidth { get; set; }
        public List<ShellRect>? extraRects { get; set; }
    }

    internal sealed class ShellRect
    {
        public double Left { get; set; }
        public double Top { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
    }

    private static UiMessage? DeserializeMessage(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<UiMessage>(json, ShellJson);
        }
        catch (Exception ex)
        {
            // 字段类型不符时整条消息会被丢弃；记下原因，避免界面开关“看起来生效、宿主没收到”却无从排查。
            AppHost.Logger.Write(new { type = "shell-message-error", error = ex.Message, hostTs = Now() });
            return null;
        }
    }

    internal sealed class PendingDownloadPrompt
    {
        public string Id { get; set; } = "";
        public string FileName { get; set; } = "";
        public CoreWebView2DownloadStartingEventArgs EventArgs { get; set; } = null!;
        public CoreWebView2DownloadOperation Operation { get; set; } = null!;
        public CoreWebView2Deferral Deferral { get; set; } = null!;
    }
}
