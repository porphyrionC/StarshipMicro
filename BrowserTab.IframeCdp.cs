using System.IO;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// iframe 级 CDP 诊断（按标签页）：自动附加子帧目标，并可在画布交互时对子帧做 CPU 采样。
/// 当前 WebView2 的 Target.getTargets 只返回页面目标，所以这条路径多数情况下采不到，保留用于兼容。
/// </summary>
internal partial class BrowserTab
{
    private sealed record IframeTarget(string SessionId, string TargetId, string Type, string Url);

    private readonly Dictionary<string, IframeTarget> _iframeTargets = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _iframeSessionByTarget = new(StringComparer.Ordinal);
    private CoreWebView2DevToolsProtocolEventReceiver? _targetAttachedReceiver;
    private int _iframeTargetsSeen;
    private int _targetAttachedSeen;

    private async Task SetupIframeCdpAsync()
    {
        if (Core == null) return;
        try
        {
            _targetAttachedReceiver = Core.GetDevToolsProtocolEventReceiver("Target.attachedToTarget");
            _targetAttachedReceiver.DevToolsProtocolEventReceived += CoreWebView2_TargetAttached;

            try
            {
                await CdpAsync("Target.setDiscoverTargets", new { discover = true });
            }
            catch (Exception ex)
            {
                AppHost.Logger.Write(new
                {
                    type = "iframe-cdp-discover-error",
                    tabId = Id,
                    error = ex.Message,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }

            await CdpAsync("Target.setAutoAttach", new { autoAttach = true, waitForDebuggerOnStart = false, flatten = true });

            AppHost.Logger.Write(new
            {
                type = "iframe-cdp-ready",
                tabId = Id,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
        catch (Exception ex)
        {
            AppHost.Logger.Write(new
            {
                type = "iframe-cdp-init-error",
                tabId = Id,
                error = ex.Message,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    private void CoreWebView2_TargetAttached(object? sender, CoreWebView2DevToolsProtocolEventReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.ParameterObjectAsJson);
            var root = doc.RootElement;
            if (!root.TryGetProperty("sessionId", out var sessionElement) ||
                sessionElement.ValueKind != JsonValueKind.String)
            {
                return;
            }
            if (!root.TryGetProperty("targetInfo", out var targetInfo))
            {
                return;
            }

            var sessionId = sessionElement.GetString() ?? "";
            var type = targetInfo.TryGetProperty("type", out var typeElement) && typeElement.ValueKind == JsonValueKind.String
                ? typeElement.GetString() ?? ""
                : "";
            var url = targetInfo.TryGetProperty("url", out var urlElement) && urlElement.ValueKind == JsonValueKind.String
                ? urlElement.GetString() ?? ""
                : "";
            var targetId = targetInfo.TryGetProperty("targetId", out var idElement) && idElement.ValueKind == JsonValueKind.String
                ? idElement.GetString() ?? ""
                : "";
            if (string.IsNullOrWhiteSpace(sessionId) || string.IsNullOrWhiteSpace(targetId))
            {
                return;
            }
            _targetAttachedSeen += 1;
            if (_targetAttachedSeen <= 20)
            {
                AppHost.Logger.Write(new
                {
                    type = "target-attached-any",
                    tabId = Id,
                    targetType = type,
                    url,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }

            if (!string.Equals(type, "iframe", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            RememberIframeTarget(sessionId, targetId, type, url, "auto-attach");
        }
        catch
        {
            // 忽略无法解析的 target 事件
        }
    }

    private void RememberIframeTarget(string sessionId, string targetId, string type, string url, string source)
    {
        _iframeTargetsSeen += 1;
        _iframeTargets[sessionId] = new IframeTarget(sessionId, targetId, type, url);
        _iframeSessionByTarget[targetId] = sessionId;

        if (_iframeTargetsSeen <= 20)
        {
            AppHost.Logger.Write(new
            {
                type = "iframe-target",
                tabId = Id,
                sessionId = sessionId.Length > 8 ? sessionId[..8] : sessionId,
                targetId = targetId.Length > 8 ? targetId[..8] : targetId,
                url,
                source,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    private async Task RefreshIframeTargetsAsync(int delayMs)
    {
        if (Core == null) return;
        try { await Task.Delay(delayMs); } catch { }

        try
        {
            var json = await CdpAsync("Target.getTargets");
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("targetInfos", out var infos) ||
                infos.ValueKind != JsonValueKind.Array)
            {
                return;
            }

            foreach (var info in infos.EnumerateArray())
            {
                var type = info.TryGetProperty("type", out var typeElement) && typeElement.ValueKind == JsonValueKind.String
                    ? typeElement.GetString() ?? ""
                    : "";
                if (!string.Equals(type, "iframe", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var targetId = info.TryGetProperty("targetId", out var idElement) && idElement.ValueKind == JsonValueKind.String
                    ? idElement.GetString() ?? ""
                    : "";
                if (string.IsNullOrWhiteSpace(targetId) || _iframeSessionByTarget.ContainsKey(targetId))
                {
                    continue;
                }

                var url = info.TryGetProperty("url", out var urlElement) && urlElement.ValueKind == JsonValueKind.String
                    ? urlElement.GetString() ?? ""
                    : "";
                var attach = await CdpAsync("Target.attachToTarget", new { targetId, flatten = true });
                using var attachDoc = JsonDocument.Parse(attach);
                if (!attachDoc.RootElement.TryGetProperty("sessionId", out var sessionElement) ||
                    sessionElement.ValueKind != JsonValueKind.String)
                {
                    continue;
                }
                var sessionId = sessionElement.GetString() ?? "";
                if (string.IsNullOrWhiteSpace(sessionId)) continue;
                RememberIframeTarget(sessionId, targetId, type, url, "attach");
            }
        }
        catch (Exception ex)
        {
            AppHost.Logger.Write(new
            {
                type = "iframe-target-refresh-error",
                tabId = Id,
                error = ex.Message,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    private async Task<string> CdpSessionAsync(string sessionId, string method, object? args = null)
    {
        if (Core == null) throw new InvalidOperationException("WebView2 尚未初始化");
        var json = args == null ? "{}" : JsonSerializer.Serialize(args);
        return await Core.CallDevToolsProtocolMethodForSessionAsync(method, json, sessionId);
    }

    /// <summary>对已附加的 iframe 目标做一段 CPU 采样并写入日志目录。</summary>
    public async Task CaptureIframeProfilesAsync(int durationMs, string reason)
    {
        if (Core == null) return;
        await RefreshIframeTargetsAsync(0);
        var sessions = new List<IframeTarget>();
        foreach (var target in _iframeTargets.Values)
        {
            if (string.Equals(target.Type, "iframe", StringComparison.OrdinalIgnoreCase))
            {
                sessions.Add(target);
            }
            if (sessions.Count >= 4) break;
        }

        if (sessions.Count == 0)
        {
            AppHost.Logger.Write(new
            {
                type = "iframe-cpu-profile-skip",
                tabId = Id,
                reason,
                note = "no iframe target attached",
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
            return;
        }

        var started = new List<IframeTarget>();

        foreach (var target in sessions)
        {
            try
            {
                await CdpSessionAsync(target.SessionId, "Profiler.enable");
                await CdpSessionAsync(target.SessionId, "Profiler.setSamplingInterval", new { interval = 1000 });
                await CdpSessionAsync(target.SessionId, "Profiler.start");
                started.Add(target);
                AppHost.Logger.Write(new
                {
                    type = "iframe-cpu-profile-start",
                    tabId = Id,
                    reason,
                    targetId = target.TargetId.Length > 8 ? target.TargetId[..8] : target.TargetId,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
            catch (Exception ex)
            {
                AppHost.Logger.Write(new
                {
                    type = "iframe-cpu-profile-start-error",
                    tabId = Id,
                    targetId = target.TargetId.Length > 8 ? target.TargetId[..8] : target.TargetId,
                    error = ex.Message,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
        }

        if (started.Count == 0) return;

        await Task.Delay(durationMs);

        for (var i = 0; i < started.Count; i += 1)
        {
            var target = started[i];
            try
            {
                var result = await CdpSessionAsync(target.SessionId, "Profiler.stop");
                var path = Path.Combine(
                    AppHost.LogDir,
                    $"cpu-iframe-{DateTime.Now:yyyyMMdd-HHmmss-fff}-{i}.cpuprofile");
                await File.WriteAllTextAsync(path, result, new System.Text.UTF8Encoding(false));
                AppHost.Logger.Write(new
                {
                    type = "iframe-cpu-profile",
                    tabId = Id,
                    reason,
                    targetId = target.TargetId.Length > 8 ? target.TargetId[..8] : target.TargetId,
                    durationMs,
                    path,
                    bytes = System.Text.Encoding.UTF8.GetByteCount(result),
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
            catch (Exception ex)
            {
                AppHost.Logger.Write(new
                {
                    type = "iframe-cpu-profile-error",
                    tabId = Id,
                    reason,
                    targetId = target.TargetId.Length > 8 ? target.TargetId[..8] : target.TargetId,
                    error = ex.Message,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
        }
    }
}
