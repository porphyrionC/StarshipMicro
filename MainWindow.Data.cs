using System.Diagnostics;
using System.IO;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// 主窗口的第三部分：收藏夹、阅读列表、历史记录、下载管理、清除浏览数据、页内查找。
/// 数据都落在本地 Profile 目录（ProfileStore）。
/// </summary>
public partial class MainWindow
{
    // ------------------------------------------------------------------ 收藏夹

    private void SendFavoritesState()
    {
        PostShell(new
        {
            type = "favorites-state",
            items = AppHost.Profile.GetFavorites(),
            folders = AppHost.Profile.GetFavoriteFolders(),
        });
    }

    private static string NormalizeFavoriteFolderId(string? folderId)
    {
        foreach (var folder in AppHost.Profile.GetFavoriteFolders())
        {
            if (string.Equals(folder.Id, folderId, StringComparison.Ordinal)) return folder.Id;
        }
        return "root";
    }

    private static string NormalizeFavoriteParentId(string? parentId)
    {
        if (parentId == "root") return parentId;
        foreach (var folder in AppHost.Profile.GetFavoriteFolders())
        {
            if (string.Equals(folder.Id, parentId, StringComparison.Ordinal)) return folder.Id;
        }
        return "root";
    }

    private void HandleFavoritesScope(UiMessage message)
    {
        switch (message.action)
        {
            case "open-new-tab":
                if (!string.IsNullOrWhiteSpace(message.url)) _ = OpenUriInNewTabAsync(message.url);
                return;
            case "add":
            {
                var url = (message.url ?? "").Trim();
                if (FindTab(message.tabId) is { Core: { } sourceCore })
                {
                    var source = sourceCore.Source ?? "";
                    if (Uri.TryCreate(source, UriKind.Absolute, out var sourceUri) &&
                        (sourceUri.Scheme == Uri.UriSchemeHttp || sourceUri.Scheme == Uri.UriSchemeHttps) &&
                        !BrowserTab.IsInternalUrl(source))
                    {
                        url = source;
                    }
                }
                if (url.Length == 0) return;

                var items = AppHost.Profile.GetFavorites();
                FavoriteRecord? item = null;
                for (var index = 0; index < items.Count; index++)
                {
                    if (string.Equals(items[index].Url, url, StringComparison.OrdinalIgnoreCase))
                    {
                        item = items[index];
                        items.RemoveAt(index);
                        break;
                    }
                }

                var now = DateTime.UtcNow.ToString("o");
                item ??= new FavoriteRecord { Id = Guid.NewGuid().ToString("N"), CreatedAt = now };
                item.Title = string.IsNullOrWhiteSpace(message.title) ? url : message.title.Trim();
                item.Url = url;
                item.Favicon = message.favicon ?? item.Favicon;
                item.FolderId = NormalizeFavoriteFolderId(message.folderId);
                item.UpdatedAt = now;
                items.Insert(0, item);
                if (AppHost.Profile.SaveFavorites(items)) SendFavoritesState();
                return;
            }
            case "move":
            {
                var items = AppHost.Profile.GetFavorites();
                var changed = false;
                foreach (var favorite in items.Where(favorite => string.Equals(favorite.Id, message.id, StringComparison.Ordinal)))
                {
                    favorite.FolderId = NormalizeFavoriteFolderId(message.folderId);
                    favorite.UpdatedAt = DateTime.UtcNow.ToString("o");
                    changed = true;
                }
                if (changed && AppHost.Profile.SaveFavorites(items)) SendFavoritesState();
                return;
            }
            case "create-folder":
            {
                var name = (message.title ?? "").Trim();
                if (name.Length == 0) return;
                var folders = AppHost.Profile.GetFavoriteFolders();
                var now = DateTime.UtcNow.ToString("o");
                folders.Add(new FavoriteFolderRecord
                {
                    Id = Guid.NewGuid().ToString("N"),
                    Name = name,
                    ParentId = NormalizeFavoriteParentId(message.folderId),
                    CreatedAt = now,
                    UpdatedAt = now,
                });
                if (AppHost.Profile.SaveFavoritesAndFolders(AppHost.Profile.GetFavorites(), folders)) SendFavoritesState();
                return;
            }
            case "rename":
            {
                var name = (message.title ?? "").Trim();
                if (name.Length == 0) return;
                var items = AppHost.Profile.GetFavorites();
                var folders = AppHost.Profile.GetFavoriteFolders();
                var changed = false;
                foreach (var favorite in items.Where(favorite => string.Equals(favorite.Id, message.id, StringComparison.Ordinal)))
                {
                    favorite.Title = name;
                    favorite.UpdatedAt = DateTime.UtcNow.ToString("o");
                    changed = true;
                }
                foreach (var folder in folders.Where(folder => string.Equals(folder.Id, message.id, StringComparison.Ordinal)))
                {
                    folder.Name = name;
                    folder.UpdatedAt = DateTime.UtcNow.ToString("o");
                    changed = true;
                }
                if (changed && AppHost.Profile.SaveFavoritesAndFolders(items, folders)) SendFavoritesState();
                return;
            }
            case "remove":
            {
                var items = AppHost.Profile.GetFavorites();
                var folders = AppHost.Profile.GetFavoriteFolders();
                var removedItems = items.RemoveAll(favorite =>
                    string.Equals(favorite.Id, message.id, StringComparison.Ordinal));
                var removedFolderIds = new List<string> { message.id ?? "" };
                bool foundChild;
                do
                {
                    foundChild = false;
                    foreach (var folder in folders)
                    {
                        if (!removedFolderIds.Contains(folder.Id) && removedFolderIds.Contains(folder.ParentId))
                        {
                            removedFolderIds.Add(folder.Id);
                            foundChild = true;
                        }
                    }
                } while (foundChild);
                var removedFolders = folders.RemoveAll(folder => removedFolderIds.Contains(folder.Id));
                if (removedFolders > 0)
                {
                    removedItems += items.RemoveAll(favorite => removedFolderIds.Contains(favorite.FolderId));
                }
                if ((removedItems > 0 || removedFolders > 0) &&
                    AppHost.Profile.SaveFavoritesAndFolders(items, folders))
                {
                    SendFavoritesState();
                }
                return;
            }
        }
    }

