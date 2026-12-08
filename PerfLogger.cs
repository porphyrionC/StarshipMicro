using System.IO;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace StarshipMicro;

/// <summary>
/// 极简 JSONL 日志写入器。所有数据只写本机磁盘。
/// </summary>
public sealed class PerfLogger : IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    private readonly object _gate = new();
    private readonly StreamWriter _writer;
    private bool _disposed;

    public string FilePath { get; }

    public PerfLogger(string directory, string sessionId)
    {
        Directory.CreateDirectory(directory);
        FilePath = Path.Combine(directory, $"session-{sessionId}.jsonl");
        var stream = new FileStream(FilePath, FileMode.Append, FileAccess.Write, FileShare.ReadWrite);
        _writer = new StreamWriter(stream, new UTF8Encoding(false)) { AutoFlush = true };
        Write(new { type = "logger-open", path = FilePath, hostTs = DateTimeOffset.Now.ToUnixTimeMilliseconds() });
    }

    public void Write(object record)
    {
        if (_disposed) return;
        try
        {
            var line = JsonSerializer.Serialize(record, JsonOptions);
            WriteRaw(line);
        }
        catch
        {
            // 日志绝不能影响主流程
        }
    }

    public void WriteRaw(string json)
    {
        if (_disposed || string.IsNullOrWhiteSpace(json)) return;
        try
        {
            lock (_gate)
            {
                if (!_disposed)
                {
                    _writer.WriteLine(json);
                }
            }
        }
        catch
        {
            // ignore
        }
    }

    public void Dispose()
    {
        lock (_gate)
        {
            if (_disposed) return;
            _disposed = true;
            try
            {
                _writer.Flush();
                _writer.Dispose();
            }
            catch
            {
                // ignore
            }
        }
    }
}