using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Windows;

namespace StarshipMicro;

/// <summary>
/// 主窗口的第四部分：阅读视图、插入光标浏览、主题、固定到“开始”屏幕、用 IE 打开。
/// </summary>
public partial class MainWindow
{
    private string _currentTheme = "light";

    // ------------------------------------------------------------------ 阅读视图

    private async Task<string> ExecuteReadingCommandAsync(
        BrowserTab tab,
        string action,
        BrowserProfileSettings? settings)
    {
        if (tab.Core == null || string.IsNullOrWhiteSpace(AppHost.ReadingViewJs)) return "false";
        var command = new Dictionary<string, object> { ["action"] = action };
        if (settings != null)
        {
            command["style"] = settings.ReadingStyle;
            command["size"] = settings.ReadingSize;
        }
        var script = AppHost.ReadingViewJs.Replace("__EDGE_READER_COMMAND__", JsonSerializer.Serialize(command));
        return await tab.Core.ExecuteScriptAsync(script);
    }

    private async Task<bool> DetectReadingAvailabilityAsync(BrowserTab tab, string source)
    {
        if (tab.Core == null || BrowserTab.IsInternalUrl(source) || BrowserTab.IsMediaNavigationUrl(source)) return false;
        if (!Uri.TryCreate(source, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return false;
        }
        try
        {
            var result = await ExecuteReadingCommandAsync(tab, "detect", null);
            return string.Equals(result, "true", StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    private async Task RefreshReadingAvailabilityAfterDelayAsync(BrowserTab tab, string source)
    {
        await Task.Delay(1400);
        if (tab.Core == null || tab.ReadingActive || tab.ReadingAvailable || !_tabs.Contains(tab)) return;
        var currentSource = tab.Source;
        if (!string.Equals(currentSource, source, StringComparison.OrdinalIgnoreCase)) return;
        tab.ReadingAvailable = await DetectReadingAvailabilityAsync(tab, currentSource);
        if (tab.ReadingAvailable) SendTabState(tab);
    }

    private async Task ToggleReadingViewAsync(string? tabId)
    {
        var tab = FindTab(tabId);
        if (tab?.Core == null) return;
        try
        {
            if (tab.ReadingActive)
            {
                await ExecuteReadingCommandAsync(tab, "exit", null);
                tab.ReadingActive = false;
            }
            else if (tab.ReadingAvailable)
            {
                var result = await ExecuteReadingCommandAsync(tab, "enter", AppHost.Profile.GetSettings());
                tab.ReadingActive = string.Equals(result, "true", StringComparison.OrdinalIgnoreCase);
                tab.ReadingAvailable = tab.ReadingActive || tab.ReadingAvailable;
            }
        }
        catch
        {
            tab.ReadingActive = false;
        }
        SendTabState(tab);
    }

    private async Task ApplyReadingSettingsToTabsAsync(BrowserProfileSettings settings)
    {
        foreach (var tab in _tabs.Where(tab => tab.ReadingActive))
        {
            try { await ExecuteReadingCommandAsync(tab, "update", settings); }
            catch
            {
                // ignore
            }
        }
    }

    // ------------------------------------------------------------------ 插入光标浏览

    private void ToggleTemporaryCaretBrowsing()
    {
        var tab = ActiveTab;
        if (tab == null) return;
        if (!AppHost.Profile.GetSettings().AlwaysUseCaretBrowsing)
        {
            tab.CaretBrowsingTemporary = !tab.CaretBrowsingTemporary;
        }
        ApplyCaretBrowsingToTab(tab);
    }

    private static void ApplyCaretBrowsingToTab(BrowserTab tab)
    {
        if (tab.Core == null) return;
        var enabled = AppHost.Profile.GetSettings().AlwaysUseCaretBrowsing || tab.CaretBrowsingTemporary;
        const string script = @"(function(enabled){
window.__ringoCaretBrowsingEnabled=enabled;
if(!window.__ringoCaretBrowsingInstalled){
 window.__ringoCaretBrowsingInstalled=true;
 document.addEventListener('keydown',function(e){
  if(!window.__ringoCaretBrowsingEnabled||e.altKey||e.ctrlKey||e.metaKey)return;
  var active=document.activeElement;
  if(active&&(active.tagName==='INPUT'||active.tagName==='TEXTAREA'||active.isContentEditable))return;
  var map={ArrowLeft:['backward','character'],ArrowRight:['forward','character'],ArrowUp:['backward','line'],ArrowDown:['forward','line'],Home:['backward','lineboundary'],End:['forward','lineboundary']};
  var command=map[e.key]; if(!command)return;
  var selection=getSelection();
  if(!selection.rangeCount){
   var walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:function(node){return node.nodeValue.trim()&&node.parentElement&&node.parentElement.offsetParent!==null?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
   var node=walker.nextNode(); if(!node)return;
   var range=document.createRange(); range.setStart(node,0); range.collapse(true); selection.addRange(range);
  }
  if(typeof selection.modify!=='function')return;
  selection.modify(e.shiftKey?'extend':'move',command[0],command[1]); e.preventDefault();
 },true);
}
if(!enabled){var selection=getSelection();if(selection)selection.removeAllRanges();}
})";
        try { _ = tab.Core.ExecuteScriptAsync(script + (enabled ? "(true);" : "(false);")); }
        catch
        {
            // ignore
        }
    }

    // ------------------------------------------------------------------ 主题

    private void ApplyThemeToTabs(string? theme)
    {
        if (theme != "dark" && theme != "light") return;
        _currentTheme = theme;
        foreach (var tab in _tabs) ApplyThemeToTab(tab);
    }

    private void ApplyThemeToTab(BrowserTab tab)
    {
        var dark = _currentTheme == "dark";
        try
        {
            tab.View.DefaultBackgroundColor = dark
                ? System.Drawing.Color.FromArgb(17, 17, 17)
                : System.Drawing.Color.White;
        }
        catch
        {
            // ignore
        }
        if (tab.Core == null || !BrowserTab.IsInternalUrl(tab.Source)) return;
        try
        {
            tab.Core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "theme", theme = _currentTheme }));
        }
        catch
        {
            // ignore
        }
    }