    // ------------------------------------------------------------------ 阅读列表

    private void SendReadingListState()
    {
        PostShell(new { type = "reading-list-state", items = AppHost.Profile.GetReadingList() });
    }

    private void HandleReadingListScope(UiMessage message)
    {
        if (message.action == "open-new-tab")
        {
            if (!string.IsNullOrWhiteSpace(message.url)) _ = OpenUriInNewTabAsync(message.url);
            return;
        }

        var items = AppHost.Profile.GetReadingList();
        switch (message.action)
        {
            case "add":
            {
                var url = (message.url ?? "").Trim();
                if (FindTab(message.tabId) is { Core: { } sourceCore })
                {
                    var source = sourceCore.Source ?? "";
                    if (Uri.TryCreate(source, UriKind.Absolute, out var sourceUri) &&
                        (sourceUri.Scheme == Uri.UriSchemeHttp || sourceUri.Scheme == Uri.UriSchemeHttps) &&
                        !BrowserTab.IsInternalUrl(source))
                    {
                        url = source;
                    }
                }
                if (url.Length == 0) return;

                ReadingListRecord? item = null;
                for (var index = 0; index < items.Count; index++)
                {
                    if (string.Equals(items[index].Url, url, StringComparison.OrdinalIgnoreCase))
                    {
                        item = items[index];
                        items.RemoveAt(index);
                        break;
                    }
                }
                var now = DateTime.UtcNow.ToString("o");
                item ??= new ReadingListRecord { Id = Guid.NewGuid().ToString("N"), CreatedAt = now };
                item.Title = string.IsNullOrWhiteSpace(message.title) ? url : message.title.Trim();
                item.Url = url;
                item.Favicon = message.favicon ?? item.Favicon;
                item.UpdatedAt = now;
                items.Insert(0, item);
                break;
            }
            case "rename":
            {
                var title = (message.title ?? "").Trim();
                if (title.Length == 0) return;
                foreach (var item in items.Where(item => string.Equals(item.Id, message.id, StringComparison.Ordinal)))
                {
                    item.Title = title;
                    item.UpdatedAt = DateTime.UtcNow.ToString("o");
                }
                break;
            }
            case "remove":
                items.RemoveAll(item => string.Equals(item.Id, message.id, StringComparison.Ordinal));
                break;
            default:
                return;
        }

        if (AppHost.Profile.SaveReadingList(items)) SendReadingListState();
    }

    // ------------------------------------------------------------------ 历史记录

    private void SendHistoryState()
    {
        PostShell(new { type = "history-state", items = AppHost.Profile.GetHistory() });
    }

