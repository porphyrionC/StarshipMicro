/* 星舰微端外壳扩展：星舰优化面板、启动页、提示条、标签页右键菜单。
   在复刻的 app.js 之后加载，通过 window.edgePrototype 与 window.__micro* 钩子和外壳逻辑衔接。 */
(() => {
  const body = document.body;
  const browserWindow = document.querySelector('.browser-window');
  const tabs = document.querySelector('.tabs');
  const toolbarActions = document.querySelector('.toolbar-actions');
  const prototypeApi = window.edgePrototype || {};
  const webview = window.chrome && window.chrome.webview;

  function post(message) {
    if (webview) webview.postMessage(message);
  }

  function sendPerf(action, details) {
    post(Object.assign({ scope: 'perf', action }, details || {}));
  }

  function sendShell(action, details) {
    post(Object.assign({ scope: 'shell', action }, details || {}));
  }

  function syncOverlay() {
    if (prototypeApi.syncOverlayState) prototypeApi.syncOverlayState();
  }

  // ---------------------------------------------------------------------------
  // 启动页
  // ---------------------------------------------------------------------------
  const splash = document.getElementById('shell-splash');
  const splashStartedAt = Date.now();

  function hideSplash() {
    if (!splash || splash.hidden) return;
    const remaining = 600 - (Date.now() - splashStartedAt);
    window.setTimeout(() => {
      splash.classList.add('hide');
      window.setTimeout(() => {
        splash.hidden = true;
        sendShell('splash-done');
      }, 240);
    }, Math.max(0, remaining));
  }

  // ---------------------------------------------------------------------------
  // 提示条
  // ---------------------------------------------------------------------------
  const toast = document.createElement('div');
  toast.className = 'micro-toast';
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  browserWindow.append(toast);
  let toastTimer = 0;

  function showToast(text, timeoutMs) {
    if (!text) return;
    toast.textContent = text;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
      syncOverlay();
    }, timeoutMs || 3600);
    syncOverlay();
  }

  function toastRect() {
    if (toast.hidden) return null;
    const rect = toast.getBoundingClientRect();
    return {
      left: Math.floor(rect.left),
      top: Math.floor(rect.top),
      width: Math.ceil(rect.width),
      height: Math.ceil(rect.height),
    };
  }

  // ---------------------------------------------------------------------------
  // 标签页右键菜单 / 中键关闭
  // ---------------------------------------------------------------------------
  const tabMenu = document.querySelector('.tab-context-menu');
  let tabMenuTarget = null;

  const tabMenuOpen = () => !tabMenu.hidden;

  function hideTabMenu() {
    tabMenu.hidden = true;
    tabMenuTarget = null;
  }

  function showTabMenu(event, tab) {
    tabMenuTarget = tab;
    tabMenu.hidden = false;
    const all = prototypeApi.getTabElements ? prototypeApi.getTabElements() : [];
    const index = all.indexOf(tab);
    tabMenu.querySelector('[data-tab-command="close-others"]').disabled = all.length < 2;
    tabMenu.querySelector('[data-tab-command="close-right"]').disabled =
      index < 0 || index >= all.length - 1;
    const bounds = browserWindow.getBoundingClientRect();
    tabMenu.style.left = `${Math.max(4, Math.min(event.clientX - bounds.left, bounds.width - tabMenu.offsetWidth - 4))}px`;
    tabMenu.style.top = `${Math.max(4, Math.min(event.clientY - bounds.top, bounds.height - tabMenu.offsetHeight - 4))}px`;
    syncOverlay();
  }

  tabs.addEventListener('contextmenu', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab) return;
    event.preventDefault();
    // 不再冒泡到 document：那里的 contextmenu 监听负责“在别处右键时关闭菜单”，会把刚打开的菜单关掉。
    event.stopPropagation();
    showTabMenu(event, tab);
  });

  tabs.addEventListener('auxclick', (event) => {
    if (event.button !== 1) return;
    const tab = event.target.closest('.tab');
    if (!tab) return;
    event.preventDefault();
    event.stopPropagation();
    if (prototypeApi.closeTabById) prototypeApi.closeTabById(tab.dataset.tabId);
  });

  tabMenu.addEventListener('click', (event) => {
    event.stopPropagation();
    const button = event.target.closest('[data-tab-command]');
    if (!button || button.disabled) return;
    const tab = tabMenuTarget;
    const command = button.dataset.tabCommand;
    hideTabMenu();
    syncOverlay();
    if (command === 'new-tab') {
      document.querySelector('.new-tab').click();
      return;
    }
    if (!tab) return;
    if (command === 'close') {
      if (prototypeApi.closeTabById) prototypeApi.closeTabById(tab.dataset.tabId);
      return;
    }
    if (command === 'close-others' || command === 'close-right') {
      const all = prototypeApi.getTabElements ? prototypeApi.getTabElements() : [];
      const index = all.indexOf(tab);
      const targets = command === 'close-others'
        ? all.filter((candidate) => candidate !== tab)
        : all.slice(index + 1);
      if (!targets.length) return;
      post({
        scope: 'tabs',
        action: 'close-many',
        tabIds: targets.map((candidate) => candidate.dataset.tabId).join(','),
      });
      targets.forEach((candidate) => candidate.remove());
      if (!tab.classList.contains('active')) tab.querySelector('.tab-main').click();
      return;
    }
    post({ scope: 'tabs', action: command, tabId: tab.dataset.tabId });
  });

  // ---------------------------------------------------------------------------
  // 星舰优化面板
  // ---------------------------------------------------------------------------
  const perf = {
    recording: false,
    deepProfile: true,
    hud: true,
    turbo: true,
    cssVar: true,
    clickFix: true,
    status: '正在连接…',
    statusKind: 'idle',
    page: '',
    logPath: '',
    sessionId: '',
    version: '',
  };

  let panelOpen = false;
  let panelPinned = false;

  const perfButton = document.createElement('button');
  perfButton.type = 'button';
  perfButton.className = 'tool-button micro-button';
  perfButton.setAttribute('aria-label', '星舰优化');
  perfButton.setAttribute('aria-expanded', 'false');
  perfButton.title = '星舰优化（工作流卡顿优化与性能采集）';
  perfButton.innerHTML =
    '<svg viewBox="0 0 19 19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M10.8 2 4.2 11.1h4.3L7.2 17l6.6-9.4h-4.2L10.8 2z"/></svg>';
  toolbarActions.prepend(perfButton);

  const panel = document.createElement('aside');
  panel.className = 'micro-panel';
  panel.setAttribute('aria-label', '星舰优化');
  panel.hidden = true;
  panel.innerHTML = `
    <header class="settings-header">
      <strong>星舰优化</strong>
      <button class="settings-pin micro-pin" type="button" aria-label="固定星舰优化" title="固定星舰优化">
        <span class="panel-glyph settings-pin-glyph" aria-hidden="true">&#xE718;</span>
        <span class="panel-glyph settings-close-glyph" aria-hidden="true">&#xE711;</span>
      </button>
    </header>
    <div class="settings-scroll">
      <p class="micro-intro">针对星舰智能工作流页面的卡顿优化与性能采集。所有数据只写入本机，不上传。</p>
      <p class="micro-status">
        <span class="micro-status-dot" aria-hidden="true"></span><span class="micro-status-text">正在连接…</span>
      </p>
      <p class="micro-page" aria-label="当前页面"></p>
      <label class="setting-switch">
        <span>性能采集<span class="setting-desc">记录长任务、卡顿与帧率，用于定位卡顿原因（也可在工作流页按 Ctrl+Shift+L 切换）</span></span>
        <span class="switch-line"><input class="micro-recording" type="checkbox"><span class="micro-switch-label">开</span></span>
      </label>
      <label class="setting-switch">
        <span>卡顿时采样 CPU<span class="setting-desc">标记卡顿或拖动画布时，保存一段 6 秒的 CPU 采样文件</span></span>
        <span class="switch-line"><input class="micro-deep-profile" type="checkbox"><span class="micro-switch-label">开</span></span>
      </label>
      <label class="setting-switch">
        <span>HUD 性能悬浮层<span class="setting-desc">在工作流页面左上角显示 FPS、长任务与节点数</span></span>
        <span class="switch-line"><input class="micro-hud" type="checkbox"><span class="micro-switch-label">开</span></span>
      </label>
      <section class="setting-section">
        <h2>工作流页面优化</h2>
        <label class="setting-switch">
          <span>极速模式<span class="setting-desc">节点输出较大时自动切换为轻量文本模式，避免大段输出拖慢页面</span></span>
          <span class="switch-line"><input class="micro-turbo" type="checkbox"><span class="micro-switch-label">开</span></span>
        </label>
        <label class="setting-switch">
          <span>变量合并<span class="setting-desc">合并画布缩放变量的写入，降低样式重算；缩放时标签尺寸可能略有延迟</span></span>
          <span class="switch-line"><input class="micro-css-var" type="checkbox"><span class="micro-switch-label">开</span></span>
        </label>
        <label class="setting-switch">
          <span>首击修复<span class="setting-desc">修复运行结果面板的展开按钮第一次点击无效的问题；开启后从该标题拖动节点会失效</span></span>
          <span class="switch-line"><input class="micro-click-fix" type="checkbox"><span class="micro-switch-label">开</span></span>
        </label>
      </section>
      <section class="setting-section">
        <h2>诊断</h2>
        <div class="micro-actions">
          <button class="gray-button micro-marker" type="button">标记卡顿</button>
          <button class="gray-button micro-logs" type="button">打开日志目录</button>
        </div>
        <p class="micro-kv"><span>会话</span><output class="micro-session"></output></p>
        <p class="micro-logpath" title=""></p>
      </section>
    </div>`;
  browserWindow.append(panel);

  const toggles = [
    ['recording', 'micro-recording', 'set-recording'],
    ['deepProfile', 'micro-deep-profile', 'set-deep-profile'],
    ['hud', 'micro-hud', 'set-hud'],
    ['turbo', 'micro-turbo', 'set-turbo'],
    ['cssVar', 'micro-css-var', 'set-css-var-coalescing'],
    ['clickFix', 'micro-click-fix', 'set-run-header-click-fix'],
  ];

  toggles.forEach(([, className, action]) => {
    panel.querySelector(`.${className}`).addEventListener('change', (event) => {
      // 宿主按 enabled（布尔）读取；这里不要用 value，宿主里 value 是字符串字段，类型不符会让整条消息被丢弃。
      sendPerf(action, { enabled: event.target.checked });
    });
  });

  function renderPerf() {
    toggles.forEach(([key, className]) => {
      const input = panel.querySelector(`.${className}`);
      const checked = Boolean(perf[key]);
      if (input.checked !== checked) input.checked = checked;
      const label = input.parentElement.querySelector('.micro-switch-label');
      if (label) label.textContent = checked ? '开' : '关';
    });

    // 采集关闭时 HUD 不会显示，开关置灰，避免误以为已经打开。
    const hudInput = panel.querySelector('.micro-hud');
    if (hudInput) {
      hudInput.disabled = !perf.recording;
      hudInput.title = perf.recording ? '' : '先开启性能采集';
    }

    const statusLine = panel.querySelector('.micro-status');
    statusLine.classList.toggle('paused', perf.statusKind === 'paused');
    statusLine.classList.toggle('error', perf.statusKind === 'error');
    panel.querySelector('.micro-status-text').textContent = perf.status || '';

    panel.querySelector('.micro-page').textContent = perf.page ? `当前页面：${perf.page}` : '';
    panel.querySelector('.micro-session').textContent = perf.sessionId || '';
    const logPath = panel.querySelector('.micro-logpath');
    logPath.textContent = perf.logPath || '';
    logPath.title = perf.logPath || '';

    const aboutVersion = document.getElementById('about-app-version');
    if (aboutVersion && perf.version) aboutVersion.textContent = perf.version;
  }

  function setPanelState(open, pinned) {
    panelOpen = Boolean(open);
    panelPinned = panelOpen && Boolean(pinned);
    panel.hidden = !panelOpen;
    panel.dataset.pinned = String(panelPinned);
    const pin = panel.querySelector('.micro-pin');
    pin.dataset.pinned = String(panelPinned);
    pin.setAttribute('aria-label', panelPinned ? '关闭星舰优化' : '固定星舰优化');
    pin.setAttribute('title', panelPinned ? '关闭星舰优化' : '固定星舰优化');
    perfButton.setAttribute('aria-expanded', String(panelOpen));
    hideTabMenu();
    syncOverlay();
  }

  perfButton.addEventListener('click', (event) => {
    event.stopPropagation();
    if (panelOpen) {
      setPanelState(false, false);
      return;
    }
    if (prototypeApi.hideFlyouts) prototypeApi.hideFlyouts();
    setPanelState(true, false);
  });

  panel.addEventListener('click', (event) => {
    const pin = event.target.closest('.micro-pin');
    if (pin) {
      setPanelState(true, !panelPinned);
      return;
    }
    if (event.target.closest('.micro-marker')) {
      sendPerf('marker');
      return;
    }
    if (event.target.closest('.micro-logs')) sendPerf('open-logs');
  });

  // 外壳其它浮层打开时让位；点击面板与按钮之外时关闭未固定的面板。
  new MutationObserver(() => {
    if (panelOpen && (body.dataset.hubPinned === 'true' || body.dataset.settingsPinned === 'true')) {
      setPanelState(false, false);
    }
  }).observe(body, { attributes: true, attributeFilter: ['data-hub-pinned', 'data-settings-pinned'] });

  document.addEventListener('click', (event) => {
    if (panelOpen && !panelPinned && !panel.contains(event.target) && !perfButton.contains(event.target)) {
      setPanelState(false, false);
    }
    if (tabMenuOpen() && !tabMenu.contains(event.target)) {
      hideTabMenu();
      syncOverlay();
    }
  });

  document.addEventListener('contextmenu', (event) => {
    if (tabMenuOpen() && !tabMenu.contains(event.target) && !tabs.contains(event.target)) {
      hideTabMenu();
      syncOverlay();
    }
  });

  // 供 app.js 的 syncOverlayState / hideFlyouts 调用。
  window.__microOverlayState = (fallback) => {
    if (tabMenuOpen()) return 'menu';
    if (panelOpen) return panelPinned ? 'settings-pinned' : 'settings';
    return fallback;
  };

  window.__microClose = () => {
    hideTabMenu();
    if (panelOpen) setPanelState(false, false);
  };

  // 需要浮在网页上方、又不属于 app.js 已知浮层的矩形（提示条）。
  window.__microExtraRects = () => {
    const rect = toastRect();
    return rect ? [rect] : [];
  };

  // 缩放行的“全屏”按钮：先收起菜单，再切换全屏。
  const zoomExpand = document.querySelector('.zoom-expand');
  if (zoomExpand) {
    zoomExpand.addEventListener('click', (event) => {
      event.stopPropagation();
      if (prototypeApi.hideFlyouts) prototypeApi.hideFlyouts();
      post({ scope: 'window', action: 'toggle-fullscreen' });
    });
  }

  renderPerf();

  if (webview) {
    webview.addEventListener('message', (event) => {
      const message = event.data || {};
      if (message.type === 'shell-ready') {
        if (message.version) perf.version = message.version;
        renderPerf();
        hideSplash();
      } else if (message.type === 'micro-state') {
        Object.assign(perf, message.state || {});
        renderPerf();
      } else if (message.type === 'toast') {
        showToast(String(message.text || ''));
      } else if (message.type === 'tab-state') {
        perf.page = message.url || '';
        renderPerf();
      } else if (message.type === 'new-tab') {
        // 宿主的 Ctrl+T：标签顺序由外壳自己管，所以统一经由外壳创建。
        document.querySelector('.new-tab').click();
      } else if (message.type === 'close-active-tab') {
        // 宿主的 Ctrl+W
        const active = document.querySelector('.tab.active');
        if (active && prototypeApi.closeTabById) prototypeApi.closeTabById(active.dataset.tabId);
      } else if (message.type === 'tab-closed') {
        // 宿主主动关闭了标签页（例如页面自己调用 window.close()）：移除标签元素，必要时切到相邻标签页。
        const all = prototypeApi.getTabElements ? prototypeApi.getTabElements() : [];
        const target = all.find((candidate) => candidate.dataset.tabId === message.tabId);
        if (target) {
          const wasActive = target.classList.contains('active');
          const index = all.indexOf(target);
          target.remove();
          if (wasActive) {
            const remaining = prototypeApi.getTabElements ? prototypeApi.getTabElements() : [];
            const next = remaining[Math.min(index, remaining.length - 1)];
            if (next) next.querySelector('.tab-main').click();
          }
        }
      } else if (message.type === 'cycle-tab') {
        // 宿主的 Ctrl+Tab / Ctrl+Shift+Tab：按标签栏里的视觉顺序切换。
        const all = prototypeApi.getTabElements ? prototypeApi.getTabElements() : [];
        if (!all.length) return;
        const index = all.findIndex((candidate) => candidate.classList.contains('active'));
        const next = all[(index + (message.direction < 0 ? -1 : 1) + all.length) % all.length];
        if (next) next.querySelector('.tab-main').click();
      }
    });
  }
})();
