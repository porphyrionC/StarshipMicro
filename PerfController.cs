using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace StarshipMicro;

/// <summary>性能/优化开关。多个窗口共用一份，保证“开/关”在所有标签页一致。</summary>
internal sealed class PerfOptions
{
    public bool Recording = false;
    public bool Hud = true;
    public bool Turbo = true;
    public bool CoalesceCssVars = true;
    public bool FixRunHeaderClick = true;
    public bool DeepProfile = true;
}

/// <summary>
/// 性能采集与卡顿优化控制：把开关下发给每个标签页里的注入代理，接收代理上报的事件，
/// 对当前标签页做指标采样和 CPU 采样。日志只写本机，不记录页面输出内容。
/// </summary>
internal sealed class PerfController
{
    private static readonly PerfOptions SharedOptions = new();
    private static readonly List<PerfController> Controllers = new();
    private static bool _capturingProfile;
    private static int _canvasProfilesCaptured;
    private static DateTime _lastCanvasProfileAt = DateTime.MinValue;

    private readonly MainWindow _window;
    private CancellationTokenSource? _metricsCts;
    private string? _errorStatus;
    private bool _stopped;

    public PerfController(MainWindow window)
    {
        _window = window;
        Controllers.Add(this);
    }

    public PerfOptions Options => SharedOptions;

    private static PerfLogger Log => AppHost.Logger;

    private static long Now() => DateTimeOffset.Now.ToUnixTimeMilliseconds();

    /// <summary>
    /// 面板上的状态行：按“当前标签页”的真实情况生成，而不是记住最后一次开关操作。
    /// 内置页面（新建标签页/空白页/错误页）没有需要优化的工作流内容，直接提示就绪。
    /// </summary>
    private (string Text, string Kind) CurrentStatus()
    {
        var active = _window.ActiveTab;
        if (active?.Core == null) return ("就绪", "idle");
        if (BrowserTab.IsInternalUrl(active.Source)) return ("就绪 · 打开工作流页面后自动生效", "idle");
        if (!BrowserTab.IsWorkflowUrl(active.Source)) return ("未启用 · 探针只在星舰工作流页面生效", "idle");
        if (!active.AgentSeen) return (active.IsLoading ? "正在加载…" : "正在连接页面…", "idle");
        return SharedOptions.Recording
            ? ("已连接 · 采集中（数据只写本机）", "recording")
            : ("已连接 · 采集已暂停", "paused");
    }

    // ------------------------------------------------------------------ 下发

    public static void PostToTab(BrowserTab tab, object payload)
    {
        if (!tab.NavigatedOnce || tab.Core == null) return;
        try
        {
            tab.Core.PostWebMessageAsJson(JsonSerializer.Serialize(payload));
        }
        catch
        {
            // ignore
        }
    }

    public void PushCommands()
    {
        foreach (var tab in _window.Tabs) PushCommandsTo(tab);
    }

    private void PushCommandsTo(BrowserTab tab)
    {
        PostToTab(tab, new { cmd = "set-recording", value = SharedOptions.Recording });
        // HUD 只对工作流等业务页面有意义；而且默认不显示，只有真正开启“性能采集”后才出现。
        PostToTab(tab, new
        {
            cmd = "set-hud",
            value = SharedOptions.Hud && SharedOptions.Recording && !BrowserTab.IsInternalUrl(tab.Source),
        });
        PostToTab(tab, new { cmd = "set-turbo", value = SharedOptions.Turbo });
        PostToTab(tab, new { cmd = "set-css-var-coalescing", value = SharedOptions.CoalesceCssVars });
        PostToTab(tab, new { cmd = "set-run-header-click-fix", value = SharedOptions.FixRunHeaderClick });
    }

    /// <summary>页面加载完成后稍等再补发一次当前开关，避免注入代理先于宿主状态初始化。</summary>
    public async Task ResendStateAsync(BrowserTab tab, int delayMs)
    {
        try { await Task.Delay(delayMs); } catch { }
        if (!_window.Tabs.Contains(tab)) return;
        PushCommandsTo(tab);
    }

