/*
 * 星舰微端 · 页面采集探针 v0.1
 *
 * 只做三件事：
 *  1. 记录长任务、掉帧、DOM 突变热点（不记录输出正文，只记录标签/类名/长度/类型）
 *  2. 提供可折叠 HUD，支持 Ctrl+Shift+L 标记卡顿、Ctrl+Shift+P 显隐 HUD
 *  3. 通过 chrome.webview 把数据写给本机微端宿主（日志仅落本机）
 *
 * 该脚本通过 WebView2 AddScriptToExecuteOnDocumentCreated 注入到每个文档/帧。
 * 必须保持幂等、低侵入，任何异常都不能影响原页面。
 */
(() => {
  'use strict';

  if (window.__starshipPerf) return;

  const ALLOWED_PERF_HOST = '172.1.0.112:5678';

  function isWorkflowUrl(url) {
    try {
      const parsed = new URL(url);
      if (parsed.host !== ALLOWED_PERF_HOST) return false;
      const hash = parsed.hash || '';
      return hash.indexOf('/wujie/') >= 0 ||
        hash.indexOf('workflowMarket') >= 0 ||
        hash.indexOf('workflowConfig') >= 0 ||
        hash.indexOf('toolCenter') >= 0;
    } catch (e) {
      return false;
    }
  }

  const PERF_HOST_OK = (() => {
    try {
      if (location.host === ALLOWED_PERF_HOST && isWorkflowUrl(location.href)) return true;
    } catch (e) { /* ignore */ }
    try {
      if (location.protocol === 'about:' || location.protocol === 'blob:') {
        try { if (isWorkflowUrl(top.location.href)) return true; } catch (e) { /* ignore */ }
        try {
          if (document.referrer && isWorkflowUrl(document.referrer)) return true;
        } catch (e) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
    return false;
  })();
  if (!PERF_HOST_OK) return;

  const VERSION = '0.20.4';
  const IS_TOP = (() => {
    try { return window.top === window; } catch (e) { return false; }
  })();
  const FRAME_URL = (() => {
    try { return String(location.href); } catch (e) { return ''; }
  })();
  const now = () => (window.performance && performance.now ? performance.now() : Date.now());

  const state = {
    recording: false,
    hudVisible: false,
    hudCollapsed: false,
    turbo: true,
    profileActive: false,
    canvasActive: false,
    coalesceCssVars: true,
    fixRunHeaderClick: true,
    startedAt: Date.now(),
    longTasks: 0,
    lastLongTaskMs: 0,
    lastLongTaskAt: 0,
    fps: 0,
    agg: { added: 0, removed: 0, chars: 0, charData: 0, bigElements: 0, startedAt: now() }
  };

  const turboConfig = {
    textModeThreshold: 0,
    aceVirtualThreshold: 100000
  };

  const turboStats = {
    roPatched: false,
    roCallbacks: 0,
    roEntries: 0,
    roFlushes: 0,
    roDelayed: 0,
    gscHits: 0,
    gscMisses: 0,
    gscPatched: false,
    gcsHits: 0,
    gcsMisses: 0,
    gpvHits: 0,
    gpvMisses: 0,
    canvasScalePatched: false,
    canvasScaleHandlers: 0,
    canvasScaleLookups: 0,
    canvasBusPatched: false,
    frameRealmsPatched: 0,
    frameRealmsLogged: false,
    vueApps: 0,
    vueVisited: 0,
    vueScanMs: 0,
    editors: 0,
    switched: 0,
    graphPatched: false,
    graphHistoryDisabled: 0,
    autosaveSkips: 0,
    cssVarCoalesced: 0,
    aceVirtualEditors: 0,
    viewerButtons: 0
  };

  const editorRegistry = new Set();
  const vueAppRoots = new Set();
  const knownGraphs = new Set();

  const hudAgg = { charsWindow: 0, longTasks: 0, lastLongTask: 0 };
  const offenders = new Map();
  const textLens = new WeakMap();
  const observedRoots = new Set();

  let observer = null;
  let hud = null;
  let hudRefs = null;
  let lastBigAt = 0;
  let lastJankAt = 0;
  let lastNodeCount = -1;
  let lastNodeCountAt = 0;
  let hudFlashUntil = 0;
  let hudFlashText = '';

  /* ------------------------------------------------------------------ */
  /* 与宿主通信                                                          */
  /* ------------------------------------------------------------------ */

  function postToHost(payload) {
    try {
      const bridge = window.chrome && window.chrome.webview;
      if (bridge && typeof bridge.postMessage === 'function') {
        bridge.postMessage(payload);
        return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  function absorbForHud(payload) {
    if (!payload || typeof payload !== 'object') return;
    if (payload.type === 'mutation') {
      hudAgg.charsWindow += Number(payload.chars) || 0;
    } else if (payload.type === 'bigtext') {
      hudAgg.charsWindow += Number(payload.len) || 0;
    } else if (payload.type === 'longtask') {
      hudAgg.longTasks += 1;
      hudAgg.lastLongTask = Math.max(hudAgg.lastLongTask, Number(payload.ms) || 0);
    }
  }

  function send(type, data) {
    const payload = Object.assign({
      __starshipPerf: true,
      v: VERSION,
      type,
      ts: Date.now(),
      frameUrl: FRAME_URL,
      top: IS_TOP
    }, data || {});

    if (IS_TOP) {
      postToHost(payload);
      absorbForHud(payload);
      return;
    }

    // 子帧里的 chrome.webview 在 wujie 沙箱中可能“假成功”，统一走顶层转发
    try {
      window.top.postMessage({ __starshipPerfRelay: payload }, '*');
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ */
  /* 长任务 / 帧率                                                       */
  /* ------------------------------------------------------------------ */

  try {
    const longTaskObserver = new PerformanceObserver((list) => {
      if (!state.recording) return;
      for (const entry of list.getEntries()) {
        const ms = Math.round(entry.duration || 0);
        if (ms >= 50) {
          state.longTasks += 1;
          state.lastLongTaskMs = ms;
          state.lastLongTaskAt = Date.now();
        }
        if (ms >= 120) {
          send('longtask', {
            ms,
            start: Math.round(entry.startTime || 0),
            name: entry.name || 'longtask',
            containerType: entry.containerType || '',
            containerSrc: entry.containerSrc ? String(entry.containerSrc).slice(0, 140) : ''
          });
        }
      }
    });
    longTaskObserver.observe({ entryTypes: ['longtask'] });
  } catch (e) { /* 浏览器不支持时忽略 */ }

  try {
    const loafObserver = new PerformanceObserver((list) => {
      if (!state.recording) return;
      for (const entry of list.getEntries()) {
        if (!(entry.duration >= 100)) continue;
        const scripts = [];
        try {
          const items = (entry.scripts || []).slice(0, 4);
          for (const item of items) {
            scripts.push({
              invoker: item.invoker || '',
              fn: item.sourceFunctionName || '',
              src: item.sourceURL ? String(item.sourceURL).slice(-100) : '',
              dur: Math.round(item.duration || 0)
            });
          }
        } catch (e) { /* ignore */ }
        send('loaf', {
          duration: Math.round(entry.duration || 0),
          blocking: Math.round(entry.blockingDuration || 0),
          renderStart: Math.round(entry.renderStart || 0),
          styleLayoutStart: Math.round(entry.styleAndLayoutStart || 0),
          scripts
        });
      }
    });
    loafObserver.observe({ type: 'long-animation-frame', buffered: true });
  } catch (e) { /* ignore */ }

  let frames = 0;
  let fpsWindowStart = now();
  let worstGap = 0;
  let lastFrame = now();
  let lastFpsPost = 0;

  function rafLoop(timestamp) {
    const gap = timestamp - lastFrame;
    lastFrame = timestamp;
    if (gap > worstGap) worstGap = gap;

    if (gap > 200 && state.recording && IS_TOP && Date.now() - lastJankAt > 500) {
      lastJankAt = Date.now();
      send('jank', { gap: Math.round(gap), fps: state.fps });
    }

    frames += 1;
    if (timestamp - fpsWindowStart >= 1000) {
      const elapsed = timestamp - fpsWindowStart;
      state.fps = Math.max(0, Math.round(frames * 1000 / elapsed));
      if (IS_TOP && state.recording && timestamp - lastFpsPost >= 2000) {
        lastFpsPost = timestamp;
        send('fps', { fps: state.fps, worstGap: Math.round(worstGap) });
      }
      frames = 0;
      fpsWindowStart = timestamp;
      worstGap = 0;
    }
    requestAnimationFrame(rafLoop);
  }

  try { requestAnimationFrame(rafLoop); } catch (e) { /* ignore */ }

  /* ------------------------------------------------------------------ */
  /* DOM 突变采集（含 Shadow DOM，不采集正文）                            */
  /* ------------------------------------------------------------------ */

  function isNoiseElement(element) {
    let current = element;
    for (let depth = 0; current && depth < 4; depth += 1, current = current.parentElement) {
      if (!current || current.nodeType !== 1) break;
      const tag = current.tagName;
      if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'HEAD' || tag === 'LINK' ||
          tag === 'META' || tag === 'TITLE' || tag === 'NOSCRIPT') {
        return true;
      }
      if (current.id === '__starship_perf_host') return true;
    }
    return false;
  }

  function isNoiseTarget(node) {
    if (!node) return false;
    if (node.nodeType === 3) return isNoiseElement(node.parentElement);
    return isNoiseElement(node);
  }

  function sigOf(node) {
    let current = node && node.nodeType === 1 ? node : (node && node.parentElement ? node.parentElement : null);
    const parts = [];
    for (let depth = 0; current && depth < 4; depth += 1, current = current.parentElement) {
      let tag = current.tagName ? current.tagName.toLowerCase() : '?';
      if (current.id) tag += '#' + String(current.id).slice(0, 24);
      const cls = typeof current.className === 'string' ? current.className : '';
      if (cls) {
        const tokens = cls.trim().split(/\s+/).slice(0, 3).filter(Boolean);
        if (tokens.length) tag += '.' + tokens.join('.').slice(0, 60);
      }
      parts.unshift(tag.slice(0, 80));
    }
    return parts.join('>').slice(0, 240);
  }

  function kindOfText(value) {
    if (!value) return 'empty';
    const code = value.charCodeAt(0);
    if (code === 123) return 'json-object';
    if (code === 91) return 'json-array';
    if (code === 60) return 'html';
    return 'text';
  }

  function bump(signature, chars, kind) {
    let item = offenders.get(signature);
    if (!item) {
      if (offenders.size >= 400) return;
      item = { sig: signature, chars: 0, count: 0, max: 0, kind: kind || '' };
      offenders.set(signature, item);
    }
    item.chars += Number(chars) || 0;
    item.count += 1;
    if ((Number(chars) || 0) > item.max) {
      item.max = Number(chars) || 0;
      if (kind) item.kind = kind;
    }
  }

  function noteBigText(len, delta, kind, signature) {
    if (Date.now() - lastBigAt < 1000) return;
    lastBigAt = Date.now();
    send('bigtext', { len, delta, kind, sig: signature });
  }

  function noteTextNode(node, parent) {
    const value = node && node.nodeValue;
    if (!value || !value.length) return;
    if (isNoiseElement(parent || node.parentElement)) return;

    const len = value.length;
    const kind = kindOfText(value);
    const signature = sigOf(parent || node.parentElement);
    state.agg.chars += len;
    bump(signature, len, kind);
    if (len > 50000) noteBigText(len, len, kind, signature);
  }

  function noteCharacterData(target) {
    const value = target && target.nodeValue;
    if (!value || !value.length) return;
    if (isNoiseElement(target.parentElement)) return;

    const len = value.length;
    const previous = textLens.get(target);
    textLens.set(target, len);

    let delta;
    if (previous === undefined) {
      delta = len;
    } else if (len > previous) {
      delta = len - previous;
    } else {
      return;
    }

    state.agg.charData += 1;
    state.agg.chars += delta;
    const kind = kindOfText(value);
    const signature = sigOf(target.parentElement);
    bump(signature, delta, kind);
    if (delta > 50000) noteBigText(len, delta, kind, signature);
  }

  function onMutations(records) {
    if (!state.recording) return;
    const agg = state.agg;

    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      if (isNoiseTarget(record.target)) continue;

      if (record.type === 'childList') {
        const added = record.addedNodes;
        for (let j = 0; j < added.length; j += 1) {
          const node = added[j];
          if (node.nodeType === 3) {
            agg.added += 1;
            noteTextNode(node, node.parentElement);
          } else if (node.nodeType === 1) {
            agg.added += 1;
            if (isNoiseElement(node)) continue;
            if (node.shadowRoot) observeRoot(node.shadowRoot);
            try {
              if (node.matches && node.matches('.json-editor-vue,.jsoneditor,.run-editor')) {
                scheduleVueScan(80);
              } else if (node.childElementCount < 1200 && node.querySelector &&
                         node.querySelector('.json-editor-vue')) {
                scheduleVueScan(80);
              }
            } catch (e) { /* ignore */ }
            const first = node.firstChild;
            if (node.childElementCount === 0 && first && first.nodeType === 3) {
              noteTextNode(first, node);
            } else if (node.childElementCount > 100) {
              agg.bigElements += 1;
              bump(sigOf(node), 0, 'element');
            }
          }
        }
        agg.removed += record.removedNodes.length;
      } else if (record.type === 'characterData') {
        noteCharacterData(record.target);
      }
    }
  }

  function observeRoot(root) {
    if (!root || observedRoots.has(root)) return;
    if (root.host && root.host.id === '__starship_perf_host') return;

    // 极速模式：样式隔离与 Vue 组件发现不依赖“采集中”开关
    ensureTurboCss(root);
    scheduleVueScan(150);

    if (!state.recording) return;

    if (!observer) {
      try { observer = new MutationObserver(onMutations); } catch (e) { observer = null; return; }
    }
    try {
      observer.observe(root, { childList: true, subtree: true, characterData: true });
      observedRoots.add(root);
    } catch (e) { /* ignore */ }
  }

  function scanShadowRoots(root, depth) {
    if (!root || depth > 4) return;
    try {
      const all = root.querySelectorAll ? root.querySelectorAll('*') : [];
      const limit = Math.min(all.length, 20000);
      for (let i = 0; i < limit; i += 1) {
        const element = all[i];
        if (element.shadowRoot) {
          observeRoot(element.shadowRoot);
          scanShadowRoots(element.shadowRoot, depth + 1);
        }
      }
    } catch (e) { /* ignore */ }
  }

  function startObserver() {
    if (!state.recording || !document.documentElement) return;
    observeRoot(document.documentElement);
    scanShadowRoots(document.documentElement, 0);
  }

  function stopObserver() {
    try { if (observer) observer.disconnect(); } catch (e) { /* ignore */ }
    observer = null;
    observedRoots.clear();
  }

  // 早于业务代码挂钩 attachShadow，确保 wujie 等微前端的 Shadow DOM 也能被观察
  try {
    const proto = Element.prototype;
    const original = proto.attachShadow;
    if (typeof original === 'function' && !original.__starshipPerfPatched) {
      const patched = function (init) {
        const root = original.call(this, init);
        try {
          if (state.recording && (!this || this.id !== '__starship_perf_host')) {
            observeRoot(root);
            scanShadowRoots(root, 0);
          }
        } catch (e) { /* ignore */ }
        return root;
      };
      patched.__starshipPerfPatched = true;
      proto.attachShadow = patched;
    }
  } catch (e) { /* ignore */ }

  /* ------------------------------------------------------------------ */
  /* 极速模式：降低布局抖动 + 大 JSON 树自动降级                           */
  /* ------------------------------------------------------------------ */

  const TURBO_CSS = [
    '.node-tag-row,.node-tag-row__list{contain:layout style;}',
    '.json-editor-vue,.jsoneditor,.run-editor{contain:layout style;}',
    '.canvasNode{contain:layout style;box-shadow:none!important;transition:none!important;animation:none!important;}',
    '.canvasNode *{transition:none!important;animation:none!important;}',
    '.starship-canvas-active .canvasNode{box-shadow:none!important;transition:none!important;}',
    '.run-editor,.json-editor-vue{max-height:340px;overflow:auto;}',
    '.jsoneditor-mode-text .jsoneditor-text{max-height:280px;overflow:auto;}',
    '.jsoneditor-mode-text .jsoneditor-menu,.jsoneditor-mode-text .jsoneditor-statusbar{display:none!important;}',
  ].join('\n');

  let lastVueScanKey = '';
  let vueScanScheduled = false;
  let editorScanRetries = 0;
  const turboStyles = [];

  function installSessionPersistence() {
    if (!IS_TOP) return;
    const PREFIX = '__starship_ss_';
    try {
      const proto = window.Storage && Storage.prototype;
      if (!proto || proto.__starshipPerfSessionPatched) return;

      const storedKeys = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.indexOf(PREFIX) === 0) storedKeys.push(key);
      }

      let restored = 0;
      for (const storedKey of storedKeys) {
        try {
          const sessionKey = storedKey.slice(PREFIX.length);
          if (sessionStorage.getItem(sessionKey) === null) {
            sessionStorage.setItem(sessionKey, localStorage.getItem(storedKey));
            restored += 1;
          }
        } catch (e) { /* ignore */ }
      }

      const originalSet = proto.setItem;
      proto.setItem = function (key, value) {
        const result = originalSet.call(this, key, value);
        try {
          if (this === window.sessionStorage) {
            window.localStorage.setItem(PREFIX + key, value);
          }
        } catch (e) { /* ignore */ }
        return result;
      };

      const originalRemove = proto.removeItem;
      proto.removeItem = function (key) {
        const result = originalRemove.call(this, key);
        try {
          if (this === window.sessionStorage) {
            window.localStorage.removeItem(PREFIX + key);
          }
        } catch (e) { /* ignore */ }
        return result;
      };

      const originalClear = proto.clear;
      proto.clear = function () {
        const result = originalClear.call(this);
        try {
          if (this === window.sessionStorage) {
            const mirrored = [];
            for (let i = 0; i < localStorage.length; i += 1) {
              const key = localStorage.key(i);
              if (key && key.indexOf(PREFIX) === 0) mirrored.push(key);
            }
            for (const key of mirrored) localStorage.removeItem(key);
          }
        } catch (e) { /* ignore */ }
        return result;
      };

      proto.__starshipPerfSessionPatched = true;
      send('session-mirror', { restored, stored: storedKeys.length });
    } catch (e) {
      send('turbo-error', { where: 'session-mirror', error: String(e).slice(0, 160) });
    }
  }

  function ensureTurboCss(root) {
    if (!state.turbo || !root) return;
    try {
      const target = root === document.documentElement
        ? (document.head || document.documentElement)
        : root;
      if (!target || !target.querySelector) return;
      if (target.querySelector('style[data-starship-turbo]')) return;
      const style = document.createElement('style');
      style.setAttribute('data-starship-turbo', '1');
      style.textContent = TURBO_CSS;
      target.appendChild(style);
      turboStyles.push(style);
    } catch (e) { /* ignore */ }
  }

  function installResizeObserverThrottle() {
    const NativeRO = window.ResizeObserver;
    if (!NativeRO || NativeRO.__starshipPerfPatched) return;

    function PatchedResizeObserver(callback) {
      const pending = new Map();
      let scheduled = false;
      let native = null;

      const flush = () => {
        scheduled = false;
        if (!pending.size) return;
        const entries = Array.from(pending.values());
        pending.clear();
        turboStats.roFlushes += 1;
        try {
          if (typeof callback === 'function') callback(entries, native);
        } catch (e) { /* ignore */ }
      };

      const schedule = () => {
        if (scheduled) return;
        scheduled = true;

        let nodeTagOnly = pending.size > 0;
        if (nodeTagOnly) {
          for (const target of pending.keys()) {
            try {
              if (!(target && target.closest && target.closest('.node-tag-row'))) {
                nodeTagOnly = false;
                break;
              }
            } catch (e) {
              nodeTagOnly = false;
              break;
            }
          }
        }

        const run = () => {
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(flush);
          } else {
            flush();
          }
        };

        if (nodeTagOnly) {
          turboStats.roDelayed += 1;
          setTimeout(run, 70);
        } else if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(flush);
        } else {
          setTimeout(flush, 16);
        }
      };

      native = new NativeRO((entries) => {
        turboStats.roCallbacks += 1;
        turboStats.roEntries += entries.length;
        for (let i = 0; i < entries.length; i += 1) {
          pending.set(entries[i].target, entries[i]);
        }
        if (pending.size) schedule();
      });

      return native;
    }

    PatchedResizeObserver.prototype = NativeRO.prototype;
    PatchedResizeObserver.__starshipPerfPatched = true;
    window.ResizeObserver = PatchedResizeObserver;
    turboStats.roPatched = true;
  }

  function installComputedStyleCache() {
    const nativeGCS = window.getComputedStyle;
    if (typeof nativeGCS !== 'function' || nativeGCS.__starshipPerfPatched) return;

    const styleCache = new WeakMap();
    const gpvCache = new WeakMap();

    const wrappedGCS = function (element, pseudoElement) {
      if (!element || pseudoElement) return nativeGCS.call(window, element, pseudoElement);
      let style = styleCache.get(element);
      if (style) {
        turboStats.gcsHits += 1;
        return style;
      }
      style = nativeGCS.call(window, element);
      styleCache.set(element, style);
      turboStats.gcsMisses += 1;
      return style;
    };
    wrappedGCS.__starshipPerfPatched = true;
    window.getComputedStyle = wrappedGCS;

    try {
      const proto = window.CSSStyleDeclaration && CSSStyleDeclaration.prototype;
      const nativeGPV = proto && proto.getPropertyValue;
      if (nativeGPV && !nativeGPV.__starshipPerfPatched) {
        const wrappedGPV = function (property) {
          if (typeof property === 'string' && property.length > 2 &&
              property.charCodeAt(0) === 45 && property.charCodeAt(1) === 45) {
            let cache = gpvCache.get(this);
            if (!cache) {
              cache = new Map();
              gpvCache.set(this, cache);
            }
            const time = performance.now();
            const hit = cache.get(property);
            if (hit && time - hit.time < 8) {
              turboStats.gpvHits += 1;
              return hit.value;
            }
            const value = nativeGPV.call(this, property);
            cache.set(property, { time, value });
            turboStats.gpvMisses += 1;
            return value;
          }
          return nativeGPV.call(this, property);
        };
        wrappedGPV.__starshipPerfPatched = true;
        proto.getPropertyValue = wrappedGPV;
      }
    } catch (e) { /* ignore */ }
  }

function patchScreenCtmForRealm(win) {
    if (!win) return 0;
    const prototypes = [];
    try { if (win.SVGGraphicsElement) prototypes.push(win.SVGGraphicsElement.prototype); } catch (e) { /* ignore */ }
    try { if (win.SVGSVGElement) prototypes.push(win.SVGSVGElement.prototype); } catch (e) { /* ignore */ }
    try { if (win.SVGElement) prototypes.push(win.SVGElement.prototype); } catch (e) { /* ignore */ }

    let patched = 0;
    for (const proto of prototypes) {
      try {
        const native = proto && proto.getScreenCTM;
        if (typeof native !== 'function' || native.__starshipPerfPatched) continue;

        const cache = new WeakMap();
        const wrapped = function () {
          const time = performance.now();
          const hit = cache.get(this);
          if (hit && time - hit.time < 8) {
            turboStats.gscHits += 1;
            return hit.matrix;
          }
          const matrix = native.call(this);
          cache.set(this, { time, matrix });
          turboStats.gscMisses += 1;
          return matrix;
        };
        wrapped.__starshipPerfPatched = true;
        proto.getScreenCTM = wrapped;
        turboStats.gscPatched = true;
        patched += 1;
      } catch (e) { /* ignore */ }
    }
    return patched;
  }

  function installScreenCtmCache() {
    patchScreenCtmForRealm(window);
  }

  function findVueAppRoots() {
    const found = new Set();
    const add = (root) => {
      try {
        const apps = root.querySelectorAll ? root.querySelectorAll('#app') : [];
        for (let i = 0; i < apps.length; i += 1) {
          if (apps[i].__vue_app__) found.add(apps[i]);
        }
      } catch (e) { /* ignore */ }
    };

    add(document);
    try {
      const hosts = document.querySelectorAll('wujie-app');
      for (let i = 0; i < hosts.length; i += 1) {
        if (hosts[i].shadowRoot) add(hosts[i].shadowRoot);
      }
    } catch (e) { /* ignore */ }
    for (const root of observedRoots) add(root);

    for (const element of Array.from(vueAppRoots)) {
      try {
        if (!element.isConnected) vueAppRoots.delete(element);
      } catch (e) { /* ignore */ }
    }
    for (const element of found) vueAppRoots.add(element);
    return Array.from(vueAppRoots);
  }


  function applyCanvasActiveToGraphs(active) {
    for (const graph of knownGraphs) {
      try {
        if (active && !graph.__starshipHistoryDisabled && typeof graph.disableHistory === 'function') {
          graph.disableHistory();
          graph.__starshipHistoryDisabled = true;
          turboStats.graphHistoryDisabled += 1;
          send('graph-history', { disabled: true });
        } else if (!active && graph.__starshipHistoryDisabled && typeof graph.enableHistory === 'function') {
          graph.enableHistory();
          graph.__starshipHistoryDisabled = false;
          send('graph-history', { disabled: false });
        }
      } catch (e) { /* ignore */ }
    }
  }

  function patchGraph(graph, hint) {
    if (!graph || graph.__starshipPerfGraphPatched) return;
    graph.__starshipPerfGraphPatched = true;
    knownGraphs.add(graph);
    turboStats.graphPatched = true;
    send('graph-patched', { hint: String(hint || '').slice(0, 80) });
    if (state.canvasActive) applyCanvasActiveToGraphs(true);
  }

  function inspectInstanceForGraph(instance) {
    const check = (value, hint) => {
      if (!value || typeof value !== 'object') return;
      let target = value;
      try {
        if (target.value && typeof target.value === 'object') target = target.value;
      } catch (e) { /* ignore */ }
      if (!target || typeof target !== 'object') return;
      try {
        if (typeof target.getNodes === 'function' &&
            typeof target.toJSON === 'function' &&
            (typeof target.isHistoryEnabled === 'function' || typeof target.disableHistory === 'function')) {
          patchGraph(target, hint);
        }
      } catch (e) { /* ignore */ }
    };

    const sources = [];
    try { if (instance.setupState) sources.push(instance.setupState); } catch (e) { /* ignore */ }
    try { if (instance.proxy) sources.push(instance.proxy); } catch (e) { /* ignore */ }
    try { if (instance.ctx) sources.push(instance.ctx); } catch (e) { /* ignore */ }
    try { if (instance.provides) sources.push(instance.provides); } catch (e) { /* ignore */ }
    try { if (instance.appContext && instance.appContext.provides) sources.push(instance.appContext.provides); } catch (e) { /* ignore */ }
    try { if (instance.refs) sources.push(instance.refs); } catch (e) { /* ignore */ }

    for (const source of sources) {
      let keys = [];
      try { keys = Object.keys(source).slice(0, 120); } catch (e) { /* ignore */ }
      for (const key of keys) {
        if (key.indexOf('__') === 0) continue;
        try { check(source[key], key); } catch (e) { /* ignore */ }
      }
    }
  }

  function patchJsonEditorType(type) {
    if (!type || type.__starshipPerfTypePatched) return;
    const methods = type.methods;
    if (!methods || typeof methods.init !== 'function') return;

    type.__starshipPerfTypePatched = true;
    const originalInit = methods.init;
    methods.init = function (...args) {
      try {
        if (this && this.$props && this.$props.currentMode !== 'text') {
          this.$props.currentMode = 'text';
        }
      } catch (e) { /* ignore */ }
      return originalInit.apply(this, args);
    };
    send('turbo', { jsonEditorInitPatched: true });
  }

  function mapEditorDom(editor) {
    if (!editor) return;
    try {
      const frame = editor.frame;
      if (frame && frame.nodeType === 1) {
        frame.__starshipEditor = editor;
        const wrapper = frame.closest ? frame.closest('.run-editor') : null;
        if (wrapper) wrapper.__starshipEditor = editor;
      }
      if (editor.textarea && editor.textarea.nodeType === 1) {
        editor.textarea.__starshipEditor = editor;
        const wrapper = editor.textarea.closest ? editor.textarea.closest('.run-editor') : null;
        if (wrapper) wrapper.__starshipEditor = editor;
      }
      const ace = editor.aceEditor;
      if (ace && ace.container && ace.container.nodeType === 1) {
        ace.container.__starshipEditor = editor;
        const wrapper = ace.container.closest ? ace.container.closest('.run-editor') : null;
        if (wrapper) wrapper.__starshipEditor = editor;
      }
    } catch (e) { /* ignore */ }
  }

  function registerEditor(editor) {
    if (!editor || editorRegistry.has(editor)) return;
    editorRegistry.add(editor);

    mapEditorDom(editor);

    try {
      const methods = ['set', 'update'];
      for (const name of methods) {
        if (typeof editor[name] !== 'function') continue;
        if (editor['__starshipPerf_' + name]) continue;
        const original = editor[name].bind(editor);
        editor[name] = function (...args) {
          const result = original(...args);
          scheduleEditorCheck(editor, 40);
          return result;
        };
        editor['__starshipPerf_' + name] = true;
      }
    } catch (e) { /* ignore */ }

    scheduleEditorCheck(editor, 0);
  }

  function scheduleEditorCheck(editor, delay) {
    if (!state.turbo || !editor) return;
    try {
      const check = editor.__starshipPerfCheck || (editor.__starshipPerfCheck = {
        scheduled: false,
        lastAt: 0,
        lastLen: 0
      });
      if (check.scheduled) return;
      check.scheduled = true;
      setTimeout(() => {
        check.scheduled = false;
        maybeSwitchEditor(editor, check);
      }, delay || 0);
    } catch (e) { /* ignore */ }
  }

  function configureAcePlain(editor) {
    editor.setMode('code');
    const ace = editor.aceEditor;
    if (!ace) return false;

    try {
      ace.setOption('readOnly', true);
      ace.setOption('showGutter', false);
      ace.setOption('highlightActiveLine', false);
      ace.setOption('showPrintMargin', false);
      ace.setOption('useWorker', false);
      ace.setOption('fontSize', '13px');
      if (ace.renderer && ace.renderer.setOption) {
        ace.renderer.setOption('displayIndentGuides', false);
        ace.renderer.setOption('showLineNumbers', false);
      }
      const session = typeof ace.getSession === 'function' ? ace.getSession() : ace.session;
      if (session) {
        if (typeof session.setUseWrapMode === 'function') session.setUseWrapMode(false);
        if (typeof session.setUseWorker === 'function') session.setUseWorker(false);
        try { session.setMode('ace/mode/text'); } catch (e) { /* keep json mode if text mode unavailable */ }
      }
      if (typeof ace.resize === 'function') ace.resize(true);
    } catch (e) { /* ignore */ }

    return true;
  }

  function maybeSwitchEditor(editor, check) {
    if (!state.turbo || !editor) return;
    if (editor.__starshipPerfTextMode || editor.__starshipPerfAceVirtual) return;

    let mode = '';
    try { mode = editor.getMode(); } catch (e) { return; }
    if (mode !== 'tree' && mode !== 'code') return;

    const time = Date.now();
    if (time - check.lastAt < 700) return;
    check.lastAt = time;

    let text = '';
    try { text = editor.getText() || ''; } catch (e) { return; }
    const length = text.length;
    check.lastLen = length;

    // 超大文本：Ace 纯文本虚拟滚动，只渲染可视行，滚动连续
    if (length >= turboConfig.aceVirtualThreshold) {
      try {
        if (configureAcePlain(editor)) {
          mapEditorDom(editor);
          editor.__starshipPerfAceVirtual = true;
          turboStats.aceVirtualEditors += 1;
          turboStats.switched += 1;
          send('json-mode-switch', {
            len: length,
            from: mode,
            to: 'ace-text',
            reason: 'ace-virtual',
            editorClass: ''
          });
          flash('大输出已启用虚拟滚动');
          return;
        }
      } catch (e) {
        send('turbo-error', { where: 'ace-virtual', error: String(e).slice(0, 200) });
      }
    }

    let shouldSwitch = length >= turboConfig.textModeThreshold;
    let reason = 'text-length';

    if (!shouldSwitch && mode === 'code' && length > 20000) {
      try {
        const root = editor.dom && editor.dom.root;
        const lineCount = root && root.querySelectorAll ? root.querySelectorAll('.ace_line').length : 0;
        if (lineCount > 800) {
          shouldSwitch = true;
          reason = 'line-count:' + lineCount;
        }
      } catch (e) { /* ignore */ }
    }

    if (!shouldSwitch) return;

    try {
      editor.setMode('text');
      editor.__starshipPerfTextMode = true;
      mapEditorDom(editor);
      turboStats.switched += 1;
      let editorClass = '';
      try {
        editorClass = String(editor.dom && editor.dom.root && editor.dom.root.className || '').slice(0, 120);
      } catch (e) { /* ignore */ }
      send('json-mode-switch', {
        len: length,
        from: mode,
        to: 'text',
        reason,
        editorClass
      });
      flash('大输出已切轻量模式');
    } catch (e) {
      send('turbo-error', { where: 'json-set-mode', error: String(e).slice(0, 200) });
    }
  }

  function scanVueApps() {
    if (!state.turbo) return;
    patchSameOriginFrames();
    const started = performance.now();
    let apps = 0;
    let visited = 0;
    let editors = 0;

    const roots = findVueAppRoots();
    for (const element of roots) {
      let app = null;
      try { app = element.__vue_app__; } catch (e) { continue; }
      const vnode = app && app._container && app._container._vnode;
      if (!vnode) continue;
      apps += 1;

      const stack = [vnode];
      const seen = new Set();
      while (stack.length && visited < 50000) {
        const current = stack.pop();
        if (!current || typeof current !== 'object' || seen.has(current)) continue;
        seen.add(current);
        visited += 1;

        if (current.component) {
          const instance = current.component;
          try { inspectInstanceForGraph(instance); } catch (e) { /* ignore */ }
          try {
            const type = instance.type;
            if (type && (type.name === 'json-editor-vue' || type.__name === 'json-editor-vue')) {
              patchJsonEditorType(type);
            }
          } catch (e) { /* ignore */ }
          let editor = null;
          try { editor = instance.proxy && instance.proxy.editor; } catch (e) { /* ignore */ }
          if (editor && typeof editor.setMode === 'function' && typeof editor.getMode === 'function') {
            editors += 1;
            registerEditor(editor);
            try { patchJsonEditorType(instance.type); } catch (e) { /* ignore */ }
          }
          if (instance.subTree) stack.push(instance.subTree);
        }

        if (Array.isArray(current.children)) {
          for (let i = 0; i < current.children.length; i += 1) stack.push(current.children[i]);
        } else if (current.children && typeof current.children === 'object') {
          stack.push(current.children);
        }
        if (current.suspense && current.suspense.activeBranch) stack.push(current.suspense.activeBranch);
        if (current.ssContent) stack.push(current.ssContent);
        if (current.ssFallback) stack.push(current.ssFallback);
      }
    }

    turboStats.vueApps = apps;
    turboStats.vueVisited = visited;
    turboStats.vueScanMs = Math.round(performance.now() - started);
    turboStats.editors = editorRegistry.size;

    const key = apps + '/' + visited + '/' + editorRegistry.size;
    if (key !== lastVueScanKey) {
      lastVueScanKey = key;
      send('vue-scan', {
        apps,
        visited,
        editors: editorRegistry.size,
        scanMs: turboStats.vueScanMs,
        roots: roots.length
      });
    }

    if (editorRegistry.size === 0) {
      let hasEditorDom = false;
      for (const root of roots) {
        try {
          if (root.querySelector && root.querySelector('.json-editor-vue')) {
            hasEditorDom = true;
            break;
          }
        } catch (e) { /* ignore */ }
      }
      if (hasEditorDom && editorScanRetries < 10) {
        editorScanRetries += 1;
        setTimeout(() => scheduleVueScan(0), 400);
      }
    } else {
      editorScanRetries = 0;
    }
  }

  function scheduleVueScan(delay) {
    if (!state.turbo || vueScanScheduled) return;
    vueScanScheduled = true;
    setTimeout(() => {
      vueScanScheduled = false;
      if (!state.turbo) return;
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(scanVueApps, { timeout: 1200 });
      } else {
        scanVueApps();
      }
    }, delay || 100);
  }

  function patchCanvasScaleArray(array) {
    if (!Array.isArray(array) || array.__starshipPerfScalePatched) return;
    const originalSlice = Array.prototype.slice;
    const dispatchState = { scheduled: false, value: undefined };

    try {
      array.slice = function () {
        return [function (value) {
          dispatchState.value = value;
          if (dispatchState.scheduled) return;
          dispatchState.scheduled = true;
          setTimeout(() => {
            dispatchState.scheduled = false;
            const current = dispatchState.value;
            const handlers = originalSlice.call(array);
            turboStats.canvasScaleHandlers = handlers.length;
            for (let i = 0; i < handlers.length; i += 1) {
              try { handlers[i](current); } catch (e) { /* ignore */ }
            }
          }, 60);
        }];
      };
      array.__starshipPerfScalePatched = true;
      turboStats.canvasScalePatched = true;
      turboStats.canvasScaleHandlers = array.length;
      send('turbo', { canvasScaleThrottled: true, handlers: array.length });
    } catch (e) { /* ignore */ }
  }

  function installCanvasScaleMapGetPatch(win) {
    try {
      const proto = win && win.Map && win.Map.prototype;
      if (!proto || proto.__starshipPerfScaleHooked) return;

      const nativeGet = proto.get;
      const nativeSet = proto.set;

      proto.get = function (key) {
        const value = nativeGet.call(this, key);
        if (key === 'canvas-scale') {
          turboStats.canvasScaleLookups += 1;
          if (Array.isArray(value)) patchCanvasScaleArray(value);
        }
        return value;
      };

      proto.set = function (key, value) {
        const result = nativeSet.call(this, key, value);
        if (key === 'canvas-scale') {
          patchCanvasScaleArray(value);
        }
        return result;
      };

      proto.__starshipPerfScaleHooked = true;
    } catch (e) { /* ignore */ }
  }

  function patchRealmMeasurements(win) {
    if (!win) return 0;
    let patched = 0;

    try {
      const nativeGCS = win.getComputedStyle;
      if (typeof nativeGCS === 'function' && !nativeGCS.__starshipPerfPatched) {
        const styleCache = new WeakMap();
        const gpvCache = new WeakMap();

        const wrappedGCS = function (element, pseudoElement) {
          if (!element || pseudoElement) return nativeGCS.call(win, element, pseudoElement);
          let style = styleCache.get(element);
          if (style) {
            turboStats.gcsHits += 1;
            return style;
          }
          style = nativeGCS.call(win, element);
          styleCache.set(element, style);
          turboStats.gcsMisses += 1;
          return style;
        };
        wrappedGCS.__starshipPerfPatched = true;
        win.getComputedStyle = wrappedGCS;

        const proto = win.CSSStyleDeclaration && win.CSSStyleDeclaration.prototype;
        const nativeGPV = proto && proto.getPropertyValue;
        if (nativeGPV && !nativeGPV.__starshipPerfPatched) {
          const wrappedGPV = function (property) {
            if (typeof property === 'string' && property.length > 2 &&
                property.charCodeAt(0) === 45 && property.charCodeAt(1) === 45) {
              let cache = gpvCache.get(this);
              if (!cache) {
                cache = new Map();
                gpvCache.set(this, cache);
              }
              const time = performance.now();
              const hit = cache.get(property);
              if (hit && time - hit.time < 8) {
                turboStats.gpvHits += 1;
                return hit.value;
              }
              const value = nativeGPV.call(this, property);
              cache.set(property, { time, value });
              turboStats.gpvMisses += 1;
              return value;
            }
            return nativeGPV.call(this, property);
          };
          wrappedGPV.__starshipPerfPatched = true;
          proto.getPropertyValue = wrappedGPV;
        }
        patched += 1;
      }
    } catch (e) { /* ignore */ }

    patched += patchScreenCtmForRealm(win);

    return patched;
  }

  function patchSameOriginFrames() {
    let patched = 0;
    const frames = [];

    try {
      const topFrames = document.querySelectorAll('iframe');
      for (let i = 0; i < topFrames.length; i += 1) frames.push(topFrames[i]);
    } catch (e) { /* ignore */ }
    for (const root of observedRoots) {
      try {
        const nested = root.querySelectorAll ? root.querySelectorAll('iframe') : [];
        for (let i = 0; i < nested.length; i += 1) frames.push(nested[i]);
      } catch (e) { /* ignore */ }
    }

    for (const frame of frames) {
      try {
        const win = frame.contentWindow;
        if (!win || !win.Map) continue;
        installCanvasScaleMapGetPatch(win);
        patchRealmMeasurements(win);
        patched += 1;
      } catch (e) { /* ignore */ }
    }

    if (patched > 0) {
      turboStats.frameRealmsPatched = patched;
      if (!turboStats.frameRealmsLogged) {
        turboStats.frameRealmsLogged = true;
        const sources = [];
        for (const frame of frames) {
          try {
            const source = String(frame.src || '');
            if (source) sources.push(source.slice(0, 120));
          } catch (e) { /* ignore */ }
        }
        send('turbo', { frameRealmsPatched: patched, frameSources: sources.slice(0, 6) });
      }
    }
    return patched;
  }

  function installCanvasScaleThrottle() {
    installCanvasScaleMapGetPatch(window);
    patchRealmMeasurements(window);
    patchSameOriginFrames();
    setInterval(patchSameOriginFrames, 2000);
    send('turbo', { mapGetPatched: true });
  }


  let canvasBusPatched = false;
  let canvasBusAttemptedAt = 0;
  let canvasBusErrorLogged = false;

  function findMittModuleUrl() {
    try {
      const entries = performance.getEntriesByType('resource');
      for (let i = 0; i < entries.length; i += 1) {
        if (/\/mitt-[^/]+\.js(?:[?#]|$)/.test(entries[i].name)) return entries[i].name;
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  function patchCanvasBus() {
    if (!IS_TOP || canvasBusPatched) return;
    const time = Date.now();
    if (time - canvasBusAttemptedAt < 5000) return;
    canvasBusAttemptedAt = time;

    const url = findMittModuleUrl();
    if (!url) return;

    import(url).then((mod) => {
      let bus = null;
      try { bus = mod && mod.e; } catch (e) { /* ignore */ }
      if (!bus) {
        for (const key of Object.keys(mod || {})) {
          const value = mod[key];
          if (value && typeof value.emit === 'function' && typeof value.on === 'function') {
            bus = value;
            break;
          }
        }
      }
      if (!bus || typeof bus.emit !== 'function' || bus.__starshipCanvasBusPatched) return;

      const originalEmit = bus.emit;
      let scheduled = false;
      let lastArgs = [];

      bus.emit = function (...args) {
        if (args[0] !== 'canvas-scale') {
          return originalEmit.apply(this, args);
        }
        lastArgs = args;
        if (scheduled) return;
        scheduled = true;
        setTimeout(() => {
          scheduled = false;
          const current = lastArgs;
          try { originalEmit.apply(bus, current); } catch (e) { /* ignore */ }
        }, 50);
      };

      bus.__starshipCanvasBusPatched = true;
      canvasBusPatched = true;
      turboStats.canvasBusPatched = true;
      send('canvas-bus-patched', { url });
    }).catch((error) => {
      if (canvasBusErrorLogged) return;
      canvasBusErrorLogged = true;
      send('canvas-bus-error', { url, error: String(error).slice(0, 200) });
    });
  }


  function installTimerInstrumentation() {
    const nativeSetTimeout = window.setTimeout;
    if (typeof nativeSetTimeout !== 'function' || nativeSetTimeout.__starshipPerfTimerPatched) return;

    let lastStackAt = 0;

    const wrapped = function (handler, timeout, ...args) {
      if (typeof handler !== 'function') {
        return nativeSetTimeout(handler, timeout, ...args);
      }

      let stack = '';
      if (state.recording && typeof timeout === 'number' && (timeout <= 500 || (timeout >= 900 && timeout <= 1100))) {
        const now = performance.now();
        if (now - lastStackAt >= 50) {
          lastStackAt = now;
          try { stack = new Error().stack || ''; } catch (e) { /* ignore */ }
        }
      }

      const timed = function (...callArgs) {
        const start = performance.now();
        try {
          return handler.apply(this, callArgs);
        } finally {
          const duration = performance.now() - start;
          if (duration >= 40 && state.recording) {
            let source = '';
            try { source = Function.prototype.toString.call(handler).slice(0, 180); } catch (e) { /* ignore */ }
            send('timer-heavy', {
              dur: Math.round(duration),
              timeout: typeof timeout === 'number' ? Math.round(timeout) : -1,
              name: typeof handler.name === 'string' ? handler.name.slice(0, 80) : '',
              stack: stack.slice(0, 1400),
              source
            });
          }
        }
      };

      let handlerSource = '';
      try { handlerSource = Function.prototype.toString.call(handler); } catch (e) { /* ignore */ }

      // 画布 autosave：X6 history:change 触发的 1 秒节流回调。
      // 识别特征：延迟约 1 秒 + 通用 throttle 包装源码/画布调用栈。
      const likelyCanvasAutosave =
        typeof timeout === 'number' &&
        timeout >= 900 && timeout <= 1100 &&
        (stack.indexOf('index-BwoW4Yul.js') >= 0 ||
         handlerSource.indexOf('e.call(o,...arguments)') >= 0);

      if (likelyCanvasAutosave) {
        const defer = function (...callArgs) {
          if (isCanvasActiveAnywhere()) {
            nativeSetTimeout(defer, 250, ...callArgs);
            return;
          }
          const now = performance.now();
          if (now - lastAutosaveRunAt < 5000) {
            turboStats.autosaveSkips += 1;
            return;
          }
          lastAutosaveRunAt = now;
          timed.apply(this, callArgs);
        };
        return nativeSetTimeout(defer, timeout, ...args);
      }

      return nativeSetTimeout(timed, timeout, ...args);
    };

    wrapped.__starshipPerfTimerPatched = true;
    window.setTimeout = wrapped;
  }


  let cssVarFlushTimer = 0;
  let cssVarFlushScheduled = false;
  const cssVarPending = new Map();

  function installCssVariableCoalescing() {
    const proto = window.CSSStyleDeclaration && CSSStyleDeclaration.prototype;
    const native = proto && proto.setProperty;
    if (typeof native !== 'function' || native.__starshipPerfPatched) return;

    const flush = () => {
      cssVarFlushScheduled = false;
      for (const [style, props] of cssVarPending) {
        for (const [property, entry] of props) {
          try { native.call(style, property, entry.value, entry.priority); } catch (e) { /* ignore */ }
        }
      }
      cssVarPending.clear();
    };

    const schedule = () => {
      if (cssVarFlushScheduled) return;
      cssVarFlushScheduled = true;
      cssVarFlushTimer = setTimeout(flush, 80);
    };

    const wrapped = function (property, value, priority) {
      if (state.coalesceCssVars &&
          (property === '--canvas-zoom' || property === '--node-tag-zoom')) {
        let props = cssVarPending.get(this);
        if (!props) {
          props = new Map();
          cssVarPending.set(this, props);
        }
        props.set(property, { value, priority: priority || '' });
        turboStats.cssVarCoalesced += 1;
        schedule();
        return;
      }
      return native.call(this, property, value, priority);
    };

    wrapped.__starshipPerfPatched = true;
    proto.setProperty = wrapped;
  }

  function installRunHeaderClickFix() {
    const handler = (event) => {
      try {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
        let isViewerButton = false;
        let isRunHeader = false;
        for (let i = 0; i < path.length; i += 1) {
          const node = path[i];
          if (!node || !node.classList) continue;
          if (node.classList.contains('starship-output-viewer-btn')) isViewerButton = true;
          if (node.classList.contains('node-run-header')) isRunHeader = true;
        }
        if (isViewerButton) {
          event.stopPropagation();
          return;
        }
        if (state.fixRunHeaderClick && isRunHeader) {
          event.stopPropagation();
          return;
        }
      } catch (e) { /* ignore */ }
    };

    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('mousedown', handler, true);
    document.addEventListener('touchstart', handler, true);
  }

  function setCssVarCoalescing(enabled, silent) {
    state.coalesceCssVars = !!enabled;
    if (IS_TOP) {
      send('css-var-coalesce-state', { enabled: state.coalesceCssVars });
      broadcastCommand({ cmd: 'set-css-var-coalescing', value: state.coalesceCssVars, silent: true });
    } else if (!silent) {
      send('css-var-coalesce-state', { enabled: state.coalesceCssVars });
    }
  }

  function setRunHeaderClickFix(enabled, silent) {
    state.fixRunHeaderClick = !!enabled;
    if (IS_TOP) {
      send('run-header-click-state', { enabled: state.fixRunHeaderClick });
      broadcastCommand({ cmd: 'set-run-header-click-fix', value: state.fixRunHeaderClick, silent: true });
    } else if (!silent) {
      send('run-header-click-state', { enabled: state.fixRunHeaderClick });
    }
  }


  function findEditorForTitle(titleEl) {
    if (!titleEl) return null;

    const containers = [];
    try { if (titleEl.parentElement) containers.push(titleEl.parentElement); } catch (e) { /* ignore */ }
    try { const loop = titleEl.closest && titleEl.closest('.loop-section'); if (loop) containers.push(loop); } catch (e) { /* ignore */ }
    try { const content = titleEl.closest && titleEl.closest('.node-run-content'); if (content) containers.push(content); } catch (e) { /* ignore */ }

    for (const container of containers) {
      const wrappers = container.querySelectorAll ? container.querySelectorAll('.run-editor, .json-editor-vue') : [];
      for (let i = 0; i < wrappers.length; i += 1) {
        const wrapper = wrappers[i];
        if (wrapper.__starshipEditor) return wrapper.__starshipEditor;
        const root = wrapper.querySelector ? wrapper.querySelector('.jsoneditor, .json-editor-vue') : null;
        if (root && root.__starshipEditor) return root.__starshipEditor;
        const frame = wrapper.querySelector ? wrapper.querySelector('.json-editor-vue [class*="jsoneditor"]') : null;
        if (frame && frame.__starshipEditor) return frame.__starshipEditor;
      }
    }

    for (const container of containers) {
      let best = null;
      for (const editor of editorRegistry) {
        let root = null;
        try {
          root = editor.frame ||
            (editor.textarea && editor.textarea.nodeType === 1 ? editor.textarea : null) ||
            (editor.aceEditor && editor.aceEditor.container ? editor.aceEditor.container : null);
        } catch (e) { /* ignore */ }
        if (!root || !root.isConnected) continue;
        if (!container.contains(root)) continue;
        let following = false;
        try {
          following = !!(titleEl.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING);
        } catch (e) { /* ignore */ }
        if (following) return editor;
        if (!best) best = editor;
      }
      if (best) return best;
    }

    return null;
  }

  function openOutputViewer(titleEl, editor) {
    let text = '';
    try { text = editor.getText() || ''; } catch (e) { return; }
    const rawTitle = (titleEl && titleEl.getAttribute('data-starship-title')) || '输出';
    let nodeName = '';
    try {
      const node = titleEl && titleEl.closest ? titleEl.closest('.canvasNode') : null;
      const nodeTitle = node && node.querySelector ? node.querySelector('.title') : null;
      nodeName = nodeTitle ? String(nodeTitle.innerText || '').trim().slice(0, 80) : '';
    } catch (e) { /* ignore */ }

    const payload = {
      __starshipOutputViewer: true,
      type: 'open',
      title: (nodeName ? nodeName + ' · ' : '') + String(rawTitle).slice(0, 80),
      text
    };

    if (!IS_TOP) {
      try { window.top.postMessage({ __starshipOutputViewerRelay: payload }, '*'); return; } catch (e) { /* ignore */ }
    }
    try {
      const bridge = window.chrome && window.chrome.webview;
      if (bridge && typeof bridge.postMessage === 'function') {
        bridge.postMessage(payload);
      }
    } catch (e) { /* ignore */ }
  }

  function ensureViewerButtons(root) {
    if (!root || !root.querySelectorAll) return;
    let titles = [];
    try { titles = root.querySelectorAll('.run-content-title'); } catch (e) { return; }
    const limit = Math.min(titles.length, 200);
    for (let i = 0; i < limit; i += 1) {
      const title = titles[i];
      if (title.__starshipViewerBtn) continue;
      let rawTitle = title.getAttribute('data-starship-title');
      if (!rawTitle) {
        rawTitle = String(title.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);
        try { title.setAttribute('data-starship-title', rawTitle); } catch (e) { /* ignore */ }
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'starship-output-viewer-btn';
      btn.textContent = '大窗口';
      btn.title = '在独立大窗口中查看完整内容';
      btn.addEventListener('pointerdown', (e) => e.stopPropagation(), true);
      btn.addEventListener('mousedown', (e) => e.stopPropagation(), true);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const editor = findEditorForTitle(title);
        if (!editor) {
          send('viewer-click', {
            found: false,
            section: title && title.parentElement && title.parentElement.className
              ? String(title.parentElement.className).slice(0, 100)
              : '',
            editors: editorRegistry.size
          });
          flash('未找到输出编辑器');
          return;
        }
        let chars = 0;
        try { chars = String(editor.getText() || '').length; } catch (e) { /* ignore */ }
        send('viewer-click', { found: true, chars });
        openOutputViewer(title, editor);
      }, true);

      title.appendChild(btn);
      title.__starshipViewerBtn = btn;
      turboStats.viewerButtons += 1;
    }
  }

  function scanViewerButtons() {
    try { ensureViewerButtons(document); } catch (e) { /* ignore */ }
    for (const root of observedRoots) {
      try { ensureViewerButtons(root); } catch (e) { /* ignore */ }
    }
    for (const host of vueAppRoots) {
      try { ensureViewerButtons(host.shadowRoot || host); } catch (e) { /* ignore */ }
    }
  }

  function installTurbo() {
    try { installSessionPersistence(); } catch (e) { /* ignore */ }
    try { installCanvasScaleThrottle(); } catch (e) { /* ignore */ }
    try { installResizeObserverThrottle(); } catch (e) { /* ignore */ }
    try { installComputedStyleCache(); } catch (e) { /* ignore */ }
    try { installScreenCtmCache(); } catch (e) { /* ignore */ }
    try { patchCanvasBus(); } catch (e) { /* ignore */ }
    try { installTimerInstrumentation(); } catch (e) { /* ignore */ }
    try { installCssVariableCoalescing(); } catch (e) { /* ignore */ }
    try { installRunHeaderClickFix(); } catch (e) { /* ignore */ }
    ensureTurboCss(document.documentElement);
    scheduleVueScan(300);
    send('turbo-installed', {
      ro: turboStats.roPatched,
      gsc: turboStats.gscPatched,
      threshold: turboConfig.textModeThreshold
    });
  }

  setInterval(() => {
    if (state.turbo) scheduleVueScan(0);
  }, 4000);

  setInterval(() => {
    if (state.turbo) patchCanvasBus();
  }, 5000);

  setInterval(() => {
    if (state.turbo) scanViewerButtons();
  }, 1500);

  setInterval(() => {
    if (!IS_TOP || !state.turbo) return;
    send('turbo-stats', {
      ro: turboStats.roPatched,
      roCallbacks: turboStats.roCallbacks,
      roEntries: turboStats.roEntries,
      roFlushes: turboStats.roFlushes,
      roDelayed: turboStats.roDelayed,
      gscHits: turboStats.gscHits,
      gscMisses: turboStats.gscMisses,
      gscPatched: turboStats.gscPatched,
      gcsHits: turboStats.gcsHits,
      gcsMisses: turboStats.gcsMisses,
      gpvHits: turboStats.gpvHits,
      gpvMisses: turboStats.gpvMisses,
      canvasScalePatched: turboStats.canvasScalePatched,
      canvasScaleHandlers: turboStats.canvasScaleHandlers,
      canvasScaleLookups: turboStats.canvasScaleLookups,
      canvasBusPatched: turboStats.canvasBusPatched,
      frameRealmsPatched: turboStats.frameRealmsPatched,
      vueApps: turboStats.vueApps,
      vueVisited: turboStats.vueVisited,
      vueScanMs: turboStats.vueScanMs,
      editors: editorRegistry.size,
      switched: turboStats.switched,
      autosaveSkips: turboStats.autosaveSkips,
      cssVarCoalesced: turboStats.cssVarCoalesced,
      aceVirtualEditors: turboStats.aceVirtualEditors,
      viewerButtons: turboStats.viewerButtons,
      graphPatched: turboStats.graphPatched,
      graphHistoryDisabled: turboStats.graphHistoryDisabled
    });
  }, 20000);

  /* ------------------------------------------------------------------ */
  /* 每秒聚合一次突变热点                                                */
  /* ------------------------------------------------------------------ */

  setInterval(() => {
    const agg = state.agg;
    const elapsed = Math.max(1, Math.round(now() - agg.startedAt));
    const hasData = agg.added || agg.removed || agg.chars || agg.charData || agg.bigElements;

    if (state.recording && hasData) {
      const top = Array.from(offenders.values())
        .sort((a, b) => b.chars - a.chars)
        .slice(0, 6);

      send('mutation', {
        windowMs: elapsed,
        added: agg.added,
        removed: agg.removed,
        chars: agg.chars,
        charData: agg.charData,
        bigElements: agg.bigElements,
        top
      });
    }

    state.agg = {
      added: 0,
      removed: 0,
      chars: 0,
      charData: 0,
      bigElements: 0,
      startedAt: now()
    };
    offenders.clear();
  }, 1000);

  /* ------------------------------------------------------------------ */
  /* HUD                                                                */
  /* ------------------------------------------------------------------ */

  const HUD_CSS = `
:host{all:initial}
.card{font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;
color:#e2e8f0;background:rgba(15,23,42,.94);border:1px solid rgba(148,163,184,.35);
border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.35);padding:9px 11px;min-width:250px;user-select:none}
.head{display:flex;align-items:center;gap:7px;font-weight:600;font-size:12px;white-space:nowrap}
.dot{width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 6px #22c55e;flex:none}
.status{margin-left:auto;color:#94a3b8;font-weight:400;font-size:11px}
.head button{margin-left:4px}
.row{display:flex;gap:10px;margin-top:7px;color:#94a3b8;white-space:nowrap}
.row b{color:#f8fafc;font-weight:600}
.sub{margin-top:5px;color:#94a3b8;font-size:11px;white-space:nowrap}
.sub b{color:#f8fafc;font-weight:600}
.flash{height:14px;color:#fbbf24;font-size:11px;line-height:14px;white-space:nowrap}
.actions{display:flex;gap:6px;margin-top:7px}
button{font:inherit;font-size:11px;color:#e2e8f0;background:#1e293b;border:1px solid #334155;
border-radius:6px;padding:4px 8px;cursor:pointer}
button:hover{background:#334155}
.btn-mark{background:#f59e0b;border-color:#fbbf24;color:#111827;font-weight:600}
.btn-mark:hover{background:#fbbf24}
.collapsed{min-width:0;padding:6px 9px}
.collapsed .body{display:none}
.collapsed .status{display:none}
`;

  const HUD_HTML = `
<div class="card">
  <div class="head">
    <span class="dot"></span><span>微端采集</span>
    <span class="status">采集中</span>
    <button class="btn-collapse" title="收起/展开">−</button>
  </div>
  <div class="body">
    <div class="row">
      <span>FPS <b class="v-fps">–</b></span>
      <span>长任务 <b class="v-lt">0</b></span>
      <span>堆 <b class="v-heap">–</b></span>
      <span>DOM <b class="v-nodes">–</b></span>
    </div>
    <div class="sub">突变 +<b class="v-chars">0</b> 字符/s · 最近长任务 <b class="v-last">–</b></div>
    <div class="flash"></div>
    <div class="actions">
      <button class="btn-mark">标记卡顿</button>
      <button class="btn-rec">暂停采集</button>
    </div>
  </div>
</div>`;

  function bindHudEvents() {
    if (!hudRefs) return;
    hudRefs.markBtn.onclick = () => mark('hud-button');
    hudRefs.recBtn.onclick = () => setRecording(!state.recording, false);
    hudRefs.collapseBtn.onclick = () => {
      state.hudCollapsed = !state.hudCollapsed;
      applyHudCollapsed();
    };
  }

  function applyHudCollapsed() {
    if (!hudRefs) return;
    try {
      hudRefs.card.classList.toggle('collapsed', !!state.hudCollapsed);
      hudRefs.collapseBtn.textContent = state.hudCollapsed ? '+' : '−';
      localStorage.setItem('__starship_perf_collapsed', state.hudCollapsed ? '1' : '0');
    } catch (e) { /* ignore */ }
  }

  function applyHudVisibility() {
    if (!hud) return;
    hud.style.display = state.hudVisible ? 'block' : 'none';
  }

  function mountHud() {
    if (!IS_TOP || hud) return;
    try {
      const host = document.createElement('div');
      host.id = '__starship_perf_host';
      host.style.cssText = 'all:initial;display:block;position:fixed;right:14px;bottom:14px;z-index:2147483647;';
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<style>' + HUD_CSS + '</style>' + HUD_HTML;

      (document.body || document.documentElement).appendChild(host);
      hud = host;
      hudRefs = {
        card: shadow.querySelector('.card'),
        dot: shadow.querySelector('.dot'),
        status: shadow.querySelector('.status'),
        fps: shadow.querySelector('.v-fps'),
        lt: shadow.querySelector('.v-lt'),
        heap: shadow.querySelector('.v-heap'),
        nodes: shadow.querySelector('.v-nodes'),
        chars: shadow.querySelector('.v-chars'),
        last: shadow.querySelector('.v-last'),
        flash: shadow.querySelector('.flash'),
        markBtn: shadow.querySelector('.btn-mark'),
        recBtn: shadow.querySelector('.btn-rec'),
        collapseBtn: shadow.querySelector('.btn-collapse')
      };

      try {
        state.hudCollapsed = localStorage.getItem('__starship_perf_collapsed') === '1';
      } catch (e) { /* ignore */ }

      applyHudCollapsed();
      applyHudVisibility();
      bindHudEvents();
      hudTick();
    } catch (e) {
      hud = null;
      hudRefs = null;
    }
  }

  function safeNodeCount() {
    try { return document.getElementsByTagName('*').length; } catch (e) { return -1; }
  }

  function hudTick() {
    if (!IS_TOP || !hudRefs) {
      hudAgg.charsWindow = 0;
      return;
    }
    const refs = hudRefs;
    const chars = hudAgg.charsWindow;
    hudAgg.charsWindow = 0;

    refs.fps.textContent = String(state.fps || 0);
    refs.lt.textContent = String(hudAgg.longTasks);
    const memory = window.performance && performance.memory;
    refs.heap.textContent = memory ? Math.round(memory.usedJSHeapSize / 1048576) + 'MB' : '–';

    if (Date.now() - lastNodeCountAt > 3000) {
      lastNodeCount = safeNodeCount();
      lastNodeCountAt = Date.now();
    }
    refs.nodes.textContent = lastNodeCount < 0 ? '–' : String(lastNodeCount);
    refs.chars.textContent = String(chars);

    const last = Math.max(state.lastLongTaskMs, hudAgg.lastLongTask);
    refs.last.textContent = last ? last + 'ms' : '–';

    refs.status.textContent = state.profileActive ? 'CPU采样中' : (state.recording ? '采集中' : '已暂停');
    refs.recBtn.textContent = state.recording ? '暂停采集' : '开始采集';
    refs.dot.style.background = state.profileActive ? '#f59e0b' : (state.recording ? '#22c55e' : '#64748b');
    refs.dot.style.boxShadow = state.recording && !state.profileActive ? '0 0 6px #22c55e' : 'none';

    if (Date.now() < hudFlashUntil) {
      refs.flash.textContent = hudFlashText;
    } else if (refs.flash.textContent) {
      refs.flash.textContent = '';
    }
  }

  setInterval(hudTick, 1000);

  function flash(text) {
    hudFlashText = text;
    hudFlashUntil = Date.now() + 1800;
  }

  function setHud(visible) {
    state.hudVisible = !!visible;
    if (state.hudVisible && !hud) mountHud();
    applyHudVisibility();
  }

  function mark(note) {
    const memory = window.performance && performance.memory;
    const top = Array.from(offenders.values())
      .sort((a, b) => b.chars - a.chars)
      .slice(0, 5);

    send('marker', {
      note: String(note || '').slice(0, 120),
      fps: state.fps,
      longTasks: hudAgg.longTasks,
      lastLongTaskMs: state.lastLongTaskMs || hudAgg.lastLongTask,
      lastLongTaskAgoMs: state.lastLongTaskAt ? Date.now() - state.lastLongTaskAt : -1,
      heap: memory ? {
        heapUsedMB: +(memory.usedJSHeapSize / 1048576).toFixed(1),
        heapTotalMB: +(memory.totalJSHeapSize / 1048576).toFixed(1)
      } : null,
      docNodes: safeNodeCount(),
      shadowRoots: observedRoots.size,
      agg: {
        added: state.agg.added,
        chars: state.agg.chars,
        charData: state.agg.charData,
        top
      },
      turbo: {
        roCallbacks: turboStats.roCallbacks,
        roEntries: turboStats.roEntries,
        roFlushes: turboStats.roFlushes,
        roDelayed: turboStats.roDelayed,
        gscHits: turboStats.gscHits,
        gscMisses: turboStats.gscMisses,
        gscPatched: turboStats.gscPatched,
        gpvHits: turboStats.gpvHits,
        gpvMisses: turboStats.gpvMisses,
        canvasScalePatched: turboStats.canvasScalePatched,
        canvasScaleHandlers: turboStats.canvasScaleHandlers,
        canvasScaleLookups: turboStats.canvasScaleLookups,
        canvasBusPatched: turboStats.canvasBusPatched,
        frameRealmsPatched: turboStats.frameRealmsPatched,
        editors: editorRegistry.size,
        switched: turboStats.switched,
        vueApps: turboStats.vueApps,
        vueScanMs: turboStats.vueScanMs
      }
    });
    flash('已标记');
  }

  /* ------------------------------------------------------------------ */
  /* 采集开关 / 命令                                                     */
  /* ------------------------------------------------------------------ */

  function setRecording(recording, silent) {
    state.recording = !!recording;
    if (state.recording) {
      startObserver();
    } else {
      stopObserver();
    }
    if (IS_TOP) {
      hudTick();
      send('recording', { recording: state.recording, source: 'top' });
      broadcastCommand({ cmd: 'set-recording', value: state.recording, silent: true });
    } else if (!silent) {
      send('recording', { recording: state.recording, source: 'frame' });
    }
  }

  function setTurbo(enabled, silent) {
    state.turbo = !!enabled;
    if (state.turbo) {
      ensureTurboCss(document.documentElement);
      for (const root of observedRoots) ensureTurboCss(root);
      scheduleVueScan(100);
    } else {
      for (const style of turboStyles.splice(0, turboStyles.length)) {
        try { style.remove(); } catch (e) { /* ignore */ }
      }
    }
    if (IS_TOP) {
      send('turbo-state', { turbo: state.turbo });
      broadcastCommand({ cmd: 'set-turbo', value: state.turbo, silent: true });
    } else if (!silent) {
      send('turbo-state', { turbo: state.turbo });
    }
  }

  function broadcastCommand(command) {
    if (!IS_TOP) return;
    for (let i = 0; i < window.frames.length; i += 1) {
      try { window.frames[i].postMessage({ __starshipPerfCmd: command }, '*'); } catch (e) { /* ignore */ }
    }
  }

  function handleCommand(command) {
    if (!command || typeof command !== 'object') return;
    switch (command.cmd) {
      case 'set-recording':
        setRecording(!!command.value, !!command.silent);
        break;
      case 'set-turbo':
        setTurbo(!!command.value, !!command.silent);
        break;
      case 'set-css-var-coalescing':
        setCssVarCoalescing(!!command.value, !!command.silent);
        break;
      case 'set-run-header-click-fix':
        setRunHeaderClickFix(!!command.value, !!command.silent);
        break;
      case 'set-hud':
        if (IS_TOP) setHud(!!command.value);
        break;
      case 'marker':
        if (IS_TOP) mark(command.note || 'host');
        break;
      case 'profile-state':
        state.profileActive = !!command.active;
        if (IS_TOP) hudTick();
        break;
      default:
        break;
    }
  }

  try {
    const bridge = window.chrome && window.chrome.webview;
    if (bridge && typeof bridge.addEventListener === 'function') {
      bridge.addEventListener('message', (event) => {
        const data = event && event.data;
        if (data && typeof data === 'object' && data.cmd) handleCommand(data);
      });
    }
  } catch (e) { /* ignore */ }

  if (IS_TOP) {
    window.addEventListener('message', (event) => {
      const data = event && event.data;
      if (!data || typeof data !== 'object') return;

      if (data.__starshipPerfRelay) {
        try {
          const bridge = window.chrome && window.chrome.webview;
          if (bridge) bridge.postMessage(data.__starshipPerfRelay);
        } catch (e) { /* ignore */ }
        absorbForHud(data.__starshipPerfRelay);
      } else if (data.__starshipPerfHud) {
        absorbForHud(data.__starshipPerfHud);
      } else if (data.__starshipFrameTurboStats) {
        send('frame-turbo-stats', { stats: data.stats });
      } else if (data.__starshipOutputViewerRelay) {
        try {
          const bridge = window.chrome && window.chrome.webview;
          if (bridge) bridge.postMessage(data.__starshipOutputViewerRelay);
        } catch (e) { /* ignore */ }
      } else if (data.__starshipPerfHotkey === 'mark') {
        mark('hotkey-child');
      } else if (data.__starshipPerfHotkey === 'hud') {
        setHud(!state.hudVisible);
      }
    }, false);
  } else {
    window.addEventListener('message', (event) => {
      const data = event && event.data;
      if (data && data.__starshipPerfCmd) handleCommand(data.__starshipPerfCmd);
      if (data && typeof data.__starshipCanvasActive === 'boolean') {
        const changed = state.canvasActive !== data.__starshipCanvasActive;
        state.canvasActive = data.__starshipCanvasActive;
        if (changed) applyCanvasActiveToGraphs(state.canvasActive);
      }
    }, false);
  }

  /* ------------------------------------------------------------------ */
  /* 快捷键                                                             */
  /* ------------------------------------------------------------------ */

  function hotkeyHandler(event) {
    if (!event.ctrlKey || !event.shiftKey) return;
    const key = String(event.key || '').toLowerCase();
    if (key !== 'l' && key !== 'p') return;

    event.preventDefault();
    event.stopPropagation();

    if (IS_TOP) {
      if (key === 'l') mark('hotkey');
      else setHud(!state.hudVisible);
    } else {
      try {
        window.top.postMessage(
          { __starshipPerfHotkey: key === 'l' ? 'mark' : 'hud' },
          '*'
        );
      } catch (e) { /* ignore */ }
    }
  }

  try { document.addEventListener('keydown', hotkeyHandler, true); } catch (e) { /* ignore */ }


  /* ------------------------------------------------------------------ */
  /* 画布交互：样式降载 + 自动采样                                       */
  /* ------------------------------------------------------------------ */

  let canvasDragging = false;
  let lastCanvasSignalAt = 0;
  let canvasActiveTimer = 0;

  function forEachCanvasTarget(callback) {
    callback(document.documentElement);
    for (const root of observedRoots) {
      try {
        const target = root.querySelector ? (root.querySelector('#app') || root.firstElementChild) : null;
        if (target) callback(target);
      } catch (e) { /* ignore */ }
    }
    for (const host of vueAppRoots) {
      try { if (host) callback(host); } catch (e) { /* ignore */ }
    }
  }

  function setCanvasActive(active) {
    const changed = state.canvasActive !== active;
    state.canvasActive = !!active;

    forEachCanvasTarget((el) => {
      try { if (el.classList) el.classList.toggle('starship-canvas-active', active); } catch (e) { /* ignore */ }
    });

    if (!changed) return;
    applyCanvasActiveToGraphs(!!active);
    if (IS_TOP) {
      for (let i = 0; i < window.frames.length; i += 1) {
        try { window.frames[i].postMessage({ __starshipCanvasActive: !!active }, '*'); } catch (e) { /* ignore */ }
      }
    }
  }

  function isCanvasActiveAnywhere() {
    if (state.canvasActive) return true;
    try {
      if (!IS_TOP && top && top.document && top.document.documentElement) {
        return top.document.documentElement.classList.contains('starship-canvas-active');
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  let lastAutosaveRunAt = 0;

  function markCanvasActive(holdMs) {
    setCanvasActive(true);
    clearTimeout(canvasActiveTimer);
    canvasActiveTimer = setTimeout(() => setCanvasActive(false), holdMs || 350);
  }

  function isCanvasEvent(event) {
    try {
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      for (let i = 0; i < path.length; i += 1) {
        const node = path[i];
        if (node && node.classList && (
          node.classList.contains('x6-graph') ||
          node.classList.contains('x6-graph-svg') ||
          node.classList.contains('x6-graph-container')
        )) return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  function signalCanvas(kind) {
    if (!IS_TOP || !state.recording) return;
    const time = Date.now();
    if (time - lastCanvasSignalAt < 8000) return;
    lastCanvasSignalAt = time;
    send('canvas-interaction', { kind, fps: state.fps });
  }

  if (IS_TOP) {
    document.addEventListener('pointerdown', (event) => {
      if (!isCanvasEvent(event)) return;
      canvasDragging = true;
      markCanvasActive(600);
      signalCanvas('pointerdown');
    }, true);

    document.addEventListener('pointermove', () => {
      if (canvasDragging) markCanvasActive(300);
    }, true);

    const endCanvasDrag = () => { canvasDragging = false; };
    document.addEventListener('pointerup', endCanvasDrag, true);
    document.addEventListener('pointercancel', endCanvasDrag, true);

    document.addEventListener('wheel', (event) => {
      if (!isCanvasEvent(event)) return;
      markCanvasActive(450);
      signalCanvas('wheel');
    }, { capture: true, passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                               */
  /* ------------------------------------------------------------------ */

  try {
    installTurbo();
  } catch (e) {
    send('turbo-error', { where: 'install', error: String(e).slice(0, 200) });
  }

  if (document.documentElement) {
    startObserver();
  } else {
    document.addEventListener('readystatechange', () => {
      if (document.documentElement) startObserver();
    }, { once: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    startObserver();
    if (IS_TOP) mountHud();
    scanShadowRoots(document.documentElement, 0);
    send('hello', { reason: 'domcontentloaded', readyState: document.readyState });
  }, { once: true });

  window.addEventListener('load', () => {
    startObserver();
    scanShadowRoots(document.documentElement, 0);
  }, { once: true });

  if (document.readyState !== 'loading') {
    startObserver();
    if (IS_TOP) mountHud();
    scanShadowRoots(document.documentElement, 0);
    send('hello', { reason: 'late-install', readyState: document.readyState });
  } else {
    send('hello', { reason: 'install', readyState: document.readyState });
  }

  window.__starshipPerf = {
    version: VERSION,
    setRecording,
    setTurbo,
    setCssVarCoalescing,
    setRunHeaderClickFix,
    setHud,
    mark,
    scanVueApps,
    turboStats,
    hostCommand: handleCommand,
    getState: () => ({
      recording: state.recording,
      turbo: state.turbo,
      fps: state.fps,
      longTasks: state.longTasks,
      lastLongTaskMs: state.lastLongTaskMs,
      editors: editorRegistry.size,
      switched: turboStats.switched,
      frameUrl: FRAME_URL,
      top: IS_TOP
    })
  };
})();