    // ------------------------------------------------------------------ 固定到“开始”屏幕 / 用 IE 打开

    private void PinTabToStart(string? tabId, string? requestedTitle, string? requestedUrl)
    {
        var tab = FindTab(tabId) ?? ActiveTab;
        var targetUrl = requestedUrl;
        var title = requestedTitle;
        if (tab != null)
        {
            var source = tab.Source;
            if (!string.IsNullOrWhiteSpace(source) && !BrowserTab.IsInternalUrl(source)) targetUrl = source;
            if (!string.IsNullOrWhiteSpace(tab.Title)) title = tab.Title;
        }

        if (!Uri.TryCreate(targetUrl, UriKind.Absolute, out var target) ||
            (target.Scheme != Uri.UriSchemeHttp && target.Scheme != Uri.UriSchemeHttps))
        {
            ShowToast("当前页面不能固定到“开始”屏幕。");
            return;
        }

        try
        {
            var programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            var shortcutDirectory = Path.Combine(programs, "星舰微端 固定网站");
            Directory.CreateDirectory(shortcutDirectory);
            var safeTitle = MakeShortcutFileName(string.IsNullOrWhiteSpace(title) ? target.Host : title);
            var legacyShortcutPath = Path.Combine(shortcutDirectory, safeTitle + "-" + StableUrlSuffix(target.AbsoluteUri) + ".lnk");
            var shortcutPath = Path.Combine(shortcutDirectory, safeTitle + ".lnk");
            if (File.Exists(legacyShortcutPath))
            {
                try { InvokeShortcutVerb(legacyShortcutPath, "unpinfromstart"); } catch { }
                try { File.Delete(legacyShortcutPath); } catch { }
            }
            CreatePinnedSiteShortcut(shortcutPath, target.AbsoluteUri);
            InvokeShortcutVerb(shortcutPath, "pintostartscreen");
        }
        catch (Exception exception)
        {
            ShowToast("无法固定到“开始”屏幕：" + exception.Message);
        }
    }

    private static string MakeShortcutFileName(string? value)
    {
        var result = value ?? "网页";
        foreach (var invalid in Path.GetInvalidFileNameChars()) result = result.Replace(invalid, '_');
        result = result.Trim().TrimEnd('.');
        if (result.Length > 72) result = result[..72].Trim();
        return string.IsNullOrWhiteSpace(result) ? "网页" : result;
    }