    private void RecordHistoryVisit(BrowserTab tab, string source)
    {
        if (!Uri.TryCreate(source, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) ||
            BrowserTab.IsInternalUrl(source))
        {
            return;
        }

        var items = AppHost.Profile.GetHistory();
        items.Insert(0, new HistoryRecord
        {
            Id = Guid.NewGuid().ToString("N"),
            Title = string.IsNullOrWhiteSpace(tab.Title) ? FormatAddressForDisplay(source) : tab.Title,
            Url = source,
            Favicon = tab.Favicon,
            VisitedAt = DateTime.UtcNow.ToString("o"),
            VisitCount = 1,
        });
        if (AppHost.Profile.SaveHistory(items)) SendHistoryState();
    }

    private void UpdateLatestHistoryFavicon(BrowserTab tab)
    {
        if (string.IsNullOrWhiteSpace(tab.Favicon)) return;
        var source = tab.Source;
        if (BrowserTab.IsInternalUrl(source)) return;
        var items = AppHost.Profile.GetHistory();
        foreach (var item in items)
        {
            if (!string.Equals(item.Url, source, StringComparison.OrdinalIgnoreCase)) continue;
            item.Favicon = tab.Favicon;
            if (AppHost.Profile.SaveHistory(items)) SendHistoryState();
            break;
        }
    }

    private void HandleHistoryScope(UiMessage message)
    {
        switch (message.action)
        {
            case "open-new-tab":
                if (!string.IsNullOrWhiteSpace(message.url)) _ = OpenUriInNewTabAsync(message.url);
                return;
            case "open-new-window":
                if (!string.IsNullOrWhiteSpace(message.url)) OpenBrowserWindow(message.url);
                return;
        }

        var items = AppHost.Profile.GetHistory();
        switch (message.action)
        {
            case "remove":
                items.RemoveAll(item => string.Equals(item.Id, message.id, StringComparison.Ordinal));
                break;
            case "remove-many":
            {
                var ids = new HashSet<string>(
                    (message.ids ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries),
                    StringComparer.Ordinal);
                items.RemoveAll(item => ids.Contains(item.Id));
                break;
            }
            case "remove-domain":
            {
                var domain = (message.domain ?? "").Trim();
                items.RemoveAll(item =>
                    Uri.TryCreate(item.Url, UriKind.Absolute, out var uri) &&
                    string.Equals(uri.Host, domain, StringComparison.OrdinalIgnoreCase));
                break;
            }
            case "clear-all":
                items.Clear();
                break;
            default:
                return;
        }

        if (AppHost.Profile.SaveHistory(items)) SendHistoryState();
    }

    // ------------------------------------------------------------------ 清除浏览数据

    private async Task HandleClearBrowsingDataAsync(UiMessage message)
    {
        var success = false;
        try
        {
            var requested = new HashSet<string>(
                (message.ids ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries),
                StringComparer.OrdinalIgnoreCase);
            var kinds = (CoreWebView2BrowsingDataKinds)0;

            if (requested.Contains("history")) kinds |= CoreWebView2BrowsingDataKinds.BrowsingHistory;
            if (requested.Contains("cookies"))
                kinds |= CoreWebView2BrowsingDataKinds.Cookies | CoreWebView2BrowsingDataKinds.AllDomStorage;
            if (requested.Contains("cache"))
                kinds |= CoreWebView2BrowsingDataKinds.DiskCache |
                         CoreWebView2BrowsingDataKinds.CacheStorage |
                         CoreWebView2BrowsingDataKinds.ServiceWorkers;
            if (requested.Contains("downloads")) kinds |= CoreWebView2BrowsingDataKinds.DownloadHistory;
            if (requested.Contains("autofill")) kinds |= CoreWebView2BrowsingDataKinds.GeneralAutofill;
            if (requested.Contains("passwords")) kinds |= CoreWebView2BrowsingDataKinds.PasswordAutosave;
            if (requested.Contains("site-data")) kinds |= CoreWebView2BrowsingDataKinds.AllSite;
            if (requested.Contains("settings")) kinds |= CoreWebView2BrowsingDataKinds.Settings;

            if ((int)kinds != 0 && ShellView.CoreWebView2 != null)
            {
                await ShellView.CoreWebView2.Profile.ClearBrowsingDataAsync(kinds);
            }

            if (requested.Contains("history"))
            {
                AppHost.Profile.SaveHistory(new List<HistoryRecord>());
                SendHistoryState();
            }
            if (requested.Contains("downloads"))
            {
                AppHost.Profile.SaveDownloads(new List<DownloadRecord>());
                SendDownloadsState();
            }
            success = true;
        }
        catch
        {
            success = false;
        }

        PostShell(new { type = "clear-data-result", success });
    }

