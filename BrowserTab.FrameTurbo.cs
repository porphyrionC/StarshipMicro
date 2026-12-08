using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// 帧级补丁（frame-turbo.js）的注入：顶层通过 CDP 在每个新的默认执行上下文里注入，
/// 子帧通过 CoreWebView2Frame 在创建时/延迟多次注入。逻辑与单窗口版一致，只是改为按标签页持有状态。
/// </summary>
internal partial class BrowserTab
{
    private CoreWebView2DevToolsProtocolEventReceiver? _contextCreatedReceiver;
    private CoreWebView2DevToolsProtocolEventReceiver? _contextsClearedReceiver;
    private readonly HashSet<int> _injectedContexts = new();
    private int _frameContextsSeen;
    private int _frameContextsInjected;

    private async Task SetupFrameTurboAsync()
    {
        if (string.IsNullOrWhiteSpace(AppHost.FrameTurboJs) || Core == null)
        {
            return;
        }

        try
        {
            _contextCreatedReceiver = Core.GetDevToolsProtocolEventReceiver("Runtime.executionContextCreated");
            _contextCreatedReceiver.DevToolsProtocolEventReceived += CoreWebView2_ExecutionContextCreated;
            _contextsClearedReceiver = Core.GetDevToolsProtocolEventReceiver("Runtime.executionContextsCleared");
            _contextsClearedReceiver.DevToolsProtocolEventReceived += CoreWebView2_ExecutionContextsCleared;

            var addScript = false;
            try
            {
                await CdpAsync("Page.addScriptToEvaluateOnNewDocument", new
                {
                    source = AppHost.FrameTurboJs,
                    runImmediately = true
                });
                addScript = true;
            }
            catch (Exception ex)
            {
                AppHost.Logger.Write(new
                {
                    type = "frame-turbo-add-script-error",
                    tabId = Id,
                    error = ex.Message,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
                try
                {
                    await CdpAsync("Page.addScriptToEvaluateOnNewDocument", new { source = AppHost.FrameTurboJs });
                    addScript = true;
                }
                catch (Exception ex2)
                {
                    AppHost.Logger.Write(new
                    {
                        type = "frame-turbo-add-script-error",
                        tabId = Id,
                        error = ex2.Message,
                        hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                    });
                }
            }

            await CdpAsync("Runtime.enable");
            AppHost.Logger.Write(new
            {
                type = "frame-turbo-ready",
                tabId = Id,
                addScript,
                chars = AppHost.FrameTurboJs.Length,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
        catch (Exception ex)
        {
            AppHost.Logger.Write(new
            {
                type = "frame-turbo-init-error",
                tabId = Id,
                error = ex.Message,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    private async Task RefreshFrameTurboContextsAsync(int delayMs)
    {
        if (string.IsNullOrWhiteSpace(AppHost.FrameTurboJs) || Core == null)
        {
            return;
        }

        try { await Task.Delay(delayMs); } catch { }
        try
        {
            await CdpAsync("Runtime.enable");
        }
        catch
        {
            // 页面切换期间 CDP 可能暂时不可用
        }
    }

    private void CoreWebView2_ExecutionContextCreated(object? sender, CoreWebView2DevToolsProtocolEventReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.ParameterObjectAsJson);
            if (!doc.RootElement.TryGetProperty("context", out var context))
            {
                return;
            }

            if (!context.TryGetProperty("id", out var idElement) || idElement.ValueKind != JsonValueKind.Number)
            {
                return;
            }

            var contextId = idElement.GetInt32();
            var origin = context.TryGetProperty("origin", out var originElement) &&
                         originElement.ValueKind == JsonValueKind.String
                ? originElement.GetString() ?? ""
                : "";

            var contextType = "default";
            var isDefault = true;
            if (context.TryGetProperty("auxData", out var auxData))
            {
                if (auxData.TryGetProperty("type", out var typeElement) && typeElement.ValueKind == JsonValueKind.String)
                {
                    contextType = typeElement.GetString() ?? "";
                }
                if (auxData.TryGetProperty("isDefault", out var defaultElement) &&
                    (defaultElement.ValueKind == JsonValueKind.True || defaultElement.ValueKind == JsonValueKind.False))
                {
                    isDefault = defaultElement.GetBoolean();
                }
            }

            if (!isDefault || !string.Equals(contextType, "default", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            _frameContextsSeen += 1;
            if (_frameContextsSeen <= 20)
            {
                AppHost.Logger.Write(new
                {
                    type = "frame-context",
                    tabId = Id,
                    contextId,
                    origin,
                    contextType,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }

            if (!_injectedContexts.Add(contextId))
            {
                return;
            }

            _ = InjectFrameTurboAsync(contextId, origin);
        }
        catch
        {
            // 忽略无法解析的 CDP 事件
        }
    }

    private async Task InjectFrameTurboAsync(int contextId, string origin)
    {
        try
        {
            var result = await CdpAsync("Runtime.evaluate", new
            {
                expression = AppHost.FrameTurboJs,
                contextId,
                returnByValue = false,
                awaitPromise = false
            });

            if (result.Contains("exceptionDetails", StringComparison.Ordinal))
            {
                AppHost.Logger.Write(new
                {
                    type = "frame-turbo-inject-error",
                    tabId = Id,
                    contextId,
                    origin,
                    error = result.Length > 300 ? result[..300] : result,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
                return;
            }

            _frameContextsInjected += 1;
            if (_frameContextsInjected <= 20)
            {
                AppHost.Logger.Write(new
                {
                    type = "frame-turbo-injected",
                    tabId = Id,
                    contextId,
                    origin,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
        }
        catch (Exception ex)
        {
            AppHost.Logger.Write(new
            {
                type = "frame-turbo-inject-exception",
                tabId = Id,
                contextId,
                origin,
                error = ex.Message,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    public async Task InjectFrameTurboIntoFrameAsync(CoreWebView2Frame frame, int delayMs)
    {
        if (string.IsNullOrWhiteSpace(AppHost.FrameTurboJs))
        {
            return;
        }

        if (delayMs > 0)
        {
            try { await Task.Delay(delayMs); } catch { }
        }

        try
        {
            await frame.ExecuteScriptAsync(AppHost.FrameTurboJs);

            if (delayMs >= 900)
            {
                var result = await frame.ExecuteScriptAsync(
                    "JSON.stringify({perf:!!window.__starshipPerf,frameTurbo:!!window.__starshipFrameTurbo," +
                    "state:(window.__starshipPerf&&window.__starshipPerf.getState)?window.__starshipPerf.getState():null," +
                    "turbo:(window.__starshipPerf&&window.__starshipPerf.turboStats)||null," +
                    "stats:(window.__starshipFrameTurbo&&window.__starshipFrameTurbo.stats)||null})");
                AppHost.Logger.Write(new
                {
                    type = "frame-turbo-frame-query",
                    tabId = Id,
                    delayMs,
                    result = result.Length > 1400 ? result[..1400] : result,
                    hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
                });
            }
        }
        catch (Exception ex)
        {
            AppHost.Logger.Write(new
            {
                type = "frame-turbo-frame-error",
                tabId = Id,
                delayMs,
                error = ex.Message,
                hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
            });
        }
    }

    private void CoreWebView2_ExecutionContextsCleared(object? sender, CoreWebView2DevToolsProtocolEventReceivedEventArgs e)
    {
        _injectedContexts.Clear();
        AppHost.Logger.Write(new
        {
            type = "frame-contexts-cleared",
            tabId = Id,
            hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds()
        });
    }

    /// <summary>页面导航完成后调用：让 CDP 重新报告已有上下文。</summary>
    public void OnNavigated()
    {
        _ = RefreshFrameTurboContextsAsync(600);
        _ = RefreshIframeTargetsAsync(800);
    }
}
