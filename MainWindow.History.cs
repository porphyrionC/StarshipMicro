
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// 主窗口的第三部分：后退/前进的导航历史。
/// 输入网址时先经过 blank.html 中转页、加载失败时 Chromium 还会留下失败地址的历史条目，
/// 直接 GoBack 会停在灰色空白页或反复重试失败地址。这里通过 CDP 读取导航历史，跳过这两类条目；
/// CDP 不可用时退回普通的后退/前进（由 OnTabNavigationCompleted 在落到空白页时继续同方向再走一步）。
/// </summary>
public partial class MainWindow
{
    private sealed record NavigationHistory(int Current, List<string> Urls);

    private static bool _historyCdpFailureLogged;

    private async Task<NavigationHistory?> ReadHistoryAsync(BrowserTab tab)
    {
        try
        {
            var core = tab.Core;
            if (core == null) return null;
            using var doc = JsonDocument.Parse(await core.CallDevToolsProtocolMethodAsync("Page.getNavigationHistory", "{}"));
            var urls = new List<string>();
            foreach (var entry in doc.RootElement.GetProperty("entries").EnumerateArray())
            {
                urls.Add(entry.TryGetProperty("url", out var url) ? url.GetString() ?? "" : "");
            }
            return new NavigationHistory(doc.RootElement.GetProperty("currentIndex").GetInt32(), urls);
        }
        catch (Exception ex)
        {
            // 个别运行时可能不支持这两个 CDP 方法：记录一次，之后走普通后退/前进。
            if (!_historyCdpFailureLogged)
            {
                _historyCdpFailureLogged = true;
                Log(new { type = "history-cdp-unavailable", tabId = tab.Id, error = ex.Message, hostTs = Now() });
            }
            return null;
        }
    }

    private static bool IsSkippableHistoryEntry(BrowserTab tab, string? url) =>
        BrowserTab.IsBlankUrl(url) || tab.HasFailedUrl(url);

    /// <summary>沿 direction 方向找到第一个值得停留的历史条目下标；没有则返回 -1。</summary>
    private static int FindHistoryTarget(BrowserTab tab, NavigationHistory history, int direction)
    {
        var target = history.Current + direction;
        while (target >= 0 && target < history.Urls.Count && IsSkippableHistoryEntry(tab, history.Urls[target]))
        {
            target += direction;
        }
        return target >= 0 && target < history.Urls.Count ? target : -1;
    }

    private static bool CanNavigateBack(BrowserTab tab) =>
        tab.HistoryBackAvailable ?? tab.Core?.CanGoBack == true;

    private static bool CanNavigateForward(BrowserTab tab) =>
        tab.HistoryForwardAvailable ?? tab.Core?.CanGoForward == true;

    /// <summary>后退（direction &lt; 0）或前进（direction &gt; 0），跳过空白中转页和加载失败的地址。</summary>
    private static void NavigateHistory(BrowserTab? tab, int direction)
    {
        if (tab?.Core == null) return;
        if (direction < 0 ? !tab.Core.CanGoBack : !tab.Core.CanGoForward) return;
        _ = tab.Host.JumpHistoryAsync(tab, direction);
    }

    private async Task JumpHistoryAsync(BrowserTab tab, int direction)
    {
        var core = tab.Core;
        if (core == null) return;

        var history = await ReadHistoryAsync(tab);
        if (history != null)
        {
            var target = FindHistoryTarget(tab, history, direction);
            if (target < 0) return;
            var delta = target - history.Current;
            if (delta == direction)
            {
                if (direction < 0) core.GoBack();
                else core.GoForward();
                return;
            }

            // 要跨过多个条目：WebView2 不支持按条目跳转的 CDP 方法，用页面里的 history.go(delta) 一步跨过去，
            // 中间的空白页/失败地址不会被加载。
            var sourceBefore = core.Source;
            try
            {
                await core.ExecuteScriptAsync("history.go(" + delta + ");");
                await Task.Delay(500);
                if (_tabs.Contains(tab) && !tab.IsLoading && string.Equals(core.Source, sourceBefore, StringComparison.Ordinal) &&
                    string.Equals(core.Source, history.Urls[history.Current], StringComparison.Ordinal))
                {
                    // 页面没有响应 history.go（极少见），退回逐条后退/前进。
                    tab.HistorySkipDirection = direction;
                    if (direction < 0) core.GoBack();
                    else core.GoForward();
                }
                return;
            }
            catch (Exception ex)
            {
                Log(new { type = "history-go-error", tabId = tab.Id, delta, error = ex.Message, hostTs = Now() });
            }
        }

        // 回退路径：普通后退/前进。落在空白页或再次失败时，OnTabNavigationCompleted 会按方向标记继续走。
        tab.HistorySkipDirection = direction;
        if (direction < 0) core.GoBack();
        else core.GoForward();
    }


    /// <summary>
    /// 导航完成后按“跳过空白页/失败地址”的规则重新计算后退、前进是否可用，让工具栏按钮和实际行为一致
    /// （例如启动页加载失败时，后退按钮不该是可点的）。
    /// </summary>
    private async void RefreshHistoryStateAsync(BrowserTab tab)
    {
        var history = await ReadHistoryAsync(tab);
        if (!_tabs.Contains(tab)) return;
        if (history == null)
        {
            if (tab.HistoryBackAvailable == null && tab.HistoryForwardAvailable == null) return;
            tab.HistoryBackAvailable = null;
            tab.HistoryForwardAvailable = null;
        }
        else
        {
            tab.HistoryBackAvailable = FindHistoryTarget(tab, history, -1) >= 0;
            tab.HistoryForwardAvailable = FindHistoryTarget(tab, history, 1) >= 0;
        }
        SendTabState(tab);
    }
}