    // ------------------------------------------------------------------ 下载

    private void SendDownloadsState()
    {
        var downloads = AppHost.Profile.GetDownloads().Select(item =>
        {
            var active = item.State is "downloading" or "paused" or "resuming";
            return new Dictionary<string, object>
            {
                ["Id"] = item.Id,
                ["FileName"] = item.FileName,
                ["SourceUrl"] = item.SourceUrl,
                ["TargetPath"] = item.TargetPath,
                ["State"] = item.State,
                ["ReceivedBytes"] = item.ReceivedBytes,
                ["TotalBytes"] = item.TotalBytes,
                ["CreatedAt"] = item.CreatedAt,
                ["CompletedAt"] = item.CompletedAt,
                ["FileExists"] = active || (!string.IsNullOrWhiteSpace(item.TargetPath) && File.Exists(item.TargetPath)),
                ["CurrentSession"] = _currentSessionDownloadIds.Contains(item.Id ?? string.Empty),
            };
        }).ToList();

        PostShell(new { type = "downloads-state", items = downloads });
    }

    private static long DownloadTotalBytes(CoreWebView2DownloadOperation? operation)
    {
        if (operation == null || !operation.TotalBytesToReceive.HasValue) return 0;
        var total = operation.TotalBytesToReceive.Value;
        return total > long.MaxValue ? long.MaxValue : (long)total;
    }

    private string GetDownloadTargetPath(CoreWebView2DownloadOperation operation, string suggestedName)
    {
        var downloadsDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
        try { Directory.CreateDirectory(downloadsDirectory); } catch { }

        var fileName = Path.GetFileName(suggestedName ?? "");
        if (string.IsNullOrWhiteSpace(fileName))
        {
            fileName = Uri.TryCreate(operation.Uri, UriKind.Absolute, out var uri)
                ? Path.GetFileName(uri.LocalPath)
                : "";
        }
        if (string.IsNullOrWhiteSpace(fileName)) fileName = "download";
        foreach (var invalid in Path.GetInvalidFileNameChars()) fileName = fileName.Replace(invalid, '_');

        var target = Path.Combine(downloadsDirectory, fileName);
        var baseName = Path.GetFileNameWithoutExtension(fileName);
        var extension = Path.GetExtension(fileName);
        var suffix = 1;
        var existing = AppHost.Profile.GetDownloads();
        while (File.Exists(target) || existing.Exists(item =>
                   string.Equals(item.TargetPath, target, StringComparison.OrdinalIgnoreCase)))
        {
            target = Path.Combine(downloadsDirectory, baseName + " (" + suffix + ")" + extension);
            suffix += 1;
        }
        return target;
    }

    internal void OnTabDownloadStarting(BrowserTab tab, CoreWebView2DownloadStartingEventArgs e)
    {
        if (e?.DownloadOperation == null) return;
        var operation = e.DownloadOperation;
        var fileName = Path.GetFileName(e.ResultFilePath ?? "");
        if (string.IsNullOrWhiteSpace(fileName))
        {
            fileName = Uri.TryCreate(operation.Uri, UriKind.Absolute, out var source)
                ? Path.GetFileName(source.LocalPath)
                : "";
        }
        if (string.IsNullOrWhiteSpace(fileName)) fileName = "download";
        foreach (var invalid in Path.GetInvalidFileNameChars()) fileName = fileName.Replace(invalid, '_');

        var pending = new PendingDownloadPrompt
        {
            Id = Guid.NewGuid().ToString("N"),
            FileName = fileName,
            EventArgs = e,
            Operation = operation,
            Deferral = e.GetDeferral(),
        };
        e.Handled = true;
        _pendingDownloads[pending.Id] = pending;
        _pendingDownloadOrder.Add(pending.Id);
        Log(new { type = "download-prompt", tabId = tab.Id, fileName, url = operation.Uri, hostTs = Now() });
        if (_pendingDownloadOrder.Count == 1) SendPendingDownloadPrompt(pending);
    }

    private void SendPendingDownloadPrompt(PendingDownloadPrompt pending)
    {
        PostShell(new
        {
            type = "download-prompt",
            id = pending.Id,
            fileName = pending.FileName,
            sourceUrl = pending.Operation?.Uri ?? "",
            totalBytes = DownloadTotalBytes(pending.Operation),
        });
    }

