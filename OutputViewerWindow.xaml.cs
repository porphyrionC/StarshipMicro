using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shell;
using System.Windows.Threading;

namespace StarshipMicro;

public partial class OutputViewerWindow : Window
{
    private readonly string _text;

    public OutputViewerWindow(string title, string text)
    {
        InitializeComponent();
        _text = text ?? "";
        TitleText.Text = string.IsNullOrWhiteSpace(title) ? "大输出查看器" : title;
        TitleText.ToolTip = TitleText.Text;

        var chrome = new WindowChrome
        {
            CaptionHeight = 30,
            ResizeBorderThickness = new Thickness(5),
            GlassFrameThickness = new Thickness(0),
            UseAeroCaptionButtons = false
        };
        WindowChrome.SetWindowChrome(this, chrome);
        WindowChrome.SetIsHitTestVisibleInChrome(CopySelectionBtn, true);
        WindowChrome.SetIsHitTestVisibleInChrome(CopyBtn, true);
        WindowChrome.SetIsHitTestVisibleInChrome(CloseBtn, true);

        var menu = new ContextMenu();
        menu.Items.Add(new MenuItem { Header = "复制", Command = ApplicationCommands.Copy });
        menu.Items.Add(new MenuItem { Header = "全选", Command = ApplicationCommands.SelectAll });
        Editor.ContextMenu = menu;

        Loaded += OutputViewerWindow_Loaded;
    }

    private void OutputViewerWindow_Loaded(object sender, RoutedEventArgs e)
    {
        InfoText.Text = "正在加载…";

        Dispatcher.BeginInvoke(new Action(() =>
        {
            try
            {
                Editor.Options.EnableHyperlinks = false;
                Editor.Options.EnableEmailHyperlinks = false;
                Editor.Text = _text;

                if (LooksLikeJson(_text))
                {
                    Editor.TextArea.TextView.LineTransformers.Add(new JsonColorizer());
                }

                Editor.TextArea.SelectionBrush = new SolidColorBrush(Color.FromArgb(0x55, 0x60, 0xA5, 0xFA));
                Editor.TextArea.SelectionForeground = Brushes.Black;
                Editor.TextArea.Caret.CaretBrush = Brushes.Black;

                InfoText.Text = $"{Editor.Document.LineCount:N0} 行 · {_text.Length:N0} 字符";
                Editor.ScrollToHome();
                Editor.Focus();
            }
            catch (Exception ex)
            {
                InfoText.Text = "加载失败：" + ex.Message;
            }
        }), DispatcherPriority.Background);
    }

    private static bool LooksLikeJson(string text)
    {
        if (string.IsNullOrEmpty(text)) return false;
        for (var i = 0; i < text.Length; i += 1)
        {
            if (char.IsWhiteSpace(text[i])) continue;
            return text[i] == '{' || text[i] == '[';
        }
        return false;
    }

    private void CopySelectionBtn_Click(object sender, RoutedEventArgs e)
    {
        if (Editor.SelectionLength > 0)
        {
            Editor.Copy();
            InfoText.Text = "已复制选中内容";
        }
        else
        {
            InfoText.Text = "请先在文本中拖选内容";
        }
    }

    private void CopyBtn_Click(object sender, RoutedEventArgs e)
    {
        try
        {
            if (!string.IsNullOrEmpty(_text))
            {
                Clipboard.SetText(_text);
                InfoText.Text = "已复制全部内容";
            }
        }
        catch (Exception ex)
        {
            InfoText.Text = "复制失败：" + ex.Message;
        }
    }

    private void CloseBtn_Click(object sender, RoutedEventArgs e) => Close();
}