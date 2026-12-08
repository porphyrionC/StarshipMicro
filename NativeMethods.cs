using System.Runtime.InteropServices;
using System.Text;

namespace StarshipMicro;

/// <summary>
/// 外壳需要的少量 Win32 调用：窗口区域裁剪、原生拖动/缩放、最大化范围修正、强调色。
/// </summary>
internal static class Native
{
    public const int WmGetMinMaxInfo = 0x0024;
    public const int WmNcLButtonDown = 0x00A1;
    public const int WmDwmColorizationColorChanged = 0x0320;

    public const int HtCaption = 2;
    public const int HtLeft = 10;
    public const int HtRight = 11;
    public const int HtTop = 12;
    public const int HtTopLeft = 13;
    public const int HtTopRight = 14;
    public const int HtBottom = 15;
    public const int HtBottomLeft = 16;
    public const int HtBottomRight = 17;

    public const uint SwpNoSize = 0x0001;
    public const uint SwpNoMove = 0x0002;
    public const uint SwpNoActivate = 0x0010;

    public const uint MonitorDefaultToNearest = 0x00000002;

    public static readonly IntPtr HwndTop = IntPtr.Zero;

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;

        public readonly int Width => Right - Left;
        public readonly int Height => Bottom - Top;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MINMAXINFO
    {
        public POINT ptReserved;
        public POINT ptMaxSize;
        public POINT ptMaxPosition;
        public POINT ptMinTrackSize;
        public POINT ptMaxTrackSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MONITORINFO
    {
        public int cbSize;
        public RECT rcMonitor;
        public RECT rcWork;
        public uint dwFlags;
    }

    public delegate bool EnumChildProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

    [DllImport("user32.dll")]
    public static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool redraw);

    /// <summary>返回窗口 Region 的类型；窗口没有 Region 时返回 0（ERROR）。</summary>
    [DllImport("user32.dll")]
    public static extern int GetWindowRgnBox(IntPtr hWnd, out RECT rect);

    [DllImport("user32.dll")]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);

    [DllImport("user32.dll")]
    public static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    public static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);

    [DllImport("user32.dll")]
    public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO info);

    [DllImport("user32.dll")]
    public static extern bool EnumChildWindows(IntPtr parent, EnumChildProc callback, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr hWnd, StringBuilder className, int maxCount);

    [DllImport("user32.dll")]
    public static extern IntPtr GetParent(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT point);

    [DllImport("gdi32.dll")]
    private static extern IntPtr ExtCreateRegion(IntPtr transform, int size, byte[] data);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);

    [DllImport("gdi32.dll")]
    public static extern bool DeleteObject(IntPtr handle);

    [DllImport("gdi32.dll")]
    private static extern int CombineRgn(IntPtr destination, IntPtr source1, IntPtr source2, int combineMode);

    private const int RgnOr = 2;

    /// <summary>
    /// 用若干矩形的并集构造区域，供 SetWindowRgn 使用。成功后区域归系统所有，调用方不要释放。
    /// 之前用 ExtCreateRegion 手工拼 RGNDATA，多矩形时 SetWindowRgn 会失败，导致外壳窗口保留整窗区域、
    /// 把网页盖住（看得见但点不动）。这里改用 CreateRectRgn + CombineRgn，逐个合并，稳定得多。
    /// </summary>
    public static IntPtr CreateRegion(IEnumerable<RECT> rects)
    {
        var result = CreateRectRgn(0, 0, 0, 0);
        foreach (var rect in rects)
        {
            var left = Math.Min(rect.Left, rect.Right);
            var top = Math.Min(rect.Top, rect.Bottom);
            var right = Math.Max(rect.Left, rect.Right);
            var bottom = Math.Max(rect.Top, rect.Bottom);
            if (right <= left || bottom <= top) continue;

            var one = CreateRectRgn(left, top, right, bottom);
            if (one == IntPtr.Zero) continue;
            var merged = CreateRectRgn(0, 0, 0, 0);
            if (merged == IntPtr.Zero)
            {
                DeleteObject(one);
                continue;
            }
            if (CombineRgn(merged, result, one, RgnOr) == 0)
            {
                DeleteObject(merged);
                DeleteObject(one);
                continue;
            }
            DeleteObject(result);
            DeleteObject(one);
            result = merged;
        }
        return result;
    }

    /// <summary>把窗口区域限制为 rects 的并集。返回是否应用成功。</summary>
    public static bool ApplyWindowRegion(IntPtr hWnd, IEnumerable<RECT> rects)
    {
        var region = CreateRegion(rects);
        if (region == IntPtr.Zero) return false;
        if (SetWindowRgn(hWnd, region, true) != 0) return true;
        DeleteObject(region);
        return false;
    }

    /// <summary>枚举 parent 的直接子窗口（不含孙窗口）。</summary>
    public static List<IntPtr> GetDirectChildren(IntPtr parent)
    {
        var children = new List<IntPtr>();
        EnumChildWindows(parent, (hWnd, _) =>
        {
            if (GetParent(hWnd) == parent) children.Add(hWnd);
            return true;
        }, IntPtr.Zero);
        return children;
    }

    public static string GetWindowClass(IntPtr hWnd)
    {
        var builder = new StringBuilder(256);
        GetClassName(hWnd, builder, builder.Capacity);
        return builder.ToString();
    }

    private static void WriteInt32(byte[] buffer, int offset, int value)
    {
        buffer[offset] = (byte)value;
        buffer[offset + 1] = (byte)(value >> 8);
        buffer[offset + 2] = (byte)(value >> 16);
        buffer[offset + 3] = (byte)(value >> 24);
    }
}