    private void FinishPendingDownloadPrompt(PendingDownloadPrompt pending)
    {
        _pendingDownloads.Remove(pending.Id);
        _pendingDownloadOrder.Remove(pending.Id);
        PostShell(new { type = "download-prompt-closed", id = pending.Id });
        if (_pendingDownloadOrder.Count > 0 &&
            _pendingDownloads.TryGetValue(_pendingDownloadOrder[0], out var next))
        {
            SendPendingDownloadPrompt(next);
        }
    }

    private void BeginTrackedDownload(PendingDownloadPrompt pending, string targetPath)
    {
        if (pending.Operation == null) return;
        var operation = pending.Operation;
        pending.EventArgs.ResultFilePath = targetPath;
        pending.EventArgs.Handled = true;
        var record = new DownloadRecord
        {
            Id = pending.Id,
            FileName = Path.GetFileName(targetPath),
            SourceUrl = operation.Uri ?? "",
            TargetPath = targetPath,
            State = "downloading",
            ReceivedBytes = operation.BytesReceived,
            TotalBytes = DownloadTotalBytes(operation),
            CreatedAt = DateTime.UtcNow.ToString("o"),
        };
        var records = AppHost.Profile.GetDownloads();
        records.Insert(0, record);
        _downloadOperations[pending.Id] = operation;
        _currentSessionDownloadIds.Add(pending.Id);
        AppHost.Profile.SaveDownloads(records);
        SendDownloadsState();

        operation.BytesReceivedChanged += (_, _) => UpdateDownloadRecord(pending.Id, operation, false);
        operation.StateChanged += (_, _) => UpdateDownloadRecord(pending.Id, operation, true);
    }

    private void ResolvePendingDownload(PendingDownloadPrompt pending, string? targetPath, bool cancel)
    {
        try
        {
            if (cancel)
            {
                pending.EventArgs.Cancel = true;
                pending.EventArgs.Handled = true;
            }
            else if (!string.IsNullOrWhiteSpace(targetPath))
            {
                BeginTrackedDownload(pending, targetPath);
            }
            else
            {
                pending.EventArgs.Cancel = true;
                pending.EventArgs.Handled = true;
            }
        }
        finally
        {
            try { pending.Deferral.Complete(); } catch { }
            FinishPendingDownloadPrompt(pending);
        }
    }

    private void UpdateDownloadRecord(string id, CoreWebView2DownloadOperation operation, bool stateChanged)
    {
        var records = AppHost.Profile.GetDownloads();
        var record = records.Find(item => string.Equals(item.Id, id, StringComparison.Ordinal));
        if (record == null) return;

        record.ReceivedBytes = operation.BytesReceived;
        record.TotalBytes = DownloadTotalBytes(operation);
        if (operation.State == CoreWebView2DownloadState.Completed)
        {
            record.State = "completed";
            record.CompletedAt = DateTime.UtcNow.ToString("o");
            _downloadOperations.Remove(id);
        }
        else if (operation.State == CoreWebView2DownloadState.Interrupted)
        {
            if (operation.InterruptReason == CoreWebView2DownloadInterruptReason.UserPaused)
            {
                record.State = "paused";
            }
            else if (operation.InterruptReason == CoreWebView2DownloadInterruptReason.UserCanceled)
            {
                record.State = "canceled";
                _downloadOperations.Remove(id);
            }
            else
            {
                record.State = "failed";
                _downloadOperations.Remove(id);
            }
        }
        else if (record.State == "resuming" || stateChanged)
        {
            record.State = "downloading";
        }

        AppHost.Profile.SaveDownloads(records);
        SendDownloadsState();
    }

