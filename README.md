# 星舰微端（StarshipMicro）

把「星舰智能」工作流页面装进独立的 WebView2 窗口，并在页面里注入一层针对大输出 / 画布卡顿的渲染优化。它不是另一个前端：登录、权限、工作流数据仍然走原站，项目只做 WebView2 宿主与注入层，不修改目标站点的前端源码。

## 功能

- 多标签页浏览器外壳：新建 / 切换 / 关闭、拖动排序、拖出成新窗口、标签右键菜单。
- Edge 风格的标签栏 / 地址栏 / 收藏夹 / 中心（收藏、阅读列表、历史、下载）/ 设置。
- 页面缩放：`−` / `+` 每次 10%，也可输入百分比；同时缩放外壳 UI 与网页，并记住设置。
- 星舰优化（性能采集与卡顿优化）：
  - 大输出自动降级为纯文本、Text 优先初始化；
  - ResizeObserver 合帧、布局测量缓存、CSS containment；
  - wujie iframe 帧补丁与 CDP 执行上下文注入；
  - 画布 autosave 限流；
  - HUD、标记卡顿、6 秒 CPU 采样、日志目录。
- 大输出查看器：独立窗口、虚拟化渲染、JSON 着色。
- 默认不采集：只有打开「性能采集」后，HUD 与指标才出现。

## 运行要求

- Windows 10 / 11 x64
- [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0)
- Microsoft Edge WebView2 Runtime（Win11 或已装 Edge 的 Win10 一般已有）

## 构建

```powershell
dotnet build -c Release
```

输出在 `bin\Release\net8.0-windows\`，`Assets`、`Shell`、`Content` 会一并复制到输出目录。

运行：

```powershell
.\bin\Release\net8.0-windows\StarshipMicro.exe
```

## 配置

- 数据目录：`%LOCALAPPDATA%\StarshipMicro`
  - `WebView2`：登录态 / 缓存
  - `Profile`：设置、收藏夹、历史、会话
  - `logs`：本机运行日志与 CPU 采样
- 调试用环境变量：
  - `STARSHIP_MICRO_DATA_DIR`：把数据目录指到别处，方便并行测试
  - `STARSHIP_MICRO_DEBUG_PORT`：给内嵌浏览器追加远程调试端口

默认启动页在 `AppHost.cs` 的 `DefaultTargetUrl` / `DefaultHomePageUrl` 中，按自己的环境修改。

## 说明

- 日志只写本机，不记录页面输出正文。
- 采集默认关闭；开启后只记录 DOM 标签/类名、长度、耗时、FPS、内存和 CPU 采样。
- 详细的问题记录见 [`开发记录.md`](开发记录.md)。