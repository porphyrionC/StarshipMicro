using System.IO;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace StarshipMicro;

/// <summary>
/// 进程级共享状态：WebView2 环境、本地配置、日志、注入脚本。
/// 多个浏览器窗口共用同一个环境和浏览器进程。
/// </summary>
internal static class AppHost
{
    public const string AppVersion = "1.1.0";
    public const string ShellHostName = "shell.starship.local";
    public const string ContentHostName = "content.starship.local";

    public const string DefaultTargetUrl =
        "http://172.1.0.112:5678/?200002=%2Fstarship-agent-web%2F%23%2FtoolCenter%2FworkflowMarket%2FworkflowConfig#/wujie/toolCenter/workflowMarket/workflowManage";

    public const string DefaultHomePageUrl = "http://172.1.0.112:5678/";

    // 调试用：STARSHIP_MICRO_DATA_DIR 可把数据目录指到别处（例如并行运行一个测试实例时）。
    public static readonly string DataDir =
        Environment.GetEnvironmentVariable("STARSHIP_MICRO_DATA_DIR") is { Length: > 0 } overrideDirectory
            ? overrideDirectory
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "StarshipMicro");

    public static readonly string LogDir = Path.Combine(DataDir, "logs");

    public static readonly string SessionId = DateTime.Now.ToString("yyyyMMdd-HHmmss");

    public static readonly string ShellDir = Path.Combine(AppContext.BaseDirectory, "Shell");

    public static readonly string ContentDir = Path.Combine(AppContext.BaseDirectory, "Content");

    public static readonly string AgentJs = ReadScript(Path.Combine(AppContext.BaseDirectory, "Assets", "perf-agent.js"));

    public static readonly string FrameTurboJs = ReadScript(Path.Combine(AppContext.BaseDirectory, "Assets", "frame-turbo.js"));

    public static readonly string ReadingViewJs = ReadScript(Path.Combine(ShellDir, "reading-view.js"));

    public static readonly string MediaPlayerJs = ReadScript(Path.Combine(ShellDir, "media-player.js"));

    private static readonly Lazy<PerfLogger> LoggerInstance = new(() => new PerfLogger(LogDir, SessionId));

    private static readonly Lazy<Task<CoreWebView2Environment>> EnvironmentInstance = new(CreateEnvironmentAsync,
        LazyThreadSafetyMode.ExecutionAndPublication);

    private static ProfileStore? _profile;

    public static PerfLogger Logger => LoggerInstance.Value;

    public static ProfileStore Profile
    {
        get
        {
            if (_profile != null) return _profile;
            try
            {
                _profile = new ProfileStore(Path.Combine(DataDir, "Profile"));
            }
            catch
            {
                // 配置目录不可写时退回到临时目录，至少不阻塞启动。
                _profile = new ProfileStore(Path.Combine(Path.GetTempPath(), "StarshipMicro-Profile"));
            }
            return _profile;
        }
    }

    public static Task<CoreWebView2Environment> GetEnvironmentAsync() => EnvironmentInstance.Value;

    private static async Task<CoreWebView2Environment> CreateEnvironmentAsync()
    {
        Directory.CreateDirectory(DataDir);
        Directory.CreateDirectory(LogDir);
        // 调试用：STARSHIP_MICRO_DEBUG_PORT 开启 Chromium 远程调试端口。
        var debugPort = Environment.GetEnvironmentVariable("STARSHIP_MICRO_DEBUG_PORT");
        var browserArguments =
            "--disable-features=CalculateNativeWinOcclusion " +
            "--enable-gpu-rasterization --enable-zero-copy --enable-precise-memory-info";
        if (int.TryParse(debugPort, out var port) && port > 0 && port < 65536)
        {
            browserArguments += " --remote-debugging-port=" + port;
        }

        var options = new CoreWebView2EnvironmentOptions
        {
            AdditionalBrowserArguments = browserArguments,
            Language = "zh-CN",
        };
        return await CoreWebView2Environment.CreateAsync(null, Path.Combine(DataDir, "WebView2"), options);
    }

    private static string ReadScript(string path)
    {
        try
        {
            return File.Exists(path) ? File.ReadAllText(path, System.Text.Encoding.UTF8) : "";
        }
        catch
        {
            return "";
        }
    }
}