    private void HandleDownloadMessage(UiMessage message)
    {
        if (_pendingDownloads.TryGetValue(message.id ?? "", out var pending))
        {
            switch (message.action)
            {
                case "save":
                    ResolvePendingDownload(pending, GetDownloadTargetPath(pending.Operation, pending.FileName), false);
                    break;
                case "save-as":
                {
                    var dialog = new SaveFileDialog
                    {
                        Title = "另存下载文件",
                        FileName = pending.FileName,
                        InitialDirectory = Path.Combine(
                            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"),
                        Filter = "所有文件 (*.*)|*.*",
                    };
                    if (dialog.ShowDialog(this) == true) ResolvePendingDownload(pending, dialog.FileName, false);
                    break;
                }
                case "cancel-prompt":
                    ResolvePendingDownload(pending, null, true);
                    break;
            }
            return;
        }

        if (message.action == "refresh")
        {
            SendDownloadsState();
            return;
        }

        var records = AppHost.Profile.GetDownloads();
        var record = records.Find(item => string.Equals(item.Id, message.id, StringComparison.Ordinal));
        _downloadOperations.TryGetValue(message.id ?? "", out var operation);

        switch (message.action)
        {
            case "pause" when operation != null:
                operation.Pause();
                if (record != null) record.State = "paused";
                break;
            case "resume" when operation != null && operation.CanResume:
                if (record != null) record.State = "resuming";
                operation.Resume();
                break;
            case "cancel" when operation != null:
                operation.Cancel();
                if (record != null) record.State = "canceled";
                _downloadOperations.Remove(message.id ?? "");
                break;
            case "remove":
                records.RemoveAll(item => string.Equals(item.Id, message.id, StringComparison.Ordinal));
                break;
            case "open-file":
                if (record != null && File.Exists(record.TargetPath))
                {
                    try { Process.Start(new ProcessStartInfo(record.TargetPath) { UseShellExecute = true }); } catch { }
                }
                return;
            case "open-folder":
            {
                var path = record?.TargetPath;
                try
                {
                    if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
                    {
                        Process.Start(new ProcessStartInfo("explorer.exe", "/select,\"" + path + "\"") { UseShellExecute = true });
                    }
                    else
                    {
                        Process.Start(new ProcessStartInfo(
                            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"))
                        {
                            UseShellExecute = true,
                        });
                    }
                }
                catch
                {
                    // ignore
                }
                return;
            }
            case "clear-list":
                records.RemoveAll(item => item.State is not ("downloading" or "paused" or "resuming"));
                break;
            default:
                return;
        }

        AppHost.Profile.SaveDownloads(records);
        SendDownloadsState();
    }

    // ------------------------------------------------------------------ 页内查找

    private async Task StartFindInTabAsync(BrowserTab tab, string query, bool matchCase, bool wholeWord)
    {
        if (tab.Core == null) return;

        query ??= "";
        tab.FindQuery = query;
        tab.FindMatchCase = matchCase;
        tab.FindWholeWord = wholeWord;
        try
        {
            var find = tab.Core.Find;
            if (string.IsNullOrEmpty(query))
            {
                find.Stop();
                SendFindState(tab);
                return;
            }

            var options = tab.Core.Environment.CreateFindOptions();
            options.FindTerm = query;
            options.IsCaseSensitive = matchCase;
            options.ShouldMatchWord = wholeWord;
            options.ShouldHighlightAllMatches = true;
            options.SuppressDefaultFindDialog = true;
            await find.StartAsync(options);

            if (string.Equals(tab.FindQuery, query, StringComparison.Ordinal) &&
                tab.FindMatchCase == matchCase && tab.FindWholeWord == wholeWord)
            {
                SendFindState(tab);
            }
        }
        catch
        {
            SendFindState(tab, 0, -1);
        }
    }

    private void SendFindState(BrowserTab tab)
    {
        if (tab.Core == null) return;
        try
        {
            SendFindState(tab, tab.Core.Find.MatchCount, tab.Core.Find.ActiveMatchIndex);
        }
        catch
        {
            SendFindState(tab, 0, -1);
        }
    }

    private void SendFindState(BrowserTab tab, int matchCount, int activeMatchIndex)
    {
        PostShell(new
        {
            type = "find-state",
            tabId = tab.Id,
            matchCount = Math.Max(0, matchCount),
            activeMatchIndex
        });
    }

    private async Task HandleFindMessageAsync(UiMessage message)
    {
        var tab = ActiveTab;
        if (tab?.Core == null) return;

        if (message.action == "close")
        {
            try { tab.Core.Find.Stop(); } catch { }
            return;
        }

        var query = message.value ?? "";
        var optionsChanged = !string.Equals(tab.FindQuery ?? "", query, StringComparison.Ordinal) ||
                             tab.FindMatchCase != message.matchCase || tab.FindWholeWord != message.wholeWord;
        _currentFindQuery = query;
        _currentFindMatchCase = message.matchCase;
        _currentFindWholeWord = message.wholeWord;

        if (message.action == "start" || optionsChanged)
        {
            await StartFindInTabAsync(tab, query, message.matchCase, message.wholeWord);
            if (message.action == "start") return;
        }

        try
        {
            if (message.action == "previous") tab.Core.Find.FindPrevious();
            else if (message.action == "next") tab.Core.Find.FindNext();
            SendFindState(tab);
        }
        catch
        {
            SendFindState(tab, 0, -1);
        }
    }
}
