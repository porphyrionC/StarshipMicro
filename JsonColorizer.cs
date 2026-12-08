using System.Text.RegularExpressions;
using System.Windows.Media;
using ICSharpCode.AvalonEdit.Document;
using ICSharpCode.AvalonEdit.Rendering;

namespace StarshipMicro;

/// <summary>
/// 只对可见行做 JSON 着色：键/键引号蓝色，字符串值/值引号另一套颜色。
/// 不解析 JSON，只按词法着色，避免大文本解析成本。
/// </summary>
internal sealed class JsonColorizer : DocumentColorizingTransformer
{
    private static readonly Regex StringRegex = new("\"(?:\\\\.|[^\"\\\\])*\"", RegexOptions.Compiled);
    private static readonly Regex KeySuffixRegex = new("^\\s*:", RegexOptions.Compiled);

    private static readonly Brush KeyBrush = Freeze(Color.FromRgb(0x1D, 0x4E, 0xD8));       // 深蓝
    private static readonly Brush KeyQuoteBrush = Freeze(Color.FromRgb(0x0E, 0xA5, 0xE9));   // 天蓝
    private static readonly Brush StringBrush = Freeze(Color.FromRgb(0xB4, 0x53, 0x09));    // 琥珀
    private static readonly Brush StringQuoteBrush = Freeze(Color.FromRgb(0x05, 0x96, 0x69)); // 绿色

    protected override void ColorizeLine(DocumentLine line)
    {
        var text = CurrentContext.Document.GetText(line);
        if (string.IsNullOrEmpty(text) || text.Length > 20000) return;

        foreach (Match match in StringRegex.Matches(text))
        {
            var after = text.AsSpan(match.Index + match.Length);
            var isKey = KeySuffixRegex.IsMatch(after.ToString());

            var quoteStart = line.Offset + match.Index;
            var contentStart = line.Offset + match.Index + 1;
            var contentEnd = line.Offset + match.Index + match.Length - 1;

            var quoteBrush = isKey ? KeyQuoteBrush : StringQuoteBrush;
            var contentBrush = isKey ? KeyBrush : StringBrush;

            ChangeLinePart(quoteStart, quoteStart + 1,
                element => element.TextRunProperties.SetForegroundBrush(quoteBrush));

            if (contentEnd > contentStart)
            {
                ChangeLinePart(contentStart, contentEnd,
                    element => element.TextRunProperties.SetForegroundBrush(contentBrush));
            }

            ChangeLinePart(contentEnd, contentEnd + 1,
                element => element.TextRunProperties.SetForegroundBrush(quoteBrush));
        }
    }

    private static Brush Freeze(Color color)
    {
        var brush = new SolidColorBrush(color);
        brush.Freeze();
        return brush;
    }
}