    public void PushState()
    {
        var active = _window.ActiveTab;
        var (status, statusKind) = CurrentStatus();
        if (_errorStatus != null)
        {
            status = _errorStatus;
            statusKind = "error";
        }
        _window.PostShell(new
        {
            type = "micro-state",
            state = new
            {
                recording = SharedOptions.Recording,
                deepProfile = SharedOptions.DeepProfile,
                hud = SharedOptions.Hud,
                turbo = SharedOptions.Turbo,
                cssVar = SharedOptions.CoalesceCssVars,
                clickFix = SharedOptions.FixRunHeaderClick,
                status,
                statusKind,
                page = string.IsNullOrEmpty(active?.DisplayUrl) ? "" : active.DisplayUrl,
                logPath = Log.FilePath,
                sessionId = AppHost.SessionId,
                version = "v" + AppHost.AppVersion,
            },
        });
    }

    /// <summary>临时错误提示：在状态行停留一段时间，之后恢复为按当前标签页计算的状态。</summary>
    public void ShowError(string text)
    {
        _errorStatus = text;
        PushState();
        _ = ClearErrorStatusLaterAsync(text);
    }

    /// <summary>用户离开出错页面后不再显示上一页的错误。</summary>
    public void ClearError()
    {
        _errorStatus = null;
    }

    private async Task ClearErrorStatusLaterAsync(string text)
    {
        try { await Task.Delay(12000); } catch { }
        if (_stopped || !ReferenceEquals(_errorStatus, text)) return;
        _errorStatus = null;
        PushState();
    }

    private static void OptionsChanged()
    {
        foreach (var controller in Controllers.ToArray())
        {
            controller.PushCommands();
            controller.PushState();
            if (SharedOptions.Recording) controller.RestartMetricsLoop();
            else controller.StopMetricsLoop();
        }
    }

    // ------------------------------------------------------------------ 开关（来自外壳“星舰优化”面板或页面热键）

    public void SetRecording(bool recording, string source)
    {
        SharedOptions.Recording = recording;
        Log.Write(new { type = "recording-command", value = recording, source, hostTs = Now() });
        if (_window.ActiveTab is { } active) active.AgentRecording = recording;
        PushState();
        OptionsChanged();
    }

    public void SetOption(string name, bool value)
    {
        switch (name)
        {
            case "hud": SharedOptions.Hud = value; break;
            case "turbo":
                SharedOptions.Turbo = value;
                Log.Write(new { type = "turbo-command", value, source = "host", hostTs = Now() });
                break;
            case "cssVar": SharedOptions.CoalesceCssVars = value; break;
            case "clickFix": SharedOptions.FixRunHeaderClick = value; break;
            case "deepProfile": SharedOptions.DeepProfile = value; break;
            default: return;
        }
        Log.Write(new { type = "perf-option", name, value, source = "host", hostTs = Now() });
        OptionsChanged();
    }

    // ------------------------------------------------------------------ 注入代理上报

    /// <summary>处理 perf-agent.js 经 chrome.webview 发来的消息。返回 true 表示已消费。</summary>
    public bool TryHandleAgentMessage(BrowserTab tab, string json)
    {
        JsonNode? parsed;
        try { parsed = JsonNode.Parse(json); } catch { return false; }
        if (parsed is not JsonObject obj) return false;
        if (!IsTrue(obj["__starshipPerf"])) return false;

        obj["tabId"] = tab.Id;
        Log.WriteRaw(obj.ToJsonString());

        var type = obj["type"]?.GetValue<string>() ?? "";
        switch (type)
        {
            case "hello":
                // 代理刚装好：把当前开关补发给它，代理会回一条 recording 状态。
                tab.AgentSeen = true;
                PushCommandsTo(tab);
                PushState();
                break;
            case "marker":
                _ = MarkAsync(tab, obj["note"]?.GetValue<string>() ?? "", "page");
                break;
            case "recording":
                if (TryGetBool(obj["recording"], out var recording))
                {
                    // 代理对每条 set-recording 都会回执；只有值真的变了才再次下发，避免宿主与页面互相回执。
                    var changed = SharedOptions.Recording != recording;
                    SharedOptions.Recording = recording;
                    tab.AgentRecording = recording;
                    Log.Write(new { type = "recording-state", recording, source = "page", hostTs = Now() });
                    if (changed) OptionsChanged();
                    else PushState();
                }
                break;
            case "turbo-state":
                if (TryGetBool(obj["turbo"], out var turbo))
                {
                    var changed = SharedOptions.Turbo != turbo;
                    SharedOptions.Turbo = turbo;
                    Log.Write(new { type = "turbo-command", value = turbo, source = "page", hostTs = Now() });
                    if (changed) OptionsChanged();
                }
                break;
            case "canvas-interaction":
                _ = OnCanvasInteractionAsync(tab, obj["kind"]?.GetValue<string>() ?? "");
                break;
        }

        return true;
    }