    private static string StableUrlSuffix(string value)
    {
        uint hash = 2166136261;
        foreach (var character in value)
        {
            hash ^= character;
            hash *= 16777619;
        }
        return hash.ToString("x8");
    }

    private static void CreatePinnedSiteShortcut(string shortcutPath, string targetUrl)
    {
        var shellType = Type.GetTypeFromProgID("WScript.Shell");
        if (shellType == null) throw new InvalidOperationException("Windows 快捷方式服务不可用。");
        var executablePath = Environment.ProcessPath ?? "";
        object? shell = null;
        object? shortcut = null;
        try
        {
            shell = Activator.CreateInstance(shellType);
            shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell,
                new object[] { shortcutPath });
            var shortcutType = shortcut!.GetType();
            shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut,
                new object[] { executablePath });
            shortcutType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut,
                new object[] { "\"" + targetUrl + "\"" });
            shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut,
                new object[] { AppContext.BaseDirectory });
            shortcutType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut,
                new object[] { executablePath + ",0" });
            shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }
        finally
        {
            if (shortcut != null && Marshal.IsComObject(shortcut)) Marshal.FinalReleaseComObject(shortcut);
            if (shell != null && Marshal.IsComObject(shell)) Marshal.FinalReleaseComObject(shell);
        }
    }

    private static void InvokeShortcutVerb(string shortcutPath, string verb)
    {
        var shellType = Type.GetTypeFromProgID("Shell.Application");
        if (shellType == null) throw new InvalidOperationException("Windows 开始屏幕服务不可用。");
        object? shell = null;
        object? folder = null;
        object? item = null;
        try
        {
            shell = Activator.CreateInstance(shellType);
            folder = shellType.InvokeMember("NameSpace", BindingFlags.InvokeMethod, null, shell,
                new object[] { Path.GetDirectoryName(shortcutPath) });
            if (folder == null) throw new InvalidOperationException("无法打开开始菜单目录。");
            item = folder.GetType().InvokeMember("ParseName", BindingFlags.InvokeMethod, null, folder,
                new object[] { Path.GetFileName(shortcutPath) });
            if (item == null) throw new InvalidOperationException("无法创建固定项目。");
            item.GetType().InvokeMember("InvokeVerb", BindingFlags.InvokeMethod, null, item, new object[] { verb });
        }
        finally
        {
            if (item != null && Marshal.IsComObject(item)) Marshal.FinalReleaseComObject(item);
            if (folder != null && Marshal.IsComObject(folder)) Marshal.FinalReleaseComObject(folder);
            if (shell != null && Marshal.IsComObject(shell)) Marshal.FinalReleaseComObject(shell);
        }
    }

    private void OpenTabInInternetExplorer(string? tabId, string? requestedUrl)
    {
        var tab = FindTab(tabId) ?? ActiveTab;
        var targetUrl = requestedUrl;
        if (tab != null)
        {
            targetUrl = !string.IsNullOrWhiteSpace(tab.PendingNavigationUrl)
                ? tab.PendingNavigationUrl
                : !string.IsNullOrWhiteSpace(tab.FailedNavigationUrl)
                    ? tab.FailedNavigationUrl
                    : tab.Source;
        }

        if (!Uri.TryCreate(targetUrl, UriKind.Absolute, out var target) ||
            (target.Scheme != Uri.UriSchemeHttp && target.Scheme != Uri.UriSchemeHttps))
        {
            ShowToast("当前页面不能使用 Internet Explorer 打开。");
            return;
        }

        string? iePath = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Internet Explorer", "iexplore.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Internet Explorer", "iexplore.exe"),
        }.FirstOrDefault(File.Exists);

        if (string.IsNullOrWhiteSpace(iePath))
        {
            ShowToast("此 Windows 系统未安装或已禁用 Internet Explorer。");
            return;
        }

        try
        {
            Process.Start(new ProcessStartInfo(iePath, "\"" + target.AbsoluteUri + "\"") { UseShellExecute = true });
        }
        catch (Exception exception)
        {
            ShowToast("无法启动 Internet Explorer：" + exception.Message);
        }
    }
}
