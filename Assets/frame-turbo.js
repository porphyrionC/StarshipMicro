/*
 * 星舰微端 · 帧级极速补丁
 *
 * 由宿主通过 WebView2 CDP（Runtime.evaluate / Page.addScriptToEvaluateOnNewDocument）
 * 注入到顶层与各子帧执行上下文。只做布局/事件层优化，不读取输出内容。
 * 顶层已有完整探针时直接跳过。
 */
(() => {
  'use strict';

  if (window.__starshipPerf) return;
  if (window.__starshipFrameTurbo) return;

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

  const HOST_OK = (() => {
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
  if (!HOST_OK) return;


  const stats = {
    frameUrl: '',
    mapLookups: 0,
    canvasScalePatched: false,
    canvasScaleHandlers: 0,
    gscHits: 0,
    gscMisses: 0,
    gcsHits: 0,
    gcsMisses: 0,
    roPatched: false
  };

  try { stats.frameUrl = String(location.href); } catch (e) { /* ignore */ }

  function patchCanvasScaleArray(array) {
    if (!Array.isArray(array) || array.__starshipFrameScalePatched) return;
    const originalSlice = Array.prototype.slice;
    const dispatch = { scheduled: false, value: undefined };

    try {
      array.slice = function () {
        return [function (value) {
          dispatch.value = value;
          if (dispatch.scheduled) return;
          dispatch.scheduled = true;
          setTimeout(() => {
            dispatch.scheduled = false;
            const current = dispatch.value;
            const handlers = originalSlice.call(array);
            stats.canvasScaleHandlers = handlers.length;
            for (let i = 0; i < handlers.length; i += 1) {
              try { handlers[i](current); } catch (e) { /* ignore */ }
            }
          }, 60);
        }];
      };
      array.__starshipFrameScalePatched = true;
      stats.canvasScalePatched = true;
      stats.canvasScaleHandlers = array.length;
    } catch (e) { /* ignore */ }
  }

  try {
    const mapProto = window.Map && Map.prototype;
    if (mapProto && !mapProto.__starshipFrameScaleHooked) {
      const nativeGet = mapProto.get;
      const nativeSet = mapProto.set;

      mapProto.get = function (key) {
        const value = nativeGet.call(this, key);
        if (key === 'canvas-scale') {
          stats.mapLookups += 1;
          if (Array.isArray(value)) patchCanvasScaleArray(value);
        }
        return value;
      };

      mapProto.set = function (key, value) {
        const result = nativeSet.call(this, key, value);
        if (key === 'canvas-scale') patchCanvasScaleArray(value);
        return result;
      };

      mapProto.__starshipFrameScaleHooked = true;
    }
  } catch (e) { /* ignore */ }

  try {
    const nativeGCS = window.getComputedStyle;
    if (typeof nativeGCS === 'function' && !nativeGCS.__starshipFramePatched) {
      const styleCache = new WeakMap();
      const valueCache = new WeakMap();

      const wrappedGCS = function (element, pseudoElement) {
        if (!element || pseudoElement) return nativeGCS.call(window, element, pseudoElement);
        let style = styleCache.get(element);
        if (style) {
          stats.gcsHits += 1;
          return style;
        }
        style = nativeGCS.call(window, element);
        styleCache.set(element, style);
        stats.gcsMisses += 1;
        return style;
      };
      wrappedGCS.__starshipFramePatched = true;
      window.getComputedStyle = wrappedGCS;

      const styleProto = window.CSSStyleDeclaration && CSSStyleDeclaration.prototype;
      const nativeGPV = styleProto && styleProto.getPropertyValue;
      if (nativeGPV && !nativeGPV.__starshipFramePatched) {
        const wrappedGPV = function (property) {
          if (typeof property === 'string' && property.length > 2 &&
              property.charCodeAt(0) === 45 && property.charCodeAt(1) === 45) {
            let cache = valueCache.get(this);
            if (!cache) {
              cache = new Map();
              valueCache.set(this, cache);
            }
            const now = performance.now();
            const hit = cache.get(property);
            if (hit && now - hit.time < 8) return hit.value;
            const value = nativeGPV.call(this, property);
            cache.set(property, { time: now, value });
            return value;
          }
          return nativeGPV.call(this, property);
        };
        wrappedGPV.__starshipFramePatched = true;
        styleProto.getPropertyValue = wrappedGPV;
      }
    }
  } catch (e) { /* ignore */ }

  try {
    const prototypes = [];
    if (window.SVGGraphicsElement) prototypes.push(SVGGraphicsElement.prototype);
    if (window.SVGSVGElement) prototypes.push(SVGSVGElement.prototype);
    if (window.SVGElement) prototypes.push(SVGElement.prototype);

    for (const proto of prototypes) {
      const native = proto && proto.getScreenCTM;
      if (typeof native !== 'function' || native.__starshipFramePatched) continue;

      const cache = new WeakMap();
      const wrapped = function () {
        const now = performance.now();
        const hit = cache.get(this);
        if (hit && now - hit.time < 8) {
          stats.gscHits += 1;
          return hit.matrix;
        }
        const matrix = native.call(this);
        cache.set(this, { time: now, matrix });
        stats.gscMisses += 1;
        return matrix;
      };
      wrapped.__starshipFramePatched = true;
      proto.getScreenCTM = wrapped;
    }
  } catch (e) { /* ignore */ }

  try {
    const NativeRO = window.ResizeObserver;
    if (NativeRO && !NativeRO.__starshipFramePatched) {
      function PatchedRO(callback) {
        const pending = new Map();
        let scheduled = false;
        let native = null;

        const flush = () => {
          scheduled = false;
          if (!pending.size) return;
          const entries = Array.from(pending.values());
          pending.clear();
          try {
            if (typeof callback === 'function') callback(entries, native);
          } catch (e) { /* ignore */ }
        };

        native = new NativeRO((entries) => {
          for (let i = 0; i < entries.length; i += 1) {
            pending.set(entries[i].target, entries[i]);
          }
          if (!pending.size || scheduled) return;
          scheduled = true;
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(flush);
          } else {
            setTimeout(flush, 16);
          }
        });

        return native;
      }

      PatchedRO.prototype = NativeRO.prototype;
      PatchedRO.__starshipFramePatched = true;
      window.ResizeObserver = PatchedRO;
      stats.roPatched = true;
    }
  } catch (e) { /* ignore */ }

  window.__starshipFrameTurbo = { version: '0.1', stats };

  setInterval(() => {
    try {
      window.top.postMessage({ __starshipFrameTurboStats: true, stats }, '*');
    } catch (e) { /* ignore */ }
  }, 5000);
})();