    private static bool IsTrue(JsonNode? node)
    {
        try { return node is JsonValue value && value.GetValue<bool>(); }
        catch { return false; }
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

    public async Task MarkAsync(BrowserTab tab, string note, string source)
    {
        Log.Write(new { type = "marker-received", tabId = tab.Id, note, source, hostTs = Now() });
        if (SharedOptions.DeepProfile)
        {
            await CaptureCpuProfileAsync(tab, 6000, source == "host" ? "native-marker" : "page-marker");
        }
    }

    /// <summary>宿主“标记卡顿”按钮：通知页面里的代理打标记，并采样当前标签页。</summary>
    public void MarkFromHost()
    {
        var active = _window.ActiveTab;
        if (active == null) return;
        Log.Write(new
        {
            type = "host-marker",
            tabId = active.Id,
            note = "native-button",
            recording = SharedOptions.Recording,
            hostTs = Now()
        });
        PostToTab(active, new { cmd = "marker", note = "native-button" });
        _ = MarkAsync(active, "native-button", "host");
    }

    private async Task OnCanvasInteractionAsync(BrowserTab tab, string kind)
    {
        if (!SharedOptions.DeepProfile || _capturingProfile) return;
        if (_canvasProfilesCaptured >= 3) return;

        var now = DateTime.UtcNow;
        if ((now - _lastCanvasProfileAt).TotalSeconds < 15) return;

        _lastCanvasProfileAt = now;
        _canvasProfilesCaptured += 1;
        Log.Write(new { type = "canvas-profile-trigger", tabId = tab.Id, kind, count = _canvasProfilesCaptured, hostTs = Now() });

        _ = tab.CaptureIframeProfilesAsync(6000, "canvas-" + kind);
        await CaptureCpuProfileAsync(tab, 6000, "canvas-" + kind);
    }

    // ------------------------------------------------------------------ CPU 采样

    public async Task CaptureCpuProfileAsync(BrowserTab tab, int durationMs, string reason)
    {
        if (_capturingProfile || tab.Core == null) return;
        _capturingProfile = true;

        try
        {
            PostToTab(tab, new { cmd = "profile-state", active = true });

            await CdpAsync(tab, "Profiler.enable");
            await CdpAsync(tab, "Profiler.setSamplingInterval", new { interval = 1000 });
            await CdpAsync(tab, "Profiler.start");

            Log.Write(new { type = "cpu-profile-start", tabId = tab.Id, reason, durationMs, hostTs = Now() });

            await Task.Delay(durationMs);

            var result = await CdpAsync(tab, "Profiler.stop");
            var path = Path.Combine(AppHost.LogDir, $"cpu-{DateTime.Now:yyyyMMdd-HHmmss-fff}.cpuprofile");
            await File.WriteAllTextAsync(path, result, new System.Text.UTF8Encoding(false));

            Log.Write(new
            {
                type = "cpu-profile",
                tabId = tab.Id,
                reason,
                durationMs,
                path,
                bytes = System.Text.Encoding.UTF8.GetByteCount(result),
                hostTs = Now()
            });
            _window.PostShell(new { type = "toast", text = "CPU 采样已保存：" + Path.GetFileName(path) });
        }
        catch (Exception ex)
        {
            Log.Write(new { type = "cpu-profile-error", tabId = tab.Id, reason, error = ex.Message, hostTs = Now() });
        }
        finally
        {
            _capturingProfile = false;
            PostToTab(tab, new { cmd = "profile-state", active = false });
        }
    }

    private static async Task<string> CdpAsync(BrowserTab tab, string method, object? args = null)
    {
        if (tab.Core == null) throw new InvalidOperationException("WebView2 尚未初始化");
        var json = args == null ? "{}" : JsonSerializer.Serialize(args);
        return await tab.Core.CallDevToolsProtocolMethodAsync(method, json);
    }

    // ------------------------------------------------------------------ 指标循环（仅当前标签页）

    public void RestartMetricsLoop()
    {
        StopMetricsLoop();
        var tab = _window.ActiveTab;
        if (!SharedOptions.Recording || tab?.Core == null) return;

        var cts = new CancellationTokenSource();
        _metricsCts = cts;
        _ = RunMetricsLoopAsync(tab, cts.Token);
    }

    public void StopMetricsLoop()
    {
        try { _metricsCts?.Cancel(); } catch { }
        try { _metricsCts?.Dispose(); } catch { }
        _metricsCts = null;
    }

    private async Task RunMetricsLoopAsync(BrowserTab tab, CancellationToken token)
    {
        var previous = new Dictionary<string, double>(StringComparer.Ordinal);
        var first = true;

        try { await CdpAsync(tab, "Performance.enable"); } catch { }

        while (!token.IsCancellationRequested)
        {
            try
            {
                if (tab.Core == null || !_window.Tabs.Contains(tab)) break;
                var json = await CdpAsync(tab, "Performance.getMetrics");
                using var doc = JsonDocument.Parse(json);
                var values = new Dictionary<string, double>(StringComparer.Ordinal);
                if (doc.RootElement.TryGetProperty("metrics", out var metrics) &&
                    metrics.ValueKind == JsonValueKind.Array)
                {
                    foreach (var item in metrics.EnumerateArray())
                    {
                        var name = item.TryGetProperty("name", out var nameElement) &&
                                   nameElement.ValueKind == JsonValueKind.String
                            ? nameElement.GetString()
                            : null;
                        if (name == null || !item.TryGetProperty("value", out var valueElement) ||
                            valueElement.ValueKind != JsonValueKind.Number)
                        {
                            continue;
                        }
                        values[name] = valueElement.GetDouble();
                    }
                }

                if (values.Count > 0)
                {
                    double Delta(string name) =>
                        first ? 0 : Math.Max(0, Metric(values, name) - Metric(previous, name));

                    Log.Write(new
                    {
                        type = "metrics",
                        tabId = tab.Id,
                        hostTs = Now(),
                        first,
                        nodes = (long)Metric(values, "Nodes"),
                        documents = (long)Metric(values, "Documents"),
                        heapUsedMB = Math.Round(Metric(values, "JSHeapUsedSize") / 1048576.0, 1),
                        heapTotalMB = Math.Round(Metric(values, "JSHeapTotalSize") / 1048576.0, 1),
                        layoutCount = (long)Delta("LayoutCount"),
                        recalcStyleCount = (long)Delta("RecalcStyleCount"),
                        layoutMs = Math.Round(Delta("LayoutDuration") * 1000.0, 1),
                        recalcStyleMs = Math.Round(Delta("RecalcStyleDuration") * 1000.0, 1),
                        scriptMs = Math.Round(Delta("ScriptDuration") * 1000.0, 1),
                        taskMs = Math.Round(Delta("TaskDuration") * 1000.0, 1)
                    });

                    previous = values;
                    first = false;
                }
            }
            catch
            {
                // 页面切换/关闭期间 CDP 可能暂时不可用
            }

            try { await Task.Delay(2000, token); } catch { break; }
        }
    }

    private static double Metric(IReadOnlyDictionary<string, double> values, string name) =>
        values.TryGetValue(name, out var value) ? value : 0;

    public void Stop()
    {
        _stopped = true;
        StopMetricsLoop();
        Controllers.Remove(this);
    }
}
