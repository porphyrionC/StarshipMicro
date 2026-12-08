(() => {
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.body.dataset.theme = 'dark';
    } else {
      delete document.body.dataset.theme;
    }
  }

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener('message', (event) => {
      const message = event.data || {};
      if (message.type === 'theme') {
        applyTheme(message.theme);
      }
    });
  }

  const previewTheme = new URLSearchParams(window.location.search).get('theme');
  if (previewTheme) {
    applyTheme(previewTheme);
  }
})();
