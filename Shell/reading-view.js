(function (command) {
  'use strict';

  const overlayId = 'edge-html-reading-view';

  function visible(element) {
    if (!element || !element.getBoundingClientRect) return false;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  }

  function normalizedText(element) {
    return (element && element.innerText ? element.innerText : '').replace(/\s+/g, ' ').trim();
  }

  function findArticle() {
    const selectors = [
      'article', '[itemprop="articleBody"]', '[role="main"]', 'main',
      '.article-content', '.article-body', '.post-content', '.entry-content',
      '.story-body', '.content-article', '#article', '#content'
    ];
    const candidates = Array.from(document.querySelectorAll(selectors.join(',')));
    if (document.body) candidates.push(document.body);
    let best = null;
    let bestScore = -Infinity;

    candidates.forEach((element) => {
      if (!visible(element)) return;
      const text = normalizedText(element);
      if (text.length < 450) return;
      const paragraphs = Array.from(element.querySelectorAll('p')).filter((p) => visible(p) && normalizedText(p).length >= 28);
      const headings = element.querySelectorAll('h1,h2').length;
      const linkText = Array.from(element.querySelectorAll('a')).reduce((sum, link) => sum + normalizedText(link).length, 0);
      const linkDensity = linkText / Math.max(1, text.length);
      const semanticBonus = element.matches('article,[itemprop="articleBody"],.article-content,.article-body,.post-content,.entry-content,.story-body') ? 900 : 0;
      const bodyPenalty = element === document.body ? 500 : 0;
      const score = text.length + paragraphs.length * 210 + headings * 90 + semanticBonus - linkDensity * 2400 - bodyPenalty;
      if (paragraphs.length >= 3 && linkDensity < 0.52 && score > bestScore) {
        best = element;
        bestScore = score;
      }
    });
    return best;
  }

  function cleanClone(source) {
    const clone = source.cloneNode(true);
    clone.querySelectorAll([
      'script', 'style', 'noscript', 'iframe', 'form', 'button', 'input', 'select', 'textarea',
      'nav', 'aside', 'footer', '[role="navigation"]', '[role="complementary"]',
      '.advertisement', '.advert', '.ads', '.ad', '.share', '.social', '.comments', '.related'
    ].join(',')).forEach((element) => element.remove());
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    clone.querySelectorAll('[style]').forEach((element) => element.removeAttribute('style'));
    return clone;
  }

  function applyAppearance(overlay, options) {
    const themes = {
      default: ['#f4f0df', '#202020', '#5c574c', '#0067b8'],
      light: ['#ffffff', '#202020', '#666666', '#0067b8'],
      sepia: ['#d8d2c1', '#28251f', '#625d52', '#005a9e'],
      dark: ['#202020', '#eeeeee', '#bcbcbc', '#66b8ff']
    };
    const sizes = { small: '16px', medium: '18px', large: '21px', 'extra-large': '24px' };
    const palette = themes[options.style] || themes.default;
    overlay.style.setProperty('--reader-bg', palette[0]);
    overlay.style.setProperty('--reader-fg', palette[1]);
    overlay.style.setProperty('--reader-muted', palette[2]);
    overlay.style.setProperty('--reader-link', palette[3]);
    overlay.style.setProperty('--reader-size', sizes[options.size] || sizes.medium);
  }

  function enter(options) {
    if (document.getElementById(overlayId)) return true;
    const article = findArticle();
    if (!article) return false;

    const titleElement = article.querySelector('h1') || document.querySelector('h1');
    const title = normalizedText(titleElement) || document.title || location.hostname;
    const byline = document.querySelector('[rel="author"],.byline,.author,[itemprop="author"]');
    const time = document.querySelector('time,[itemprop="datePublished"]');
    const clone = cleanClone(article);
    clone.querySelectorAll('h1').forEach((heading) => heading.remove());

    const overlay = document.createElement('section');
    overlay.id = overlayId;
    overlay.setAttribute('aria-label', '阅读视图');
    overlay.innerHTML = '<style>' +
      '#' + overlayId + '{position:fixed;inset:0;z-index:2147483647;overflow:auto;background:var(--reader-bg);color:var(--reader-fg);font-family:"Segoe UI","Microsoft YaHei UI",sans-serif;}' +
      '#' + overlayId + ' .edge-reader-article{box-sizing:border-box;width:min(760px,calc(100% - 72px));margin:0 auto;padding:68px 0 120px;font-size:var(--reader-size);line-height:1.82;}' +
      '#' + overlayId + ' h1{margin:0 0 14px;font-size:2em;font-weight:400;line-height:1.25;}' +
      '#' + overlayId + ' .edge-reader-meta{display:flex;gap:12px;flex-wrap:wrap;margin:0 0 42px;color:var(--reader-muted);font-size:.78em;}' +
      '#' + overlayId + ' p{margin:0 0 1.25em;}' +
      '#' + overlayId + ' h2,#' + overlayId + ' h3{margin:1.8em 0 .7em;line-height:1.35;}' +
      '#' + overlayId + ' img,#' + overlayId + ' video{display:block;max-width:100%;height:auto;margin:1.4em auto;}' +
      '#' + overlayId + ' figure{margin:1.5em 0;}#' + overlayId + ' figcaption{color:var(--reader-muted);font-size:.78em;}' +
      '#' + overlayId + ' a{color:var(--reader-link);text-decoration:none;}#' + overlayId + ' a:hover{text-decoration:underline;}' +
      '#' + overlayId + ' pre,#' + overlayId + ' code{white-space:pre-wrap;word-break:break-word;}' +
      '@media(max-width:640px){#' + overlayId + ' .edge-reader-article{width:calc(100% - 36px);padding-top:38px;}}' +
      '</style><article class="edge-reader-article"><h1></h1><div class="edge-reader-meta"></div><div class="edge-reader-body"></div></article>';
    overlay.querySelector('h1').textContent = title;
    const meta = overlay.querySelector('.edge-reader-meta');
    const sourceLink = document.createElement('a');
    sourceLink.href = location.href;
    sourceLink.textContent = location.hostname;
    meta.appendChild(sourceLink);
    [byline, time].forEach((element) => {
      const value = normalizedText(element);
      if (!value) return;
      const span = document.createElement('span');
      span.textContent = value;
      meta.appendChild(span);
    });
    overlay.querySelector('.edge-reader-body').appendChild(clone);
    applyAppearance(overlay, options);
    window.__edgeHTMLReaderState = {
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      overflow: document.documentElement.style.overflow
    };
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.appendChild(overlay);
    overlay.scrollTop = 0;
    return true;
  }

  function exit() {
    const overlay = document.getElementById(overlayId);
    if (overlay) overlay.remove();
    const state = window.__edgeHTMLReaderState;
    document.documentElement.style.overflow = state ? state.overflow : '';
    if (state) window.scrollTo(state.scrollX, state.scrollY);
    delete window.__edgeHTMLReaderState;
    return true;
  }

  if (command.action === 'detect') return Boolean(findArticle());
  if (command.action === 'enter') return enter(command);
  if (command.action === 'exit') return exit();
  if (command.action === 'update') {
    const overlay = document.getElementById(overlayId);
    if (overlay) applyAppearance(overlay, command);
    return Boolean(overlay);
  }
  return false;
})(__EDGE_READER_COMMAND__);
