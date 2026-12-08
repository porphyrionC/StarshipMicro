(() => {
  const body = document.body;
  const browserWindow = document.querySelector('.browser-window');
  const tabs = document.querySelector('.tabs');
  const newTabButton = document.querySelector('.new-tab');
  const moreButton = document.querySelector('.more-button');
  const moreMenu = document.querySelector('.more-menu');
  const settingsPanel = document.querySelector('.settings-panel');
  const settingsPin = document.querySelector('.settings-pin');
  const advancedSettingsPanel = document.querySelector('.advanced-settings-panel');
  const advancedSettingsPin = document.querySelector('.advanced-settings-pin');
  const searchProviderPanel = document.querySelector('.search-provider-panel');
  const searchProviderBack = document.querySelector('.search-provider-back');
  const searchProviderPicker = document.querySelector('.search-provider-picker');
  const searchProviderPickerButton = document.querySelector('.search-provider-picker-button');
  const searchProviderPickerValue = document.querySelector('.search-provider-picker-value');
  const searchProviderPickerList = document.querySelector('.search-provider-picker-list');
  const searchProviderName = document.querySelector('.search-provider-name');
  const searchProviderUrl = document.querySelector('.search-provider-url');
  const searchProviderError = document.querySelector('.search-provider-error');
  const searchProviderDefault = document.querySelector('.search-provider-default');
  const searchProviderAdd = document.querySelector('.search-provider-add');
  const searchProviderDelete = document.querySelector('.search-provider-delete');
  const importFavoritesPanel = document.querySelector('.import-favorites-panel');
  const importFavoritesPin = document.querySelector('.import-favorites-pin');
  const importBrowserList = document.querySelector('.import-browser-list');
  const importFavoritesConfirm = document.querySelector('.import-favorites-confirm');
  const importFavoritesStatus = document.querySelector('.import-favorites-status');
  const settingsClearDataPanel = document.querySelector('.settings-clear-data-panel');
  const settingsClearDataPin = document.querySelector('.settings-clear-data-pin');
  const hubButton = document.querySelector('.hub-button');
  const hubPanel = document.querySelector('.hub-panel');
  const hubPin = document.querySelector('.hub-pin');
  const hubTabs = Array.from(document.querySelectorAll('.hub-tab'));
  const hubPages = Array.from(document.querySelectorAll('.hub-page'));
  const favoriteButton = document.querySelector('.favorite-button');
  const favoriteFlyout = document.querySelector('.favorite-flyout');
  const favoriteFlyoutTabs = Array.from(document.querySelectorAll('.favorite-flyout-tab'));
  const favoriteFlyoutPages = Array.from(document.querySelectorAll('.favorite-flyout-page'));
  const favoriteName = document.querySelector('#favorite-name');
  const favoriteLocation = document.querySelector('#favorite-location');
  const favoriteLocationLabel = document.querySelector('.favorite-location-label');
  const favoriteFolderFields = document.querySelector('.favorite-folder-fields');
  const favoriteFolderName = document.querySelector('#favorite-folder-name');
  const createFavoriteFolderButton = document.querySelector('.create-favorite-folder');
  const confirmFavoriteButton = document.querySelector('.confirm-favorite');
  const cancelFavoriteButton = document.querySelector('.cancel-favorite');
  const favoriteContextMenu = document.querySelector('.favorite-context-menu');
  const historyContextMenu = document.querySelector('.history-context-menu');
  const downloadContextMenu = document.querySelector('.download-context-menu');
  const downloadShelf = document.querySelector('.download-shelf');
  const clearDataPanel = document.querySelector('.clear-data-panel');
  const readingListName = document.querySelector('#reading-list-name');
  const findBar = document.querySelector('.find-bar');
  const findInput = document.querySelector('.find-input');
  const findStatus = document.querySelector('.find-status');
  const findPrevious = document.querySelector('.find-previous');
  const findNext = document.querySelector('.find-next');
  const findOptionsButton = document.querySelector('.find-options-button');
  const findOptionsMenu = document.querySelector('.find-options-menu');
  const findMatchCase = document.querySelector('.find-match-case');
  const findWholeWord = document.querySelector('.find-whole-word');
  const modalLayer = document.querySelector('.modal-layer');
  const themeSelect = document.querySelector('#theme-select');
  const startupModeInputs = Array.from(document.querySelectorAll('input[name="open-mode"]'));
  const startupSpecificSettings = document.querySelector('.startup-specific-settings');
  const startupPageSelect = document.querySelector('#startup-page-select');
  const startupCustomEditor = document.querySelector('.startup-custom-editor');
  const startupCustomList = document.querySelector('.startup-custom-list');
  const startupCustomAddForm = document.querySelector('.startup-custom-add-form');
  const startupCustomAddInput = document.querySelector('.startup-custom-add-input');
  const newTabSelect = document.querySelector('#new-tab-select');
  const readingStyleSelect = document.querySelector('#reading-style');
  const readingSizeSelect = document.querySelector('#reading-size');
  const aboutWebViewVersion = document.querySelector('#about-webview-version');
  const zoomInput = document.querySelector('.zoom-input');
  const dragRegion = document.querySelector('.drag-region');
  const tabBar = document.querySelector('.tab-bar');
  const addressForm = document.querySelector('.address-form');
  const addressBar = document.querySelector('.address-bar');
  const addressSuggestions = document.querySelector('.address-suggestions');
  const searchSuggestionsToggle = document.querySelector('.search-suggestions-toggle');
  const cookiePolicySelect = document.querySelector('.cookie-policy-select');
  const protectedMediaToggle = document.querySelector('.protected-media-toggle');
  const pagePredictionToggle = document.querySelector('.page-prediction-toggle');
  const smartScreenToggle = document.querySelector('.smart-screen-toggle');
  const backButton = document.querySelector('.back-button');
  const forwardButton = document.querySelector('.forward-button');
  const refreshButton = document.querySelector('.refresh-button');
  const homeButton = document.querySelector('.home-button');
  const homeButtonToggle = document.querySelector('.home-button-toggle');
  const homePageEditor = document.querySelector('.home-page-editor');
  const homePageInput = document.querySelector('.home-page-input');
  const homePageSave = document.querySelector('.home-page-save');
  const popupBlockerToggle = document.querySelector('.popup-blocker-toggle');
  const flashPlayerToggle = document.querySelector('.flash-player-toggle');
  const caretBrowsingToggle = document.querySelector('.caret-browsing-toggle');
  const passwordSaveToggle = document.querySelector('.password-save-toggle');
  const formAutofillToggle = document.querySelector('.form-autofill-toggle');
  const doNotTrackToggle = document.querySelector('.do-not-track-toggle');
  const cortanaToggle = document.querySelector('.cortana-toggle');
  const cortanaSetting = document.querySelector('.cortana-setting');
  const cortanaUnavailableNote = document.querySelector('.cortana-unavailable-note');
  const managePasswordsButton = document.querySelector('.manage-passwords-button');
  const passwordManagerPanel = document.querySelector('.password-manager-panel');
  const passwordManagerBack = document.querySelector('.password-manager-back');
  const passwordManagerList = document.querySelector('.password-manager-list');
  const passwordManagerEmpty = document.querySelector('.password-manager-empty');
  const passwordSaveFlyout = document.querySelector('.password-save-flyout');
  const passwordSaveOrigin = document.querySelector('.password-save-origin');
  const passwordSaveUser = document.querySelector('.password-save-user');
  const passwordSaveConfirm = document.querySelector('.password-save-confirm');
  const passwordSaveDismiss = document.querySelector('.password-save-dismiss');
  const readingButton = document.querySelector('.reading-button');
  let nextTabId = 2;
  let zoom = 100;
  let activeAddress = addressBar.value;
  let activeSecure = false;
  let activeSecurityHost = '';
  let activeTitle = '';
  let activeFavicon = '';
  let hubPinned = false;
  let settingsPinned = false;
  let importFavoritesReturnToHub = false;
  let hubFavoriteFolder = 'root';
  let favoriteItems = [];
  let favoriteFolders = [];
  let readingListItems = [];
  let historyItems = [];
  let historyContextItem = null;
  let downloadItems = [];
  let downloadContextItem = null;
  let downloadShelfDismissedId = '';
  let downloadShelfActiveId = '';
  let downloadPrompt = null;
  let downloadsInitialized = false;
  let downloadShelfReported = false;
  const historyExpandedGroups = new Set(['past-hour']);
  let favoriteEditingItem = null;
  let favoriteFolderMode = false;
  let favoriteContextItem = null;
  let favoriteInlineEdit = null;
  let browserSettings = {
    version: 1,
    showFavoritesBar: false,
    theme: 'light',
    startupMode: 'specific',
    startupPageKind: 'msn',
    startupUrl: 'https://go.microsoft.com/fwlink/?LinkId=521959',
    startupUrls: [],
    newTabMode: 'blank',
    searchEngine: 'bing',
    searchProviders: [],
    showSearchSuggestions: true,
    cookiePolicy: 'allow',
    allowProtectedMedia: true,
    enablePagePrediction: true,
    enableSmartScreen: true,
    readingStyle: 'default',
    readingSize: 'medium',
    defaultZoom: 100,
    showHomeButton: false,
    homePageUrl: 'about:start',
    blockPopups: true,
    enableFlash: true,
    alwaysUseCaretBrowsing: false,
    offerToSavePasswords: true,
    saveFormEntries: true,
    sendDoNotTrack: false,
    enableCortanaAssistance: false,
    cortanaAvailable: false,
  };
  const msnStartupUrl = 'https://go.microsoft.com/fwlink/?LinkId=521959';
  const bingStartupUrl = 'https://cn.bing.com/';
  let startupEditingIndex = -1;
  let pendingPasswordOfferId = '';
  let addressSuggestionItems = [];
  let addressSuggestionIndex = -1;
  let addressFocusPristine = false;

  function getAddressInputState() {
    if (document.activeElement !== addressBar) {
      return 'idle';
    }

    const value = addressBar.value.trim();
    if (!value) {
      return 'focused-empty';
    }

    const hasScheme = /^https?:\/\//i.test(value);
    const looksLikeHost = !/\s/.test(value) &&
      (value.indexOf('.') >= 0 || /^\[[0-9a-f:]+\](?::\d+)?$/i.test(value) ||
       /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?$/.test(value) ||
       /^localhost(?::\d+)?$/i.test(value));
    return hasScheme || looksLikeHost ? 'focused-url' : 'focused-search';
  }

  const securityButton = document.createElement('button');
  securityButton.className = 'address-security-button';
  securityButton.type = 'button';
  securityButton.setAttribute('aria-label', '网站标识');
  addressForm.insertBefore(securityButton, addressBar);

  const securityPanel = document.createElement('aside');
  securityPanel.className = 'security-panel';
  securityPanel.hidden = true;
  securityPanel.innerHTML = `
    <h2>网站标识</h2>
    <p><strong class="security-issuer">DigiCert Global Root G2</strong> 已将此站点标为</p>
    <p><strong class="security-host"></strong></p>
    <p>你与该服务器的连接已加密。</p>
    <a href="#" class="security-link">我应该信任该站点吗?</a>
  `;
  browserWindow.append(securityPanel);

  function updateAddressInputState() {
    addressForm.classList.toggle('address-filled', addressBar.value.trim().length > 0);
    addressForm.classList.toggle('address-secure', activeSecure);
    body.dataset.addressState = getAddressInputState();
    securityButton.hidden = !activeSecure;
  }

  function selectedSearchProvider() {
    const providers = Array.isArray(browserSettings.searchProviders) ? browserSettings.searchProviders : [];
    return providers.find((provider) => provider.id === browserSettings.searchEngine) || providers[0] || {
      name: 'Bing',
      urlTemplate: 'https://cn.bing.com/search?q={searchTerms}',
    };
  }

  function providerHome(provider) {
    try {
      const url = new URL(String(provider.urlTemplate || '').replace('{searchTerms}', ''));
      return `${url.protocol}//${url.host}/`;
    } catch (_) {
      return '';
    }
  }

  function positionAddressSuggestions() {
    if (addressSuggestions.hidden) return;
    const toolbarRect = addressForm.parentElement.getBoundingClientRect();
    const formRect = addressForm.getBoundingClientRect();
    addressSuggestions.style.left = `${formRect.left - toolbarRect.left}px`;
    addressSuggestions.style.width = `${formRect.width}px`;
  }

  function closeAddressSuggestions() {
    const wasVisible = !addressSuggestions.hidden;
    addressSuggestions.hidden = true;
    addressSuggestionItems = [];
    addressSuggestionIndex = -1;
    if (wasVisible) syncOverlayState();
  }

  function historySuggestionValue(item) {
    return item.Url || item.url || '';
  }

  function historySuggestionTitle(item) {
    return item.Title || item.title || historySuggestionValue(item);
  }

  function activateAddressSuggestion(index) {
    const item = addressSuggestionItems[index];
    if (!item) return false;
    addressBar.value = item.value;
    addressForm.classList.add('address-editing');
    updateAddressInputState();
    closeAddressSuggestions();
    sendHostAction('tabs', 'navigate', { tabId: activeTabId(), url: item.value });
    addressBar.blur();
    return true;
  }

  function setAddressSuggestionIndex(index) {
    if (!addressSuggestionItems.length) return;
    addressSuggestionIndex = (index + addressSuggestionItems.length) % addressSuggestionItems.length;
    addressSuggestions.querySelectorAll('.address-suggestion-row').forEach((row, rowIndex) => {
      const selected = rowIndex === addressSuggestionIndex;
      row.classList.toggle('selected', selected);
      row.setAttribute('aria-selected', String(selected));
      if (selected) row.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderAddressSuggestions() {
    if (document.activeElement !== addressBar || browserSettings.showSearchSuggestions === false) {
      closeAddressSuggestions();
      return;
    }

    const query = addressFocusPristine ? '' : addressBar.value.trim();
    const provider = selectedSearchProvider();
    const items = [];
    if (!query) {
      (browserSettings.searchProviders || []).forEach((entry) => {
        const home = providerHome(entry);
        if (home) items.push({ icon: 'search', value: home, title: entry.name, detail: new URL(home).hostname });
      });
    } else {
      items.push({ icon: 'search', value: query, title: query, detail: `${provider.name} 搜索` });
      const lower = query.toLocaleLowerCase();
      historyItems
        .filter((item) => `${historySuggestionTitle(item)} ${historySuggestionValue(item)}`.toLocaleLowerCase().includes(lower))
        .slice(0, 3)
        .forEach((item) => items.push({
          icon: 'history',
          value: historySuggestionValue(item),
          title: historySuggestionValue(item),
          detail: historySuggestionTitle(item),
        }));
      [`${query} 官网`, `${query} 教程`, `${query} 新闻`, `${query} 下载`]
        .slice(0, Math.max(0, 6 - items.length))
        .forEach((value) => items.push({ icon: 'search', value, title: value, detail: '' }));
    }

    addressSuggestionItems = items;
    addressSuggestionIndex = query ? 0 : -1;
    addressSuggestions.replaceChildren();
    if (!query) {
      const heading = document.createElement('div');
      heading.className = 'address-suggestion-heading';
      heading.textContent = '热门站点';
      addressSuggestions.append(heading);
    }
    items.forEach((item, index) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `address-suggestion-row address-suggestion-${item.icon}`;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(index === addressSuggestionIndex));
      row.classList.toggle('selected', index === addressSuggestionIndex);
      row.innerHTML = `<span class="address-suggestion-icon" aria-hidden="true"></span><span class="address-suggestion-title"></span><span class="address-suggestion-detail"></span>`;
      row.querySelector('.address-suggestion-title').textContent = item.title;
      row.querySelector('.address-suggestion-detail').textContent = item.detail;
      row.addEventListener('pointerdown', (event) => event.preventDefault());
      row.addEventListener('click', () => activateAddressSuggestion(index));
      row.addEventListener('mousemove', () => setAddressSuggestionIndex(index));
      addressSuggestions.append(row);
    });
    addressSuggestions.hidden = items.length === 0;
    positionAddressSuggestions();
    syncOverlayState();
  }

  function hostFromAddress(address) {
    const trimmed = (address || '').trim();
    const match = trimmed.match(/^([^/?#]+)/);
    return match ? match[1] : trimmed;
  }

  function updateSecurityPanel() {
    const host = activeSecurityHost || hostFromAddress(activeAddress);
    securityPanel.querySelector('.security-host').textContent = host;
  }

  function sendHostAction(scope, action, details) {
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage(Object.assign({ scope, action }, details || {}));
      return true;
    }
    return false;
  }

  function sendWindowAction(action, details) {
    return sendHostAction('window', action, details);
  }

  function sameStartupUrl(left, right) {
    return String(left || '').replace(/\/$/, '').toLowerCase() ===
      String(right || '').replace(/\/$/, '').toLowerCase();
  }

  function selectedStartupKind(url) {
    if (sameStartupUrl(url, msnStartupUrl)) return 'msn';
    if (sameStartupUrl(url, bingStartupUrl) ||
        sameStartupUrl(url, 'https://www.bing.com/')) return 'bing';
    return 'custom';
  }

  function syncStartupSettingsUi() {
    const mode = browserSettings.startupMode || 'specific';
    startupModeInputs.forEach((input) => {
      input.checked = input.value === mode;
    });
    startupSpecificSettings.hidden = mode !== 'specific';

    const kind = browserSettings.startupPageKind || selectedStartupKind(browserSettings.startupUrl);
    startupPageSelect.value = kind;
    startupCustomEditor.hidden = kind !== 'custom';
    startupEditingIndex = -1;
    renderStartupCustomUrls();
    startupCustomAddInput.value = '';
    newTabSelect.value = browserSettings.newTabMode || 'blank';
  }

  function submitStartupUrls(urls) {
    sendHostAction('settings', 'set', {
      key: 'startup-urls',
      value: JSON.stringify(urls),
    });
  }

  function renderStartupCustomUrls() {
    const urls = Array.isArray(browserSettings.startupUrls)
      ? browserSettings.startupUrls
      : (browserSettings.startupPageKind === 'custom' && browserSettings.startupUrl
        ? [browserSettings.startupUrl]
        : []);
    startupCustomList.replaceChildren();

    urls.forEach((url, index) => {
      if (startupEditingIndex === index) {
        const form = document.createElement('form');
        form.className = 'startup-custom-edit-form';
        const field = document.createElement('span');
        field.className = 'startup-custom-edit-field';
        const input = document.createElement('input');
        input.className = 'startup-custom-edit-input';
        input.type = 'text';
        input.value = url;
        input.setAttribute('aria-label', '编辑自定义启动网址');
        const clear = document.createElement('button');
        clear.className = 'startup-custom-edit-clear mdl-glyph';
        clear.type = 'button';
        clear.setAttribute('aria-label', '清空网址');
        clear.textContent = '\uE711';
        const commit = document.createElement('button');
        commit.className = 'startup-custom-commit';
        commit.type = 'submit';
        commit.setAttribute('aria-label', '保存自定义网址');
        field.append(input, clear);
        form.append(field, commit);
        clear.addEventListener('click', () => {
          input.value = '';
          input.focus();
        });
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          const value = input.value.trim();
          if (!value) {
            input.focus();
            return;
          }
          const nextUrls = urls.slice();
          nextUrls[index] = value;
          submitStartupUrls(nextUrls);
        });
        startupCustomList.append(form);
        queueMicrotask(() => {
          input.focus();
          input.select();
        });
        return;
      }

      const row = document.createElement('div');
      row.className = 'startup-custom-saved';
      const edit = document.createElement('button');
      edit.className = 'startup-custom-edit-button';
      edit.type = 'button';
      const label = document.createElement('span');
      label.className = 'startup-custom-url';
      label.textContent = url;
      edit.append(label);
      const remove = document.createElement('button');
      remove.className = 'startup-custom-remove mdl-glyph';
      remove.type = 'button';
      remove.setAttribute('aria-label', '删除自定义网址');
      remove.textContent = '\uE711';
      edit.addEventListener('click', () => {
        startupEditingIndex = index;
        renderStartupCustomUrls();
      });
      remove.addEventListener('click', () => {
        submitStartupUrls(urls.filter((item, itemIndex) => itemIndex !== index));
      });
      row.append(edit, remove);
      startupCustomList.append(row);
    });
  }

  function applySettingsState(message) {
    browserSettings = { ...browserSettings, ...message };
    if (browserSettings.defaultZoom) setZoomValue(browserSettings.defaultZoom);
    const darkTheme = browserSettings.theme === 'dark';
    themeSelect.value = darkTheme ? 'dark' : 'light';
    if (darkTheme) body.dataset.theme = 'dark';
    else delete body.dataset.theme;
    syncStartupSettingsUi();
    readingStyleSelect.value = browserSettings.readingStyle || 'default';
    readingSizeSelect.value = browserSettings.readingSize || 'medium';
    renderSearchProviders();
    searchSuggestionsToggle.checked = browserSettings.showSearchSuggestions !== false;
    cookiePolicySelect.value = browserSettings.cookiePolicy || 'allow';
    [
      [protectedMediaToggle, browserSettings.allowProtectedMedia !== false],
      [pagePredictionToggle, browserSettings.enablePagePrediction !== false],
      [smartScreenToggle, browserSettings.enableSmartScreen !== false],
    ].forEach(([input, checked]) => {
      input.checked = checked;
      input.closest('.switch-line').querySelector('span').textContent = checked ? '开' : '关';
    });
    searchSuggestionsToggle.closest('.switch-line').querySelector('span').textContent = searchSuggestionsToggle.checked ? '开' : '关';
    homeButtonToggle.checked = Boolean(browserSettings.showHomeButton);
    homeButtonToggle.closest('.switch-line').querySelector('span').textContent = homeButtonToggle.checked ? '开' : '关';
    homePageEditor.hidden = !homeButtonToggle.checked;
    homeButton.hidden = !homeButtonToggle.checked;
    homePageInput.value = browserSettings.homePageUrl || 'about:start';
    homePageSave.disabled = true;
    [
      [popupBlockerToggle, Boolean(browserSettings.blockPopups)],
      [flashPlayerToggle, Boolean(browserSettings.enableFlash)],
      [caretBrowsingToggle, Boolean(browserSettings.alwaysUseCaretBrowsing)],
      [passwordSaveToggle, Boolean(browserSettings.offerToSavePasswords)],
      [formAutofillToggle, Boolean(browserSettings.saveFormEntries)],
      [doNotTrackToggle, Boolean(browserSettings.sendDoNotTrack)],
    ].forEach(([input, checked]) => {
      input.checked = checked;
      input.closest('.switch-line').querySelector('span').textContent = checked ? '开' : '关';
    });
    const cortanaAvailable = Boolean(browserSettings.cortanaAvailable);
    cortanaToggle.disabled = !cortanaAvailable;
    cortanaToggle.checked = cortanaAvailable && Boolean(browserSettings.enableCortanaAssistance);
    cortanaToggle.closest('.switch-line').querySelector('span').textContent = cortanaToggle.checked ? '开' : '关';
    cortanaSetting.classList.toggle('advanced-disabled', !cortanaAvailable);
    cortanaUnavailableNote.hidden = cortanaAvailable;
    if (aboutWebViewVersion && browserSettings.webViewVersion) {
      aboutWebViewVersion.textContent = browserSettings.webViewVersion;
    }
  }

  function syncOverlayState() {
    let overlay = 'none';
    if (!favoriteFlyout.hidden) overlay = 'favorite';
    else if (!modalLayer.hidden) overlay = 'modal';
    else if (!addressSuggestions.hidden) overlay = 'address-suggestions';
    else if (!securityPanel.hidden) overlay = 'security';
    else if (!favoriteContextMenu.hidden) overlay = 'favorite';
    else if (!settingsPanel.hidden || !advancedSettingsPanel.hidden || !searchProviderPanel.hidden || !importFavoritesPanel.hidden || !settingsClearDataPanel.hidden || !passwordManagerPanel.hidden) overlay = settingsPinned ? 'settings-pinned' : 'settings';
    else if (!passwordSaveFlyout.hidden) overlay = 'modal';
    else if (!moreMenu.hidden) overlay = 'menu';
    else if (!hubPanel.hidden) overlay = hubPinned ? 'hub-pinned' : 'hub';
    if (window.__microOverlayState) overlay = window.__microOverlayState(overlay);
    sendHostAction('shell', 'overlay-changed', { overlay });
    reportShellLayout();
  }

  // 星舰微端：把外壳自身“常驻”部分的实际高度报给宿主，宿主据此摆放网页区域并裁剪外壳窗口。
  function reportShellLayout() {
    const heightOf = (element) => (element && !element.hidden
      ? Math.round(element.getBoundingClientRect().height)
      : 0);
    let pinnedPanel = null;
    if (!hubPanel.hidden && hubPinned) pinnedPanel = hubPanel;
    else if (!settingsPanel.hidden && settingsPinned) pinnedPanel = settingsPanel;
    else if (!advancedSettingsPanel.hidden && settingsPinned) pinnedPanel = advancedSettingsPanel;
    else if (!importFavoritesPanel.hidden && settingsPinned) pinnedPanel = importFavoritesPanel;
    else if (!settingsClearDataPanel.hidden && settingsPinned) pinnedPanel = settingsClearDataPanel;
    else if (!passwordManagerPanel.hidden && settingsPinned) pinnedPanel = passwordManagerPanel;
    const pinnedWidth = pinnedPanel ? Math.round(pinnedPanel.getBoundingClientRect().width) : 0;
    sendHostAction('shell', 'layout', {
      chromeHeight: heightOf(tabBar) + heightOf(document.querySelector('.toolbar')) + heightOf(findBar),
      pinnedWidth,
      extraRects: window.__microExtraRects ? window.__microExtraRects() : [],
    });
  }

  function updateFindControls(matchCount) {
    const enabled = Number(matchCount) > 0;
    findPrevious.disabled = !enabled;
    findNext.disabled = !enabled;
  }

  function requestFind(action) {
    sendHostAction('find', action, {
      tabId: activeTabId(),
      value: findInput.value,
      matchCase: findMatchCase.checked,
      wholeWord: findWholeWord.checked,
    });
  }

  function setFindOptionsVisible(visible) {
    findOptionsMenu.hidden = !visible;
    findOptionsButton.setAttribute('aria-expanded', String(visible));
    if (visible) {
      const rect = findOptionsMenu.getBoundingClientRect();
      sendHostAction('shell', 'find-options-changed', {
        enabled: true,
        left: Math.floor(rect.left),
        top: Math.floor(rect.top),
        width: Math.ceil(rect.width),
        height: Math.ceil(rect.height),
      });
    } else {
      sendHostAction('shell', 'find-options-changed', { enabled: false });
    }
  }

  function openFindBar() {
    moreMenu.hidden = true;
    moreButton.setAttribute('aria-expanded', 'false');
    findBar.hidden = false;
    body.dataset.findBar = 'true';
    setFindOptionsVisible(false);
    sendHostAction('shell', 'find-bar-changed', { enabled: true });
    syncOverlayState();
    window.setTimeout(() => {
      findInput.focus();
      findInput.select();
    }, 0);
  }

  function closeFindBar() {
    if (findBar.hidden) return;
    findBar.hidden = true;
    delete body.dataset.findBar;
    setFindOptionsVisible(false);
    findStatus.textContent = '没有任何结果';
    updateFindControls(0);
    requestFind('close');
    sendHostAction('shell', 'find-bar-changed', { enabled: false });
  }

  function applyFindState(message) {
    if (findBar.hidden || String(message.tabId) !== String(activeTabId())) return;
    const count = Number(message.matchCount) || 0;
    const index = Number(message.activeMatchIndex);
    findStatus.textContent = count > 0 && index >= 0 ? `${index + 1}/${count}` : '没有任何结果';
    updateFindControls(count);
  }

  function selectHubPage(pageName) {
    hubTabs.forEach((tab) => {
      const active = tab.dataset.hubPage === pageName;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    hubPages.forEach((page) => {
      page.hidden = page.dataset.hubPage !== pageName;
      page.classList.toggle('active', !page.hidden);
    });
  }

  function setHubState(open, pinned) {
    hubPinned = Boolean(open && pinned);
    hubPanel.hidden = !open;
    hubPanel.dataset.pinned = String(hubPinned);
    hubPin.dataset.pinned = String(hubPinned);
    body.dataset.hubPinned = String(hubPinned);
    hubButton.setAttribute('aria-expanded', String(Boolean(open)));
    hubButton.setAttribute('aria-label', open ? '关闭中心' : '中心');
    syncOverlayState();
  }

  function setSettingsState(open, pinned) {
    settingsPinned = Boolean(open && pinned);
    settingsPanel.hidden = !open;
    if (!open) importFavoritesPanel.hidden = true;
    if (!open) settingsClearDataPanel.hidden = true;
    if (!open) advancedSettingsPanel.hidden = true;
    settingsPanel.dataset.pinned = String(settingsPinned);
    settingsPin.dataset.pinned = String(settingsPinned);
    importFavoritesPin.dataset.pinned = String(settingsPinned);
    settingsClearDataPin.dataset.pinned = String(settingsPinned);
    advancedSettingsPin.dataset.pinned = String(settingsPinned);
    body.dataset.settingsPinned = String(settingsPinned);
    settingsPin.setAttribute('aria-label', settingsPinned ? '关闭设置' : '固定设置');
    settingsPin.setAttribute('title', settingsPinned ? '关闭设置' : '固定设置');
    syncOverlayState();
  }

  function closeSettings() {
    setSettingsState(false, false);
  }

  function openImportFavoritesPanel(returnToHub = false) {
    importFavoritesReturnToHub = returnToHub;
    moreMenu.hidden = true;
    securityPanel.hidden = true;
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    moreButton.setAttribute('aria-expanded', 'false');
    closeHub();
    settingsPanel.hidden = true;
    importFavoritesPanel.hidden = false;
    importFavoritesStatus.hidden = true;
    importFavoritesConfirm.disabled = true;
    syncOverlayState();
    sendHostAction('favorites-import', 'scan');
    importBrowserList.innerHTML = '<p class="import-browser-empty">正在查找浏览器...</p>';
  }

  function setSettingsPinned(pinned) {
    settingsPinned = Boolean(pinned);
    settingsPanel.dataset.pinned = String(settingsPinned);
    settingsPin.dataset.pinned = String(settingsPinned);
    importFavoritesPin.dataset.pinned = String(settingsPinned);
    settingsClearDataPin.dataset.pinned = String(settingsPinned);
    advancedSettingsPin.dataset.pinned = String(settingsPinned);
    importFavoritesPin.setAttribute('aria-label', settingsPinned ? '关闭导入收藏夹' : '固定导入收藏夹');
    importFavoritesPin.setAttribute('title', settingsPinned ? '关闭导入收藏夹' : '固定导入收藏夹');
    body.dataset.settingsPinned = String(settingsPinned);
    syncOverlayState();
  }

  function renderImportSources(sources) {
    importBrowserList.replaceChildren();
    const available = Array.isArray(sources) ? sources : [];
    available.forEach((source) => {
      const label = document.createElement('label');
      label.className = 'import-browser-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = source.Id;
      input.checked = true;
      input.addEventListener('change', () => {
        importFavoritesConfirm.disabled = !importBrowserList.querySelector('input:checked');
      });
      label.append(input, document.createTextNode(source.Name));
      importBrowserList.append(label);
    });
    if (!available.length) {
      const empty = document.createElement('p');
      empty.className = 'import-browser-empty';
      empty.textContent = '未找到可导入收藏夹的浏览器。';
      importBrowserList.append(empty);
    }
    importFavoritesConfirm.disabled = !available.length;
  }

  function closeHub() {
    clearDataPanel.hidden = true;
    hideHistoryContextMenu();
    hideDownloadContextMenu();
    setHubState(false, false);
  }

  function selectFavoriteFlyoutPage(pageName) {
    favoriteFlyoutTabs.forEach((tab) => {
      const active = tab.dataset.favoritePage === pageName;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    favoriteFlyoutPages.forEach((page) => {
      page.hidden = page.dataset.favoritePage !== pageName;
    });
  }

  function closeFavoriteFlyout() {
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    favoriteFolderMode = false;
    favoriteEditingItem = null;
    syncOverlayState();
  }

  function refreshFavoriteLocationOptions(selectedValue) {
    const value = selectedValue || favoriteLocation.value || 'root';
    favoriteLocation.replaceChildren();
    const addOption = (optionValue, text) => {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = text;
      favoriteLocation.append(option);
    };
    addOption('root', '收藏夹');
    favoriteFolders.forEach((folder) => addOption(folder.Id, folder.Name));
    favoriteLocation.value = Array.from(favoriteLocation.options).some((option) => option.value === value)
      ? value
      : 'root';
  }

  function setFavoriteFolderMode(enabled) {
    favoriteFolderMode = Boolean(enabled);
    favoriteFolderFields.hidden = !favoriteFolderMode;
    createFavoriteFolderButton.hidden = favoriteFolderMode || Boolean(favoriteEditingItem);
    favoriteLocationLabel.textContent = favoriteFolderMode
      ? '文件夹创建位置'
      : (favoriteEditingItem ? '保存位置' : '创建位置');
    confirmFavoriteButton.textContent = favoriteFolderMode
      ? '添加'
      : (favoriteEditingItem ? '更新' : '添加');
    cancelFavoriteButton.textContent = favoriteFolderMode
      ? '返回'
      : (favoriteEditingItem ? '删除' : '取消');
    if (favoriteFolderMode) {
      favoriteFolderName.value = '';
      requestAnimationFrame(() => favoriteFolderName.focus());
    }
  }

  function openFavoriteEditor(item, startFolderMode) {
    favoriteEditingItem = item || null;
    favoriteName.value = item
      ? (item.Title || item.Url)
      : (activeTitle || activeAddress);
    readingListName.value = activeTitle || activeAddress;
    refreshFavoriteLocationOptions(item ? item.FolderId : 'root');
    selectFavoriteFlyoutPage('favorite');
    favoriteFlyout.hidden = false;
    favoriteButton.setAttribute('aria-expanded', 'true');
    setFavoriteFolderMode(Boolean(startFolderMode));
    syncOverlayState();
    if (!startFolderMode) {
      requestAnimationFrame(() => {
        favoriteName.focus();
        favoriteName.select();
      });
    }
  }

  function normalizeFavoriteUrl(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/$/, '');
  }

  function updateFavoriteButton() {
    const current = normalizeFavoriteUrl(activeAddress);
    const saved = Boolean(current) && favoriteItems.some((item) =>
      normalizeFavoriteUrl(item.Url) === current);
    favoriteButton.classList.toggle('favorite-saved', saved);
  }

  function navigateToFavorite(url) {
    if (!url) return;
    sendHostAction('tabs', 'navigate', { tabId: activeTabId(), url });
    if (!hubPinned) closeHub();
  }

  function hideFavoriteContextMenu() {
    favoriteContextMenu.hidden = true;
    favoriteContextItem = null;
    syncOverlayState();
  }

  function showFavoriteContextMenu(event, item) {
    favoriteContextItem = item;
    favoriteContextMenu.hidden = false;
    const openButton = favoriteContextMenu.querySelector('[data-favorite-command="open-new-tab"]');
    openButton.hidden = Boolean(item.IsFolder);
    favoriteContextMenu.querySelector('[data-favorite-command="create-folder"]').hidden =
      item.ContextScope === 'reading-list';
    const bounds = browserWindow.getBoundingClientRect();
    const width = favoriteContextMenu.offsetWidth;
    const height = favoriteContextMenu.offsetHeight;
    favoriteContextMenu.style.left = `${Math.max(4, Math.min(event.clientX - bounds.left, bounds.width - width - 4))}px`;
    favoriteContextMenu.style.top = `${Math.max(4, Math.min(event.clientY - bounds.top, bounds.height - height - 4))}px`;
    syncOverlayState();
  }

  function createInlineFavoriteEditor(value) {
    const editor = document.createElement('span');
    editor.className = 'hub-inline-editor';
    const input = document.createElement('input');
    input.className = 'hub-inline-name';
    input.type = 'text';
    input.value = value || '';
    const cancel = document.createElement('button');
    cancel.className = 'hub-inline-cancel mdl-glyph';
    cancel.type = 'button';
    cancel.textContent = '\uE711';
    cancel.setAttribute('aria-label', '取消');
    cancel.addEventListener('mousedown', (event) => event.preventDefault());
    cancel.addEventListener('click', (event) => {
      event.stopPropagation();
      const edit = favoriteInlineEdit;
      favoriteInlineEdit = null;
      renderInlineEditSurface(edit);
    });
    input.addEventListener('click', (event) => event.stopPropagation());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        commitFavoriteInlineEdit(input.value);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        const edit = favoriteInlineEdit;
        favoriteInlineEdit = null;
        renderInlineEditSurface(edit);
      }
    });
    input.addEventListener('blur', () => commitFavoriteInlineEdit(input.value));
    editor.append(input, cancel);
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
    return editor;
  }

  function commitFavoriteInlineEdit(value) {
    const edit = favoriteInlineEdit;
    if (!edit) return;
    const name = String(value || '').trim();
    favoriteInlineEdit = null;
    if (!name) {
      renderInlineEditSurface(edit);
      return;
    }
    if (edit.mode === 'create-folder') {
      sendHostAction('favorites', 'create-folder', {
        title: name,
        folderId: edit.parentId,
      });
    } else if (edit.mode === 'rename') {
      sendHostAction(edit.scope || 'favorites', 'rename', { id: edit.id, title: name });
    }
  }

  function renderInlineEditSurface(edit) {
    const target = edit || favoriteInlineEdit;
    if (target && target.scope === 'reading-list') {
      renderReadingList();
    } else {
      renderHubFavorites();
    }
  }

  function beginFavoriteInlineCreate() {
    favoriteInlineEdit = {
      mode: 'create-folder',
      parentId: hubFavoriteFolder,
      value: '新建文件夹',
    };
    renderHubFavorites();
  }

  function beginFavoriteInlineRename(item) {
    favoriteInlineEdit = {
      mode: 'rename',
      scope: 'favorites',
      id: item.Id,
      value: item.Title || item.Name || item.Url || '',
    };
    renderHubFavorites();
  }

  function beginReadingListInlineRename(item) {
    favoriteInlineEdit = {
      mode: 'rename',
      scope: 'reading-list',
      id: item.Id,
      value: item.Title || item.Url || '',
    };
    renderReadingList();
  }

  function renderHubFavorites() {
    const hubList = document.querySelector('.hub-favorites-list');
    const hubEmpty = document.querySelector('.hub-favorites-empty');
    const header = document.querySelector('.hub-favorites-header');
    const back = document.querySelector('.hub-favorites-back');
    const chevron = document.querySelector('.hub-favorites-chevron');
    const folderName = document.querySelector('.hub-favorites-folder-name');
    const folderOpen = hubFavoriteFolder !== 'root';
    const currentFolder = favoriteFolders.find((folder) => folder.Id === hubFavoriteFolder);
    header.classList.toggle('folder-open', folderOpen);
    back.hidden = !folderOpen;
    chevron.hidden = !folderOpen;
    folderName.hidden = !folderOpen;
    folderName.textContent = currentFolder ? currentFolder.Name : '收藏夹';
    hubList.replaceChildren();

    const createFavoriteItem = (item, draggable) => {
      const button = document.createElement('button');
      button.className = 'hub-favorite-item';
      button.type = 'button';
      const editing = favoriteInlineEdit && favoriteInlineEdit.mode === 'rename' &&
        favoriteInlineEdit.id === item.Id;
      button.draggable = Boolean(draggable && !editing);
      button.dataset.favoriteId = item.Id || '';
      const icon = document.createElement('span');
      icon.className = 'hub-favorite-icon';
      if (item.Favicon) icon.style.backgroundImage = `url("${item.Favicon}")`;
      const titleNode = document.createElement('span');
      titleNode.className = 'hub-favorite-title';
      titleNode.textContent = item.Title || item.Url;
      const urlNode = document.createElement('span');
      urlNode.className = 'hub-favorite-url';
      urlNode.textContent = item.Url || '';
      button.append(icon);
      if (editing) {
        button.append(createInlineFavoriteEditor(favoriteInlineEdit.value));
      } else {
        button.append(titleNode, urlNode);
      }
      button.addEventListener('click', () => {
        if (!editing) navigateToFavorite(item.Url);
      });
      button.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        showFavoriteContextMenu(event, item);
      });
      if (draggable) {
        button.addEventListener('dragstart', (event) => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/x-edge-favorite-id', item.Id || '');
          button.classList.add('dragging');
        });
        button.addEventListener('dragend', () => button.classList.remove('dragging'));
      }
      return button;
    };

    const createFolderButton = (id, name, custom) => {
      const folder = document.createElement('button');
      folder.className = 'hub-favorite-folder';
      folder.type = 'button';
      folder.dataset.folderId = id;
      const editing = custom && favoriteInlineEdit && favoriteInlineEdit.mode === 'rename' &&
        favoriteInlineEdit.id === id;
      if (editing) {
        folder.append(createInlineFavoriteEditor(favoriteInlineEdit.value));
      } else {
        folder.textContent = name;
      }
      folder.addEventListener('click', (event) => {
        event.stopPropagation();
        if (editing) return;
        hubFavoriteFolder = id;
        renderHubFavorites();
      });
      folder.addEventListener('dragover', (event) => {
        if (!event.dataTransfer.types.includes('text/x-edge-favorite-id')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        folder.classList.add('drag-target');
      });
      folder.addEventListener('dragleave', () => folder.classList.remove('drag-target'));
      folder.addEventListener('drop', (event) => {
        event.preventDefault();
        folder.classList.remove('drag-target');
        const favoriteId = event.dataTransfer.getData('text/x-edge-favorite-id');
        if (favoriteId) sendHostAction('favorites', 'move', { id: favoriteId, folderId: id });
      });
      if (custom) {
        folder.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          showFavoriteContextMenu(event, { Id: id, Title: name, IsFolder: true });
        });
      }
      return folder;
    };

    favoriteFolders
      .filter((folder) => (folder.ParentId || 'root') === hubFavoriteFolder)
      .forEach((folder) => hubList.append(createFolderButton(folder.Id, folder.Name, true)));

    const visibleItems = favoriteItems.filter((item) =>
      (item.FolderId || 'root') === hubFavoriteFolder);
    visibleItems.forEach((item) => hubList.append(createFavoriteItem(item, !folderOpen)));
    if (favoriteInlineEdit && favoriteInlineEdit.mode === 'create-folder' &&
        favoriteInlineEdit.parentId === hubFavoriteFolder) {
      const row = document.createElement('div');
      row.className = 'hub-favorite-folder hub-inline-folder';
      row.append(createInlineFavoriteEditor(favoriteInlineEdit.value));
      hubList.append(row);
    }
    hubEmpty.hidden = hubList.childElementCount > 0;
  }

  function renderFavorites(message) {
    favoriteItems = Array.isArray(message.items) ? message.items : [];
    favoriteFolders = Array.isArray(message.folders) ? message.folders : [];
    if (hubFavoriteFolder !== 'root' &&
        !favoriteFolders.some((folder) => folder.Id === hubFavoriteFolder)) {
      hubFavoriteFolder = 'root';
    }
    refreshFavoriteLocationOptions(favoriteLocation.value);
    renderHubFavorites();
    updateFavoriteButton();
  }

  function readingListGroupLabel(value) {
    const date = new Date(value || 0);
    const now = new Date();
    if (!Number.isNaN(date.getTime()) &&
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate()) {
      return '今天';
    }
    return Number.isNaN(date.getTime())
      ? '较早'
      : `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
  }

  function renderReadingList() {
    const list = document.querySelector('.hub-reading-list');
    const empty = document.querySelector('.hub-reading-list-empty');
    list.replaceChildren();
    let lastGroup = '';
    readingListItems.forEach((item) => {
      const group = readingListGroupLabel(item.CreatedAt);
      if (group !== lastGroup) {
        const heading = document.createElement('div');
        heading.className = 'hub-reading-group';
        heading.textContent = group;
        list.append(heading);
        lastGroup = group;
      }

      const button = document.createElement('button');
      button.className = 'hub-reading-item';
      button.type = 'button';
      const preview = document.createElement('span');
      preview.className = 'hub-reading-preview';
      if (item.Favicon) {
        preview.style.backgroundImage = `url("${item.Favicon}")`;
        preview.classList.add('has-image');
      }
      const editing = favoriteInlineEdit && favoriteInlineEdit.scope === 'reading-list' &&
        favoriteInlineEdit.mode === 'rename' && favoriteInlineEdit.id === item.Id;
      button.append(preview);
      if (editing) {
        button.append(createInlineFavoriteEditor(favoriteInlineEdit.value));
      } else {
        const title = document.createElement('span');
        title.className = 'hub-reading-title';
        title.textContent = item.Title || item.Url;
        button.append(title);
      }
      button.addEventListener('click', () => {
        if (!editing) navigateToFavorite(item.Url);
      });
      button.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        showFavoriteContextMenu(event, Object.assign({}, item, { ContextScope: 'reading-list' }));
      });
      list.append(button);
    });
    empty.hidden = readingListItems.length > 0;
  }

  function updateReadingList(message) {
    readingListItems = Array.isArray(message.items) ? message.items : [];
    renderReadingList();
  }

  function historyGroupFor(item) {
    const date = new Date(item.VisitedAt || 0);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    if (!Number.isNaN(date.getTime()) && now.getTime() - date.getTime() <= 3600000) {
      return { key: 'past-hour', label: '过去 1 小时' };
    }
    if (date >= today) return { key: 'today', label: `今天 - ${date.getMonth() + 1}/${date.getDate()}` };
    if (date >= yesterday) return { key: 'yesterday', label: `昨天 - ${date.getMonth() + 1}/${date.getDate()}` };
    if (Number.isNaN(date.getTime())) return { key: 'earlier', label: '更早' };
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const dateKey = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    return { key: `date-${dateKey}`, label: `${weekdays[date.getDay()]} - ${date.getMonth() + 1}/${date.getDate()}` };
  }

  function historyTime(value) {
    const date = new Date(value || 0);
    if (Number.isNaN(date.getTime())) return '';
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function showHistoryContextMenu(event, item) {
    historyContextItem = item;
    historyContextMenu.hidden = false;
    const domainButton = historyContextMenu.querySelector('[data-history-command="remove-domain"]');
    let domain = '';
    try { domain = new URL(item.Url).hostname; } catch (_) {}
    domainButton.textContent = domain ? `删除对 ${domain} 的所有访问` : '删除对此网站的所有访问';
    const bounds = browserWindow.getBoundingClientRect();
    const width = historyContextMenu.offsetWidth;
    const height = historyContextMenu.offsetHeight;
    historyContextMenu.style.left = `${Math.max(4, Math.min(event.clientX - bounds.left, bounds.width - width - 4))}px`;
    historyContextMenu.style.top = `${Math.max(4, Math.min(event.clientY - bounds.top, bounds.height - height - 4))}px`;
  }

  function hideHistoryContextMenu() {
    historyContextMenu.hidden = true;
    historyContextItem = null;
  }

  function renderHistory() {
    const list = document.querySelector('.hub-history-list');
    const empty = document.querySelector('.hub-history-empty');
    list.replaceChildren();
    const groups = [];
    historyItems.forEach((item) => {
      const descriptor = historyGroupFor(item);
      let group = groups.find((candidate) => candidate.key === descriptor.key);
      if (!group) {
        group = { key: descriptor.key, label: descriptor.label, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    });

    groups.forEach((group) => {
      const expanded = historyExpandedGroups.has(group.key);
      const header = document.createElement('div');
      header.className = 'hub-history-group-header';
      const toggle = document.createElement('button');
      toggle.className = 'hub-history-group-toggle';
      toggle.type = 'button';
      const toggleGlyph = document.createElement('span');
      toggleGlyph.className = 'mdl-glyph hub-history-toggle-glyph';
      toggleGlyph.textContent = expanded ? '\uE70E' : '\uE76C';
      toggle.append(toggleGlyph, document.createTextNode(`  ${group.label}`));
      toggle.addEventListener('click', (event) => {
        event.stopPropagation();
        if (expanded) historyExpandedGroups.delete(group.key);
        else historyExpandedGroups.add(group.key);
        renderHistory();
      });
      const clear = document.createElement('button');
      clear.className = 'hub-history-remove-group mdl-glyph';
      clear.type = 'button';
      clear.textContent = '\uE711';
      clear.setAttribute('aria-label', `删除${group.label}`);
      clear.addEventListener('click', (event) => {
        event.stopPropagation();
        sendHostAction('history', 'remove-many', { ids: group.items.map((item) => item.Id).join(',') });
      });
      header.append(toggle, clear);
      list.append(header);
      if (!expanded) return;

      group.items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'hub-history-item';
        const open = document.createElement('button');
        open.className = 'hub-history-open';
        open.type = 'button';
        const icon = document.createElement('span');
        icon.className = 'hub-history-icon';
        if (item.Favicon) {
          icon.style.backgroundImage = `url("${item.Favicon}")`;
          icon.classList.add('has-image');
        }
        const text = document.createElement('span');
        text.className = 'hub-history-text';
        const title = document.createElement('span');
        title.className = 'hub-history-title';
        title.textContent = item.Title || item.Url;
        const url = document.createElement('span');
        url.className = 'hub-history-url';
        try { url.textContent = new URL(item.Url).host; } catch (_) { url.textContent = item.Url || ''; }
        text.append(title, url);
        const time = document.createElement('span');
        time.className = 'hub-history-time';
        time.textContent = historyTime(item.VisitedAt);
        open.append(icon, text, time);
        open.addEventListener('click', () => navigateToFavorite(item.Url));
        const remove = document.createElement('button');
        remove.className = 'hub-history-remove mdl-glyph';
        remove.type = 'button';
        remove.textContent = '\uE711';
        remove.setAttribute('aria-label', '删除此历史记录');
        remove.addEventListener('click', (event) => {
          event.stopPropagation();
          sendHostAction('history', 'remove', { id: item.Id });
        });
        row.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          showHistoryContextMenu(event, item);
        });
        row.append(open, remove);
        list.append(row);
      });
    });
    empty.hidden = historyItems.length > 0;
  }

  function updateHistory(message) {
    historyItems = Array.isArray(message.items) ? message.items : [];
    renderHistory();
  }

  function formatDownloadBytes(value) {
    const bytes = Number(value) || 0;
    if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(1)} GB`;
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  }

  function downloadPercent(item) {
    return item.TotalBytes > 0
      ? Math.max(0, Math.min(100, Math.round(item.ReceivedBytes * 100 / item.TotalBytes)))
      : 0;
  }

  function downloadStateText(item) {
    const percent = downloadPercent(item);
    if (item.State === 'paused') return `${formatDownloadBytes(item.ReceivedBytes)}  已暂停 - ${percent}%`;
    if (item.State === 'resuming') return '正在恢复...';
    if (item.State === 'completed') return `${formatDownloadBytes(item.TotalBytes || item.ReceivedBytes)}  已完成`;
    if (item.State === 'canceled') return '已取消';
    if (item.State === 'failed') return '下载失败';
    return item.TotalBytes > 0
      ? `${formatDownloadBytes(item.ReceivedBytes)} / ${formatDownloadBytes(item.TotalBytes)} - ${percent}%`
      : `${formatDownloadBytes(item.ReceivedBytes)} 已下载`;
  }

  function sendDownloadAction(action, item) {
    sendHostAction('downloads', action, item ? { id: item.Id } : {});
  }

  function showDownloadsPanel() {
    moreMenu.hidden = true;
    closeSettings();
    selectHubPage('downloads');
    setHubState(true, false);
    sendHostAction('downloads', 'refresh');
  }

  function showDownloadContextMenu(event, item) {
    downloadContextItem = item;
    downloadContextMenu.hidden = false;
    const unavailable = item.FileExists === false;
    const active = item.State === 'downloading' || item.State === 'paused' || item.State === 'resuming';
    downloadContextMenu.querySelector('[data-download-command="open-file"]').hidden = unavailable || item.State !== 'completed';
    downloadContextMenu.querySelector('[data-download-command="open-folder"]').hidden = unavailable;
    downloadContextMenu.querySelector('[data-download-command="pause"]').hidden = unavailable || item.State !== 'downloading';
    downloadContextMenu.querySelector('[data-download-command="resume"]').hidden = unavailable || item.State !== 'paused';
    downloadContextMenu.querySelector('[data-download-command="cancel"]').hidden = unavailable || !active;
    const bounds = browserWindow.getBoundingClientRect();
    const width = downloadContextMenu.offsetWidth;
    const height = downloadContextMenu.offsetHeight;
    downloadContextMenu.style.left = `${Math.max(4, Math.min(event.clientX - bounds.left, bounds.width - width - 4))}px`;
    downloadContextMenu.style.top = `${Math.max(4, Math.min(event.clientY - bounds.top, bounds.height - height - 4))}px`;
  }

  function hideDownloadContextMenu() {
    downloadContextMenu.hidden = true;
    downloadContextItem = null;
  }

  function makeDownloadButton(label, action, item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (action === 'show-downloads') showDownloadsPanel();
      else sendDownloadAction(action, item);
    });
    return button;
  }

  function renderDownloadShelf() {
    if (downloadPrompt) {
      downloadShelf.hidden = false;
      if (!downloadShelfReported) {
        downloadShelfReported = true;
        sendHostAction('shell', 'download-shelf-changed', { enabled: true });
      }
      const status = downloadShelf.querySelector('.download-shelf-status');
      const detail = downloadShelf.querySelector('.download-shelf-detail');
      const actions = downloadShelf.querySelector('.download-shelf-actions');
      let sourceHost = '';
      try { sourceHost = new URL(downloadPrompt.SourceUrl).host; } catch (_) {}
      status.textContent = `是否要保存 ${downloadPrompt.FileName}？`;
      detail.textContent = [sourceHost, downloadPrompt.TotalBytes > 0 ? formatDownloadBytes(downloadPrompt.TotalBytes) : '']
        .filter(Boolean).join('  ');
      actions.replaceChildren(
        makeDownloadButton('保存', 'save', downloadPrompt),
        makeDownloadButton('另存为', 'save-as', downloadPrompt),
        makeDownloadButton('取消', 'cancel-prompt', downloadPrompt));
      return;
    }
    const item = downloadShelfActiveId
      ? downloadItems.find((candidate) => candidate.Id === downloadShelfActiveId)
      : null;
    if (!item || downloadShelfDismissedId === item.Id) {
      downloadShelf.hidden = true;
      if (downloadShelfReported) {
        downloadShelfReported = false;
        sendHostAction('shell', 'download-shelf-changed', { enabled: false });
      }
      return;
    }
    downloadShelf.hidden = false;
    if (!downloadShelfReported) {
      downloadShelfReported = true;
      sendHostAction('shell', 'download-shelf-changed', { enabled: true });
    }
    const status = downloadShelf.querySelector('.download-shelf-status');
    const detail = downloadShelf.querySelector('.download-shelf-detail');
    const actions = downloadShelf.querySelector('.download-shelf-actions');
    let sourceHost = '';
    try { sourceHost = new URL(item.SourceUrl).host; } catch (_) {}
    const percent = downloadPercent(item);
    if (item.State === 'paused') status.textContent = `${item.FileName} 下载已暂停。`;
    else if (item.State === 'resuming') status.textContent = '正在恢复...';
    else if (item.State === 'completed') status.textContent = `${item.FileName} 下载已完成。`;
    else if (item.State === 'failed') status.textContent = `${item.FileName} 下载失败。`;
    else if (item.State === 'canceled') status.textContent = `${item.FileName} 下载已取消。`;
    else status.textContent = `已从 ${sourceHost} 下载 ${item.FileName} 的 ${percent}%`;
    detail.textContent = item.State === 'downloading' ? downloadStateText(item) : '';
    actions.replaceChildren();
    if (item.State === 'downloading') {
      actions.append(makeDownloadButton('暂停', 'pause', item), makeDownloadButton('取消', 'cancel', item));
    } else if (item.State === 'paused') {
      actions.append(
        makeDownloadButton('继续', 'resume', item),
        makeDownloadButton('取消', 'cancel', item),
        makeDownloadButton('查看下载', 'show-downloads', item));
    } else if (item.State === 'resuming') {
      actions.append(makeDownloadButton('查看下载', 'show-downloads', item));
    } else if (item.State === 'completed') {
      actions.append(makeDownloadButton('打开文件', 'open-file', item), makeDownloadButton('打开文件夹', 'open-folder', item));
    } else {
      actions.append(makeDownloadButton('查看下载', 'show-downloads', item));
    }
  }

  function renderDownloads() {
    const list = document.querySelector('.hub-downloads-list');
    const empty = document.querySelector('.hub-downloads-empty');
    list.replaceChildren();
    downloadItems.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'hub-download-item';
      const unavailable = item.FileExists === false;
      row.classList.toggle('unavailable', unavailable);
      const name = document.createElement('span');
      name.className = 'hub-download-name';
      name.textContent = item.FileName || 'download';
      const source = document.createElement('span');
      source.className = 'hub-download-source';
      try { source.textContent = new URL(item.SourceUrl).host; } catch (_) { source.textContent = item.SourceUrl || ''; }
      const progress = document.createElement('span');
      progress.className = 'hub-download-progress';
      const bar = document.createElement('span');
      bar.style.width = `${downloadPercent(item)}%`;
      progress.append(bar);
      const state = document.createElement('span');
      state.className = 'hub-download-state';
      state.textContent = unavailable ? '文件已删除' : downloadStateText(item);
      const controls = document.createElement('span');
      controls.className = 'hub-download-controls';
      if (unavailable) {
        const remove = makeDownloadButton('\uE711', 'remove', item);
        remove.className = 'hub-download-remove mdl-glyph';
        remove.setAttribute('aria-label', '从列表中删除');
        controls.append(remove);
      } else if (item.State === 'paused') controls.append(makeDownloadButton('▷', 'resume', item));
      else if (item.State === 'downloading') controls.append(makeDownloadButton('Ⅱ', 'pause', item));
      else if (item.State === 'completed') controls.append(makeDownloadButton('打开', 'open-file', item));
      if (!unavailable && (item.State === 'downloading' || item.State === 'paused' || item.State === 'resuming')) {
        const cancel = makeDownloadButton('取消', 'cancel', item);
        cancel.className = 'hub-download-cancel';
        controls.append(cancel);
      }
      row.append(name, source, progress, state, controls);
      row.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        showDownloadContextMenu(event, item);
      });
      list.append(row);
    });
    empty.hidden = downloadItems.length > 0;
    renderDownloadShelf();
  }

  function updateDownloads(message) {
    const incomingItems = Array.isArray(message.items) ? message.items : [];
    const previousIds = new Set(downloadItems.map((item) => item.Id));
    if (!downloadsInitialized) {
      downloadsInitialized = true;
      const currentItem = incomingItems.find((item) => item.CurrentSession === true);
      if (currentItem) downloadShelfActiveId = currentItem.Id;
    } else {
      const newItem = incomingItems.find((item) =>
        item.CurrentSession === true && item.Id && !previousIds.has(item.Id));
      if (newItem) {
        downloadShelfActiveId = newItem.Id;
        downloadShelfDismissedId = '';
      }
    }
    downloadItems = incomingItems;
    if (downloadShelfActiveId && !downloadItems.some((item) => item.Id === downloadShelfActiveId)) {
      downloadShelfActiveId = '';
    }
    renderDownloads();
  }

  function updateWindowState(maximized, fullscreen, accentColor) {
    body.dataset.maximized = String(Boolean(maximized));
    body.dataset.fullscreen = String(Boolean(fullscreen));
    if (/^#[0-9a-f]{6}$/i.test(accentColor || '')) {
      document.documentElement.style.setProperty('--windows-accent-color', accentColor);
    }
    document.querySelector('.maximize-window').setAttribute(
      'aria-label',
      maximized ? '还原' : '最大化',
    );
  }

  function updateWindowMode(message) {
    const inPrivate = Boolean(message.inPrivate);
    body.dataset.inprivate = String(inPrivate);
    if (!inPrivate) return;

    tabElements().forEach((tab, index) => {
      if (index > 0) {
        tab.remove();
      }
    });

    const activeTab = tabs.querySelector('.tab');
    if (activeTab) {
      activeTab.classList.add('active');
      activeTab.dataset.tabId = '1';
      activeTab.querySelector('.tab-title').textContent = 'InPrivate';
      activeTab.querySelector('.tab-main').setAttribute('aria-selected', 'true');
    }
    addressBar.value = '';
    activeAddress = '';
    updateAddressInputState();
  }

  function focusAddressFromContent(message) {
    if (message.inPrivate) {
      body.dataset.inprivateAddress = 'true';
    } else if (message.newTab) {
      body.dataset.newtabAddress = 'true';
    }
    if (message.inPrivate || message.newTab) {
      activeAddress = '';
      activeSecure = false;
      activeSecurityHost = '';
      addressBar.value = '';
      addressForm.classList.remove('address-editing');
      updateAddressInputState();
    }
    // 与 Edge/Chrome 的 Ctrl+L 一致：聚焦地址栏时全选，直接输入即可替换原地址。
    requestAnimationFrame(() => {
      addressBar.focus();
      addressBar.select();
    });
  }

  function tabElements() {
    return Array.from(tabs.querySelectorAll('.tab'));
  }

  function activateTab(tab, notifyHost = true) {
    tabElements().forEach((candidate) => {
      const active = candidate === tab;
      candidate.classList.toggle('active', active);
      candidate.querySelector('.tab-main').setAttribute('aria-selected', String(active));
    });
    showNoteModeForTab(tab.dataset.tabId);
    if (notifyHost) {
      sendHostAction('tabs', 'activate', { tabId: tab.dataset.tabId });
      if (!findBar.hidden) requestFind('start');
    }
  }

  function activeTabId() {
    const activeTab = tabs.querySelector('.tab.active');
    return activeTab ? activeTab.dataset.tabId : null;
  }

  function bumpNextTabId(tabId) {
    const numeric = Number(tabId);
    if (Number.isFinite(numeric) && numeric >= nextTabId) {
      nextTabId = numeric + 1;
    }
  }

  function setTabTitle(tab, title) {
    if (!tab) return;
    const titleNode = tab.querySelector('.tab-title');
    const tabButton = tab.querySelector('.tab-main');
    if (!titleNode || !tabButton) return;
    if (title !== undefined && title !== null && title !== '') {
      titleNode.textContent = title;
    }
    tabButton.title = titleNode.textContent;
  }

  function createTabElement(tabId, title) {
    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.dataset.tabId = String(tabId);
    tab.innerHTML = `
      <button class="tab-main" type="button" role="tab" aria-selected="false">
        <span class="page-icon" aria-hidden="true"></span>
        <span class="tab-audio" role="button" aria-label="将此标签页静音" title="将此标签页静音" aria-hidden="true"></span>
        <span class="tab-title"></span>
      </button>
      <button class="tab-close mdl-glyph" type="button" aria-label="关闭标签页">&#xE8BB;</button>
    `;
    tab.querySelector('.tab-title').textContent = title || '新建标签页';
    setTabTitle(tab);
    tabs.append(tab);
    bindTab(tab);
    bumpNextTabId(tab.dataset.tabId);
    return tab;
  }

  function addShellTab(message) {
    let tab = tabElements().find((candidate) => candidate.dataset.tabId === String(message.tabId));
    if (!tab) {
      tab = createTabElement(message.tabId, message.title);
    } else if (message.title) {
      setTabTitle(tab, message.title);
    }

    if (message.activate) {
      activateTab(tab, false);
    }

    updateTabState(message);
  }

  function updateTabState(message) {
    const tab = tabElements().find((candidate) => candidate.dataset.tabId === String(message.tabId));
    if (!tab) return;

    if (message.title) {
      setTabTitle(tab, message.title);
    }

    const pageIcon = tab.querySelector('.page-icon');
    if (pageIcon && message.favicon !== undefined) {
      pageIcon.style.backgroundImage = message.favicon ? `url("${message.favicon}")` : '';
      pageIcon.classList.toggle('has-image', Boolean(message.favicon));
    }

    const playingAudio = Boolean(message.playingAudio);
    const muted = Boolean(message.muted);
    const audioButton = tab.querySelector('.tab-audio');
    tab.classList.toggle('has-audio', playingAudio || muted);
    tab.classList.toggle('is-muted', muted);
    if (audioButton) {
      const label = muted ? '取消此标签页静音' : '将此标签页静音';
      audioButton.setAttribute('aria-label', label);
      audioButton.setAttribute('title', label);
      audioButton.setAttribute('aria-hidden', String(!(playingAudio || muted)));
      audioButton.tabIndex = playingAudio || muted ? 0 : -1;
    }

    if (!tab.classList.contains('active')) return;

    const isNewTab = !message.url && message.title === '新建标签页';
    body.dataset.newtab = String(isNewTab);
    if (!isNewTab) delete body.dataset.newtabAddress;

    activeAddress = message.url || '';
    activeTitle = message.title || activeAddress;
    activeFavicon = message.favicon || '';
    activeSecure = Boolean(message.secure);
    activeSecurityHost = message.securityHost || hostFromAddress(activeAddress);
    if (document.activeElement !== addressBar) {
      addressBar.value = activeAddress;
    }
    updateAddressInputState();
    updateSecurityPanel();
    updateFavoriteButton();
    backButton.disabled = !message.canGoBack;
    forwardButton.disabled = !message.canGoForward;
    setZoomValue(message.zoom);
    const readingActive = Boolean(message.readingActive);
    readingButton.disabled = !Boolean(message.readingAvailable) && !readingActive;
    readingButton.classList.toggle('active', readingActive);
    readingButton.setAttribute('aria-pressed', String(readingActive));
    readingButton.setAttribute('aria-label', readingActive ? '退出阅读视图' : '阅读视图');
    readingButton.title = readingActive ? '退出阅读视图' : '阅读视图';
    refreshButton.setAttribute('aria-label', message.loading ? '停止' : '刷新');
    refreshButton.classList.toggle('loading', Boolean(message.loading));
  }

  function createTab() {
    const shellTab = createTabElement(String(nextTabId++), '新建标签页');
    sendHostAction('tabs', 'create', { tabId: shellTab.dataset.tabId, activate: true });
    activateTab(shellTab, false);
    return;

    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.dataset.tabId = String(nextTabId++);
    tab.innerHTML = `
      <button class="tab-main" type="button" role="tab" aria-selected="false">
        <span class="page-icon" aria-hidden="true"></span>
        <span class="tab-audio" role="button" aria-label="将此标签页静音" title="将此标签页静音" aria-hidden="true"></span>
        <span class="tab-title">新建标签页</span>
      </button>
      <button class="tab-close mdl-glyph" type="button" aria-label="关闭标签页">&#xE8BB;</button>
    `;
    tabs.append(tab);
    sendHostAction('tabs', 'create', { tabId: tab.dataset.tabId });
    bindTab(tab);
    activateTab(tab);
  }

  function requestClose() {
    if (tabElements().length > 1) {
      modalLayer.hidden = false;
      syncOverlayState();
      return;
    }
    closePrototype();
  }

  function closePrototype() {
    if (!sendWindowAction('close-confirmed')) {
      window.close();
    }
  }

  function closeTab(tab) {
    const allTabs = tabElements();
    if (allTabs.length === 1) {
      requestClose();
      return;
    }

    const wasActive = tab.classList.contains('active');
    const index = allTabs.indexOf(tab);
    const tabId = tab.dataset.tabId;
    tab.remove();
    sendHostAction('tabs', 'close', { tabId });

    if (wasActive) {
      const remaining = tabElements();
      activateTab(remaining[Math.min(index, remaining.length - 1)]);
    }
  }

  let tabDragState = null;

  function reorderTab(tab, clientX) {
    const siblings = tabElements().filter((candidate) => candidate !== tab);
    const target = siblings.find((candidate) => {
      const rect = candidate.getBoundingClientRect();
      return clientX < rect.left + rect.width / 2;
    });
    if (target) {
      tabs.insertBefore(tab, target);
    } else {
      const newTab = tabs.querySelector('.new-tab');
      tabs.insertBefore(tab, newTab || null);
    }
  }

  function detachTabFromShell(tab) {
    const allTabs = tabElements();
    const wasActive = tab.classList.contains('active');
    if (allTabs.length === 1) {
      createTab();
    }

    tab.remove();
    sendHostAction('tabs', 'detach', { tabId: tab.dataset.tabId });

    if (wasActive) {
      const remaining = tabElements();
      if (remaining.length) {
        activateTab(remaining[Math.min(allTabs.indexOf(tab), remaining.length - 1)]);
      }
    }
  }

  function bindTab(tab) {
    const tabMain = tab.querySelector('.tab-main');
    const audioButton = tab.querySelector('.tab-audio');
    if (audioButton) {
      const toggleMute = (event) => {
        event.preventDefault();
        event.stopPropagation();
        sendHostAction('tabs', 'toggle-mute', { tabId: tab.dataset.tabId });
      };
      audioButton.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
      });
      audioButton.addEventListener('click', toggleMute);
      audioButton.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') toggleMute(event);
      });
    }
    tabMain.addEventListener('click', (event) => {
      if (tabDragState && tabDragState.suppressClick) {
        tabDragState.suppressClick = false;
        event.preventDefault();
        return;
      }
      activateTab(tab);
    });
    tabMain.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      tabDragState = {
        tab,
        startX: event.clientX,
        startY: event.clientY,
        dragging: false,
        detached: false,
        suppressClick: false,
      };
    });
    tab.querySelector('.tab-close').addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(tab);
    });
  }

  document.addEventListener('pointermove', (event) => {
    if (!tabDragState || tabDragState.detached) return;
    const distance = Math.hypot(
      event.clientX - tabDragState.startX,
      event.clientY - tabDragState.startY,
    );
    if (!tabDragState.dragging && distance < 6) return;

    tabDragState.dragging = true;
    tabDragState.suppressClick = true;
    tabDragState.tab.classList.add('dragging');
    event.preventDefault();

    const tabStrip = tabs.getBoundingClientRect();
    if (event.clientY < tabStrip.top - 12 || event.clientY > tabStrip.bottom + 12) {
      tabDragState.detached = true;
      detachTabFromShell(tabDragState.tab);
      tabDragState.tab.classList.remove('dragging');
      return;
    }

    reorderTab(tabDragState.tab, event.clientX);
  });

  document.addEventListener('pointerup', () => {
    if (!tabDragState) return;
    if (tabDragState.dragging && !tabDragState.detached) {
      tabDragState.tab.classList.remove('dragging');
      // 拖动排序后把新的标签顺序告诉宿主（会话恢复、关闭其他标签页都按这个顺序）。
      sendHostAction('tabs', 'reorder', { ids: tabElements().map((tab) => tab.dataset.tabId).join(',') });
    }
    tabDragState = null;
  });

  function hideFlyouts() {
    moreMenu.hidden = true;
    if (window.__microClose) window.__microClose();
    closeSettings();
    securityPanel.hidden = true;
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    hideFavoriteContextMenu();
    closeHub();
    moreButton.setAttribute('aria-expanded', 'false');
    syncOverlayState();
  }

  [
    'resize-top',
    'resize-right',
    'resize-bottom',
    'resize-left',
    'resize-top-left',
    'resize-top-right',
    'resize-bottom-left',
    'resize-bottom-right',
  ].forEach((action) => {
    const handle = document.createElement('div');
    handle.className = `resize-handle ${action}`;
    handle.setAttribute('aria-hidden', 'true');
    handle.addEventListener('mousedown', (event) => {
      if (event.button !== 0 || body.dataset.maximized === 'true') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      sendWindowAction(action);
    });
    body.append(handle);
  });

  addressBar.placeholder = '搜索或输入网址';
  updateAddressInputState();
  tabElements().forEach(bindTab);
  sendHostAction('tabs', 'activate', { tabId: document.querySelector('.tab.active').dataset.tabId });
  newTabButton.addEventListener('click', createTab);

  addressForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const tabId = activeTabId();
    if (!tabId) return;
    if (addressSuggestionIndex >= 0 && activateAddressSuggestion(addressSuggestionIndex)) return;
    sendHostAction('tabs', 'navigate', { tabId, url: addressBar.value });
    closeAddressSuggestions();
    addressBar.blur();
  });

  addressBar.addEventListener('focus', () => {
    securityPanel.hidden = true;
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    syncOverlayState();
    if (body.dataset.newtab === 'true' && body.dataset.newtabAddress !== 'true') {
      body.dataset.newtabAddress = 'true';
      sendHostAction('newtab', 'focus-address');
    }
    if (body.dataset.inprivate === 'true' && body.dataset.inprivateAddress !== 'true') {
      body.dataset.inprivateAddress = 'true';
      sendHostAction('inprivate', 'focus-address');
    }
    if (activeAddress) {
      addressBar.value = activeAddress;
      addressForm.classList.add('address-editing');
      addressFocusPristine = true;
    } else {
      addressForm.classList.remove('address-editing');
      addressFocusPristine = false;
    }
    updateAddressInputState();
    if (activeAddress) addressBar.select();
    else addressBar.setSelectionRange(0, 0);
    renderAddressSuggestions();
  });
  addressBar.addEventListener('input', () => {
    addressFocusPristine = false;
    addressForm.classList.add('address-editing');
    updateAddressInputState();
    renderAddressSuggestions();
  });
  addressBar.addEventListener('mouseup', (event) => {
    if (!addressFocusPristine || !activeAddress) return;
    event.preventDefault();
    addressBar.select();
  });
  addressBar.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && addressSuggestionItems.length) {
      event.preventDefault();
      setAddressSuggestionIndex(addressSuggestionIndex + 1);
      return;
    }
    if (event.key === 'ArrowUp' && addressSuggestionItems.length) {
      event.preventDefault();
      setAddressSuggestionIndex(addressSuggestionIndex - 1);
      return;
    }
    if (event.key === 'Escape') {
      closeAddressSuggestions();
      addressBar.value = activeAddress;
      addressForm.classList.remove('address-editing');
      updateAddressInputState();
      if (body.dataset.inprivate === 'true' && activeAddress === '') {
        delete body.dataset.inprivateAddress;
        sendHostAction('inprivate', 'restore-start');
      }
      if (body.dataset.newtab === 'true' && body.dataset.newtabAddress === 'true') {
        delete body.dataset.newtabAddress;
        sendHostAction('newtab', 'restore-start');
      }
      addressBar.blur();
    }
  });

  addressBar.addEventListener('blur', () => {
    addressFocusPristine = false;
    closeAddressSuggestions();
    if (!addressBar.value.trim()) {
      addressBar.value = activeAddress;
      addressForm.classList.remove('address-editing');
      updateAddressInputState();
      if (body.dataset.newtab === 'true' && body.dataset.newtabAddress === 'true') {
        delete body.dataset.newtabAddress;
        sendHostAction('newtab', 'restore-start');
      }
      if (body.dataset.inprivate === 'true' && body.dataset.inprivateAddress === 'true') {
        delete body.dataset.inprivateAddress;
        sendHostAction('inprivate', 'restore-start');
      }
    }
  });

  window.addEventListener('resize', positionAddressSuggestions);

  backButton.addEventListener('click', () => {
    sendHostAction('tabs', 'go-back', { tabId: activeTabId() });
  });
  forwardButton.addEventListener('click', () => {
    sendHostAction('tabs', 'go-forward', { tabId: activeTabId() });
  });
  refreshButton.addEventListener('click', () => {
    sendHostAction('tabs', 'reload', { tabId: activeTabId() });
  });
  homeButton.addEventListener('click', () => {
    sendHostAction('tabs', 'home', { tabId: activeTabId() });
  });
  readingButton.addEventListener('click', () => {
    if (readingButton.disabled) return;
    sendHostAction('reading-view', 'toggle', { tabId: activeTabId() });
  });
  favoriteFlyoutTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const page = tab.dataset.favoritePage;
      selectFavoriteFlyoutPage(page);
      if (page === 'reading-list') {
        confirmFavoriteButton.textContent = '添加';
        cancelFavoriteButton.textContent = '取消';
      } else {
        setFavoriteFolderMode(false);
      }
    });
  });

  favoriteButton.addEventListener('click', () => {
    if (!favoriteFlyout.hidden) {
      closeFavoriteFlyout();
      return;
    }
    if (!activeAddress) return;

    moreMenu.hidden = true;
    closeSettings();
    securityPanel.hidden = true;
    closeHub();
    moreButton.setAttribute('aria-expanded', 'false');
    const existing = favoriteItems.find((item) =>
      normalizeFavoriteUrl(item.Url) === normalizeFavoriteUrl(activeAddress));
    openFavoriteEditor(existing, false);
  });

  document.querySelector('.clear-favorite-name').addEventListener('click', () => {
    favoriteName.value = '';
    favoriteName.focus();
  });

  createFavoriteFolderButton.addEventListener('click', () => {
    setFavoriteFolderMode(true);
  });

  cancelFavoriteButton.addEventListener('click', () => {
    const selectedPage = document.querySelector('.favorite-flyout-tab.active').dataset.favoritePage;
    if (selectedPage === 'reading-list') {
      closeFavoriteFlyout();
      return;
    }
    if (favoriteFolderMode) {
      setFavoriteFolderMode(false);
      return;
    }
    if (favoriteEditingItem) {
      sendHostAction('favorites', 'remove', { id: favoriteEditingItem.Id });
    }
    closeFavoriteFlyout();
  });

  confirmFavoriteButton.addEventListener('click', () => {
    const selectedPage = document.querySelector('.favorite-flyout-tab.active').dataset.favoritePage;
    if (selectedPage === 'favorite') {
      if (favoriteFolderMode) {
        const name = favoriteFolderName.value.trim();
        if (!name) {
          favoriteFolderName.focus();
          return;
        }
        sendHostAction('favorites', 'create-folder', {
          title: name,
          folderId: favoriteLocation.value,
        });
      } else if (favoriteEditingItem && favoriteEditingItem.IsFolder) {
        sendHostAction('favorites', 'rename', {
          id: favoriteEditingItem.Id,
          title: favoriteName.value,
        });
      } else {
        sendHostAction('favorites', 'add', {
          tabId: activeTabId(),
          title: favoriteName.value,
          url: favoriteEditingItem ? favoriteEditingItem.Url : activeAddress,
          favicon: favoriteEditingItem ? favoriteEditingItem.Favicon : activeFavicon,
          folderId: favoriteLocation.value,
        });
      }
    } else if (selectedPage === 'reading-list') {
      sendHostAction('reading-list', 'add', {
        tabId: activeTabId(),
        title: readingListName.value,
        url: activeAddress,
        favicon: activeFavicon,
      });
    }
    closeFavoriteFlyout();
  });

  favoriteContextMenu.addEventListener('click', (event) => {
    event.stopPropagation();
    const commandButton = event.target.closest('[data-favorite-command]');
    if (!commandButton || !favoriteContextItem) return;
    const item = favoriteContextItem;
    const command = commandButton.dataset.favoriteCommand;
    hideFavoriteContextMenu();
    if (command === 'open-new-tab') {
      sendHostAction(item.ContextScope || 'favorites', 'open-new-tab', { url: item.Url });
      if (!hubPinned) closeHub();
    } else if (command === 'create-folder') {
      beginFavoriteInlineCreate();
    } else if (command === 'rename') {
      if (item.ContextScope === 'reading-list') {
        beginReadingListInlineRename(item);
      } else {
        beginFavoriteInlineRename(item);
      }
    } else if (command === 'remove') {
      sendHostAction(item.ContextScope || 'favorites', 'remove', { id: item.Id });
    }
  });

  historyContextMenu.addEventListener('click', (event) => {
    event.stopPropagation();
    const button = event.target.closest('[data-history-command]');
    if (!button || !historyContextItem) return;
    const item = historyContextItem;
    const command = button.dataset.historyCommand;
    hideHistoryContextMenu();
    if (command === 'open-new-tab' || command === 'open-new-window') {
      sendHostAction('history', command, { url: item.Url });
      if (!hubPinned) closeHub();
    } else if (command === 'remove') {
      sendHostAction('history', 'remove', { id: item.Id });
    } else if (command === 'remove-domain') {
      let domain = '';
      try { domain = new URL(item.Url).hostname; } catch (_) {}
      if (domain) sendHostAction('history', 'remove-domain', { domain });
    }
  });

  downloadContextMenu.addEventListener('click', (event) => {
    event.stopPropagation();
    const button = event.target.closest('[data-download-command]');
    if (!button || !downloadContextItem) return;
    const item = downloadContextItem;
    const command = button.dataset.downloadCommand;
    hideDownloadContextMenu();
    sendDownloadAction(command, item);
  });

  document.querySelector('.open-downloads-folder').addEventListener('click', () => {
    sendHostAction('downloads', 'open-folder');
  });

  downloadShelf.querySelector('.download-shelf-close').addEventListener('click', () => {
    if (downloadPrompt) {
      sendDownloadAction('cancel-prompt', downloadPrompt);
      return;
    }
    const item = downloadItems.find((candidate) =>
      candidate.State === 'downloading' || candidate.State === 'paused' || candidate.State === 'resuming') ||
      downloadItems[0];
    downloadShelfDismissedId = item ? item.Id : '';
    downloadShelf.hidden = true;
    downloadShelfReported = false;
    sendHostAction('shell', 'download-shelf-changed', { enabled: false });
  });

  document.querySelector('.clear-all-history').addEventListener('click', () => {
    clearDataPanel.hidden = false;
  });

  document.querySelector('.open-clear-data-settings').addEventListener('click', (event) => {
    event.stopPropagation();
    settingsPanel.hidden = true;
    importFavoritesPanel.hidden = true;
    settingsClearDataPanel.hidden = false;
    syncOverlayState();
  });

  document.querySelector('.clear-data-back').addEventListener('click', () => {
    clearDataPanel.hidden = true;
  });

  document.querySelector('.settings-clear-data-back').addEventListener('click', () => {
    settingsClearDataPanel.hidden = true;
    settingsPanel.hidden = false;
    syncOverlayState();
  });

  settingsClearDataPin.addEventListener('click', () => {
    if (settingsPinned) closeSettings();
    else setSettingsPinned(true);
  });

  document.querySelector('.open-advanced-settings').addEventListener('click', (event) => {
    event.stopPropagation();
    settingsPanel.hidden = true;
    importFavoritesPanel.hidden = true;
    settingsClearDataPanel.hidden = true;
    advancedSettingsPanel.hidden = false;
    syncOverlayState();
  });

  document.querySelector('.advanced-settings-back').addEventListener('click', () => {
    advancedSettingsPanel.hidden = true;
    settingsPanel.hidden = false;
    syncOverlayState();
  });

  advancedSettingsPin.addEventListener('click', () => {
    if (settingsPinned) closeSettings();
    else setSettingsPinned(true);
  });

  function searchProviderLabel(provider) {
    try {
      const host = new URL(String(provider.urlTemplate || '').replace('{searchTerms}', 'test')).hostname;
      return `${provider.name} (${host})`;
    } catch {
      return provider.name || '';
    }
  }

  function renderSearchProviders() {
    const providers = Array.isArray(browserSettings.searchProviders) ? browserSettings.searchProviders : [];
    const selected = providers.find((provider) => provider.id === browserSettings.searchEngine) || providers[0];
    searchProviderPickerValue.textContent = selected ? searchProviderLabel(selected) : '<新增>';
    searchProviderPickerList.replaceChildren();
    providers.forEach((provider) => {
      const row = document.createElement('div');
      row.className = 'search-provider-picker-row';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(provider.id === browserSettings.searchEngine));

      const choose = document.createElement('button');
      choose.className = 'search-provider-picker-choice';
      choose.type = 'button';
      choose.textContent = searchProviderLabel(provider);
      choose.addEventListener('click', () => {
        browserSettings.searchEngine = provider.id;
        closeSearchProviderList();
        renderSearchProviders();
        sendHostAction('settings', 'set', { key: 'search-engine', value: provider.id });
      });

      const remove = document.createElement('button');
      remove.className = 'search-provider-picker-remove mdl-glyph';
      remove.type = 'button';
      remove.textContent = '\uE711';
      remove.setAttribute('aria-label', `删除 ${provider.name}`);
      remove.title = `删除 ${provider.name}`;
      remove.addEventListener('click', (event) => {
        event.stopPropagation();
        sendHostAction('settings', 'set', {
          key: 'search-provider-delete',
          value: JSON.stringify({ name: provider.name, urlTemplate: provider.urlTemplate }),
        });
        browserSettings.searchProviders = providers.filter((item) => item.id !== provider.id);
        if (browserSettings.searchEngine === provider.id) {
          browserSettings.searchEngine = browserSettings.searchProviders[0]?.id || '';
        }
        renderSearchProviders();
      });
      row.append(choose, remove);
      searchProviderPickerList.append(row);
    });

    const add = document.createElement('button');
    add.className = 'search-provider-picker-add';
    add.type = 'button';
    add.setAttribute('role', 'option');
    add.textContent = '<新增>';
    add.addEventListener('click', () => {
      closeSearchProviderList();
      openSearchProviderEditor();
    });
    searchProviderPickerList.append(add);
  }

  function closeSearchProviderList() {
    searchProviderPickerList.hidden = true;
    searchProviderPickerButton.setAttribute('aria-expanded', 'false');
  }

  searchProviderPickerButton.addEventListener('click', () => {
    const willOpen = searchProviderPickerList.hidden;
    searchProviderPickerList.hidden = !willOpen;
    searchProviderPickerButton.setAttribute('aria-expanded', String(willOpen));
  });

  document.addEventListener('click', (event) => {
    if (!searchProviderPicker.contains(event.target)) closeSearchProviderList();
  });

  function openSearchProviderEditor() {
    searchProviderName.value = '';
    searchProviderUrl.value = '';
    searchProviderError.hidden = true;
    advancedSettingsPanel.hidden = true;
    searchProviderPanel.hidden = false;
    syncOverlayState();
    searchProviderName.focus();
  }

  function closeSearchProviderEditor() {
    searchProviderPanel.hidden = true;
    advancedSettingsPanel.hidden = false;
    renderSearchProviders();
    syncOverlayState();
  }

  function submitSearchProvider(makeDefault) {
    const name = searchProviderName.value.trim();
    const urlTemplate = searchProviderUrl.value.trim().replace('%s', '{searchTerms}');
    if (!name || !urlTemplate) {
      searchProviderError.textContent = '请填写搜索方式名称和地址。';
      searchProviderError.hidden = false;
      return;
    }
    if (!urlTemplate.includes('{searchTerms}')) {
      searchProviderError.textContent = '搜索方式地址必须包含 {searchTerms}。';
      searchProviderError.hidden = false;
      return;
    }
    try {
      const check = new URL(urlTemplate.replace('{searchTerms}', 'test'));
      if (check.protocol !== 'http:' && check.protocol !== 'https:') throw new Error();
    } catch {
      searchProviderError.textContent = '请输入有效的 HTTP 或 HTTPS 搜索地址。';
      searchProviderError.hidden = false;
      return;
    }
    sendHostAction('settings', 'set', {
      key: 'search-provider-upsert',
      value: JSON.stringify({ name, urlTemplate }),
      enabled: makeDefault,
    });
    closeSearchProviderEditor();
  }

  searchProviderBack.addEventListener('click', closeSearchProviderEditor);
  searchProviderDefault.addEventListener('click', () => submitSearchProvider(true));
  searchProviderAdd.addEventListener('click', () => submitSearchProvider(false));
  searchProviderDelete.addEventListener('click', () => {
    const name = searchProviderName.value.trim();
    const urlTemplate = searchProviderUrl.value.trim().replace('%s', '{searchTerms}');
    sendHostAction('settings', 'set', {
      key: 'search-provider-delete',
      value: JSON.stringify({ name, urlTemplate }),
    });
    closeSearchProviderEditor();
  });

  advancedSettingsPanel.querySelectorAll('[data-placeholder-switch]').forEach((input) => {
    input.addEventListener('change', () => {
      const label = input.closest('.switch-line').querySelector('span');
      label.textContent = input.checked ? '开' : '关';
    });
  });

  cookiePolicySelect.addEventListener('change', () => {
    browserSettings.cookiePolicy = cookiePolicySelect.value;
    sendHostAction('settings', 'set', {
      key: 'cookie-policy',
      value: cookiePolicySelect.value,
    });
  });

  [
    [protectedMediaToggle, 'allow-protected-media', 'allowProtectedMedia'],
    [pagePredictionToggle, 'enable-page-prediction', 'enablePagePrediction'],
    [smartScreenToggle, 'enable-smartscreen', 'enableSmartScreen'],
  ].forEach(([input, key, stateKey]) => {
    input.addEventListener('change', () => {
      browserSettings[stateKey] = input.checked;
      input.closest('.switch-line').querySelector('span').textContent = input.checked ? '\u5f00' : '\u5173';
      sendHostAction('settings', 'set', { key, enabled: input.checked });
    });
  });

  homeButtonToggle.addEventListener('change', () => {
    browserSettings.showHomeButton = homeButtonToggle.checked;
    homeButtonToggle.closest('.switch-line').querySelector('span').textContent = homeButtonToggle.checked ? '开' : '关';
    homePageEditor.hidden = !homeButtonToggle.checked;
    homeButton.hidden = !homeButtonToggle.checked;
    sendHostAction('settings', 'set', {
      key: 'show-home-button',
      enabled: homeButtonToggle.checked,
    });
  });

  searchSuggestionsToggle.addEventListener('change', () => {
    browserSettings.showSearchSuggestions = searchSuggestionsToggle.checked;
    searchSuggestionsToggle.closest('.switch-line').querySelector('span').textContent = searchSuggestionsToggle.checked ? '开' : '关';
    sendHostAction('settings', 'set', {
      key: 'show-search-suggestions',
      enabled: searchSuggestionsToggle.checked,
    });
    if (searchSuggestionsToggle.checked) renderAddressSuggestions();
    else closeAddressSuggestions();
  });

  [
    [popupBlockerToggle, 'block-popups', 'blockPopups'],
    [flashPlayerToggle, 'enable-flash', 'enableFlash'],
    [caretBrowsingToggle, 'caret-browsing', 'alwaysUseCaretBrowsing'],
    [passwordSaveToggle, 'offer-save-passwords', 'offerToSavePasswords'],
    [formAutofillToggle, 'save-form-entries', 'saveFormEntries'],
    [doNotTrackToggle, 'send-do-not-track', 'sendDoNotTrack'],
    [cortanaToggle, 'enable-cortana-assistance', 'enableCortanaAssistance'],
  ].forEach(([input, key, stateKey]) => {
    input.addEventListener('change', () => {
      browserSettings[stateKey] = input.checked;
      input.closest('.switch-line').querySelector('span').textContent = input.checked ? '开' : '关';
      sendHostAction('settings', 'set', { key, enabled: input.checked });
    });
  });

  managePasswordsButton.addEventListener('click', () => {
    advancedSettingsPanel.hidden = true;
    settingsPanel.hidden = true;
    passwordManagerPanel.hidden = false;
    sendHostAction('passwords', 'refresh');
    syncOverlayState();
  });

  passwordManagerBack.addEventListener('click', () => {
    passwordManagerPanel.hidden = true;
    advancedSettingsPanel.hidden = false;
    syncOverlayState();
  });

  function renderPasswordRecords(items) {
    passwordManagerList.replaceChildren();
    const records = Array.isArray(items) ? items : [];
    passwordManagerEmpty.hidden = true;
    records.forEach((record) => {
      const row = document.createElement('div');
      row.className = 'password-manager-item';
      const origin = document.createElement('div');
      origin.className = 'password-manager-origin';
      origin.textContent = record.origin || '';
      const user = document.createElement('div');
      user.className = 'password-manager-user';
      user.textContent = record.username || '未保存用户名';
      const remove = document.createElement('button');
      remove.className = 'password-manager-delete mdl-glyph';
      remove.type = 'button';
      remove.setAttribute('aria-label', '删除此密码');
      remove.textContent = '\uE711';
      remove.addEventListener('click', () => sendHostAction('passwords', 'delete', { id: record.id }));
      row.append(origin, user, remove);
      passwordManagerList.append(row);
    });
  }

  function showPasswordSaveOffer(message) {
    pendingPasswordOfferId = message.id || '';
    passwordSaveOrigin.textContent = message.origin || '';
    passwordSaveUser.textContent = message.username ? `用户名: ${message.username}` : '未检测到用户名';
    passwordSaveFlyout.hidden = false;
    syncOverlayState();
  }

  function closePasswordSaveOffer(action) {
    if (pendingPasswordOfferId) sendHostAction('passwords', action, { id: pendingPasswordOfferId });
    pendingPasswordOfferId = '';
    passwordSaveFlyout.hidden = true;
    syncOverlayState();
  }

  passwordSaveConfirm.addEventListener('click', () => closePasswordSaveOffer('save'));
  passwordSaveDismiss.addEventListener('click', () => closePasswordSaveOffer('dismiss'));

  homePageInput.addEventListener('input', () => {
    homePageSave.disabled = !homePageInput.value.trim() ||
      homePageInput.value.trim() === (browserSettings.homePageUrl || 'about:start');
  });

  homePageEditor.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = homePageInput.value.trim();
    if (!value || homePageSave.disabled) return;
    browserSettings.homePageUrl = value;
    homePageSave.disabled = true;
    sendHostAction('settings', 'set', { key: 'home-page-url', value });
  });

  let pendingClearDataPanel = '';

  function toggleClearDataDetails(button, details) {
    const expanded = details.hidden;
    details.hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? '显示简略信息⌃' : '显示详细信息⌄';
  }

  function requestClearBrowsingData(panelName, panel) {
    const button = panel.querySelector('.clear-data-confirm');
    const kinds = Array.from(panel.querySelectorAll('input[data-clear-kind]:checked'))
      .map((input) => input.dataset.clearKind)
      .filter((kind, index, values) => values.indexOf(kind) === index);
    if (!kinds.length || button.disabled) return;

    pendingClearDataPanel = panelName;
    button.disabled = true;
    button.textContent = '正在清除...';
    sendHostAction('clear-data', 'clear', { ids: kinds.join(',') });
  }

  function finishClearBrowsingData(message) {
    const settingsButton = settingsClearDataPanel.querySelector('.clear-data-confirm');
    const hubButton = clearDataPanel.querySelector('.clear-data-confirm');
    settingsButton.disabled = false;
    hubButton.disabled = false;
    settingsButton.textContent = '清除';
    hubButton.textContent = '清除';

    if (!message.success) {
      const failedButton = pendingClearDataPanel === 'settings' ? settingsButton : hubButton;
      failedButton.textContent = '清除失败';
      window.setTimeout(() => { failedButton.textContent = '清除'; }, 1800);
      pendingClearDataPanel = '';
      return;
    }

    if (pendingClearDataPanel === 'settings') {
      settingsClearDataPanel.hidden = true;
      settingsPanel.hidden = false;
      syncOverlayState();
    } else if (pendingClearDataPanel === 'hub') {
      clearDataPanel.hidden = true;
    }
    pendingClearDataPanel = '';
  }

  settingsClearDataPanel.querySelector('.settings-clear-data-details').addEventListener('click', (event) => {
    toggleClearDataDetails(event.currentTarget, settingsClearDataPanel.querySelector('.settings-clear-data-extra'));
  });

  document.querySelector('.clear-data-pin').addEventListener('click', () => {
    hubPin.click();
  });

  clearDataPanel.querySelector('.clear-data-details').addEventListener('click', (event) => {
    toggleClearDataDetails(event.currentTarget, clearDataPanel.querySelector('.clear-data-extra'));
  });

  clearDataPanel.querySelector('.clear-data-confirm').addEventListener('click', () => {
    requestClearBrowsingData('hub', clearDataPanel);
  });

  settingsClearDataPanel.querySelector('.settings-clear-data-confirm').addEventListener('click', () => {
    requestClearBrowsingData('settings', settingsClearDataPanel);
  });

  securityButton.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });

  securityButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!activeSecure) return;
    moreMenu.hidden = true;
    closeSettings();
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    closeHub();
    securityPanel.hidden = !securityPanel.hidden;
    updateSecurityPanel();
    syncOverlayState();
  });

  securityPanel.querySelector('.security-link').addEventListener('click', (event) => {
    event.preventDefault();
  });

  document.querySelector('.minimize-window').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('minimize');
  });

  document.querySelector('.maximize-window').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('toggle-maximize');
  });

  let pendingWindowDrag = null;

  dragRegion.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    pendingWindowDrag = { x: event.clientX, y: event.clientY };
  });

  window.addEventListener('mousemove', (event) => {
    if (!pendingWindowDrag || (event.buttons & 1) === 0) return;
    const distance = Math.hypot(
      event.clientX - pendingWindowDrag.x,
      event.clientY - pendingWindowDrag.y,
    );
    if (distance < 4) return;
    pendingWindowDrag = null;
    sendWindowAction('drag');
  });

  window.addEventListener('mouseup', () => {
    pendingWindowDrag = null;
  });

  dragRegion.addEventListener('dblclick', (event) => {
    event.preventDefault();
    pendingWindowDrag = null;
    hideFlyouts();
    sendWindowAction('toggle-maximize');
  });

  document.querySelector('.close-window').addEventListener('click', requestClose);
  document.querySelector('.cancel-close').addEventListener('click', () => {
    modalLayer.hidden = true;
    syncOverlayState();
  });
  document.querySelector('.close-all').addEventListener('click', closePrototype);

  document.querySelector('.new-window-command').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('new-window');
  });

  document.querySelector('.find-page-command').addEventListener('click', openFindBar);
  document.querySelector('.print-command').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('print');
  });
  document.querySelector('.pin-start-command').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('pin-to-start', {
      tabId: activeTabId(),
      title: activeTitle,
      url: activeAddress,
    });
  });
  document.querySelector('.devtools-command').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('devtools');
  });
  document.querySelector('.open-ie-command').addEventListener('click', () => {
    hideFlyouts();
    sendWindowAction('open-internet-explorer', {
      tabId: activeTabId(),
      url: activeAddress,
    });
  });
  findInput.addEventListener('input', () => requestFind('start'));
  findInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      requestFind(event.shiftKey ? 'previous' : 'next');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeFindBar();
    }
  });
  findPrevious.addEventListener('click', () => requestFind('previous'));
  findNext.addEventListener('click', () => requestFind('next'));
  findOptionsButton.addEventListener('click', () => {
    const opening = findOptionsMenu.hidden;
    setFindOptionsVisible(opening);
  });
  [findMatchCase, findWholeWord].forEach((option) => {
    option.addEventListener('change', () => requestFind('start'));
  });
  document.querySelector('.find-close').addEventListener('click', closeFindBar);

  hubTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      selectHubPage(tab.dataset.hubPage);
      if (tab.dataset.hubPage === 'downloads') sendHostAction('downloads', 'refresh');
    });
  });

  document.querySelector('.hub-favorites-back').addEventListener('click', () => {
    hubFavoriteFolder = 'root';
    renderHubFavorites();
  });

  hubButton.addEventListener('click', () => {
    if (hubPanel.hidden) {
      moreMenu.hidden = true;
      closeSettings();
      securityPanel.hidden = true;
      favoriteFlyout.hidden = true;
      favoriteButton.setAttribute('aria-expanded', 'false');
      moreButton.setAttribute('aria-expanded', 'false');
      setHubState(true, false);
      if (document.querySelector('.hub-tab.active').dataset.hubPage === 'downloads') {
        sendHostAction('downloads', 'refresh');
      }
    } else {
      closeHub();
    }
  });

  hubPin.addEventListener('click', () => {
    if (hubPinned) {
      closeHub();
    } else {
      setHubState(true, true);
    }
  });

  moreButton.addEventListener('click', () => {
    const opening = moreMenu.hidden;
    closeSettings();
    securityPanel.hidden = true;
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    closeHub();
    moreMenu.hidden = !opening;
    moreButton.setAttribute('aria-expanded', String(opening));
    syncOverlayState();
  });

  document.querySelector('.open-settings').addEventListener('click', (event) => {
    event.stopPropagation();
    moreMenu.hidden = true;
    securityPanel.hidden = true;
    favoriteFlyout.hidden = true;
    favoriteButton.setAttribute('aria-expanded', 'false');
    closeHub();
    setSettingsState(true, false);
    moreButton.setAttribute('aria-expanded', 'true');
    sendHostAction('settings', 'refresh');
  });

  settingsPin.addEventListener('click', () => {
    if (settingsPinned) {
      closeSettings();
      moreButton.setAttribute('aria-expanded', 'false');
    } else {
      setSettingsState(true, true);
    }
  });

  document.querySelector('.open-import-favorites').addEventListener('click', (event) => {
    event.stopPropagation();
    settingsPanel.hidden = true;
    importFavoritesPanel.hidden = false;
    importFavoritesStatus.hidden = true;
    importBrowserList.innerHTML = '<p class="import-browser-empty">正在查找浏览器...</p>';
    importFavoritesConfirm.disabled = true;
    syncOverlayState();
    sendHostAction('favorites-import', 'scan');
  });

  document.querySelector('.import-favorites').addEventListener('click', (event) => {
    event.stopPropagation();
    openImportFavoritesPanel(true);
  });

  document.querySelector('.import-favorites-back').addEventListener('click', () => {
    importFavoritesPanel.hidden = true;
    if (importFavoritesReturnToHub) {
      importFavoritesReturnToHub = false;
      settingsPanel.hidden = true;
      setHubState(true, false);
      selectHubPage('favorites');
    } else {
      settingsPanel.hidden = false;
    }
    syncOverlayState();
  });

  importFavoritesPin.addEventListener('click', () => {
    if (settingsPinned) closeSettings();
    else setSettingsPinned(true);
  });

  importFavoritesConfirm.addEventListener('click', () => {
    const ids = Array.from(importBrowserList.querySelectorAll('input:checked')).map((input) => input.value);
    if (!ids.length) return;
    importFavoritesConfirm.disabled = true;
    importFavoritesStatus.textContent = '正在导入...';
    importFavoritesStatus.hidden = false;
    sendHostAction('favorites-import', 'import', { ids: ids.join(',') });
  });

  // 缩放：可用“- / +”按 10% 调整，也可直接输入百分比；宿主会让外壳 UI 与页面一起缩放。
  function normalizeZoom(value) {
    var parsed = Math.round(Number(String(value).replace(/[^0-9.-]/g, '')));
    return Number.isFinite(parsed) ? Math.max(25, Math.min(500, parsed)) : zoom;
  }

  function setZoomValue(value) {
    zoom = normalizeZoom(value);
    zoomInput.value = String(zoom);
  }

  function applyZoom(value) {
    var next = normalizeZoom(value);
    setZoomValue(next);
    sendHostAction('tabs', 'zoom', { tabId: activeTabId(), zoom: next });
  }

  document.querySelector('.zoom-out').addEventListener('click', function () { applyZoom(zoom - 10); });
  document.querySelector('.zoom-in').addEventListener('click', function () { applyZoom(zoom + 10); });
  zoomInput.addEventListener('focus', function () { zoomInput.select(); });
  zoomInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyZoom(zoomInput.value);
      zoomInput.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setZoomValue(zoom);
      zoomInput.blur();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      applyZoom(zoom + 10);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      applyZoom(zoom - 10);
    }
  });
  zoomInput.addEventListener('blur', function () {
    if (normalizeZoom(zoomInput.value) !== zoom) applyZoom(zoomInput.value);
    else setZoomValue(zoom);
  });

  themeSelect.addEventListener('change', () => {
    if (themeSelect.value === 'dark') {
      body.dataset.theme = 'dark';
    } else {
      delete body.dataset.theme;
    }
    sendHostAction('shell', 'theme-changed', { theme: themeSelect.value });
  });

  readingStyleSelect.addEventListener('change', () => {
    browserSettings.readingStyle = readingStyleSelect.value;
    sendHostAction('settings', 'set', {
      key: 'reading-style',
      value: readingStyleSelect.value,
    });
  });

  readingSizeSelect.addEventListener('change', () => {
    browserSettings.readingSize = readingSizeSelect.value;
    sendHostAction('settings', 'set', {
      key: 'reading-size',
      value: readingSizeSelect.value,
    });
  });

  startupModeInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      browserSettings.startupMode = input.value;
      startupSpecificSettings.hidden = input.value !== 'specific';
      sendHostAction('settings', 'set', { key: 'startup-mode', value: input.value });
    });
  });

  startupPageSelect.addEventListener('change', () => {
    if (startupPageSelect.value === 'custom') {
      browserSettings.startupPageKind = 'custom';
      browserSettings.startupUrls = [];
      startupCustomEditor.hidden = false;
      startupEditingIndex = -1;
      renderStartupCustomUrls();
      startupCustomAddInput.value = '';
      startupCustomAddInput.focus();
      sendHostAction('settings', 'set', { key: 'startup-page-kind', value: 'custom' });
      return;
    }

    startupCustomEditor.hidden = true;
    sendHostAction('settings', 'set', {
      key: 'startup-page-kind',
      value: startupPageSelect.value,
    });
  });

  startupCustomAddForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = startupCustomAddInput.value.trim();
    if (!value) {
      startupCustomAddInput.focus();
      return;
    }
    const urls = Array.isArray(browserSettings.startupUrls)
      ? browserSettings.startupUrls.slice()
      : [];
    urls.push(value);
    submitStartupUrls(urls);
  });

  newTabSelect.addEventListener('change', () => {
    browserSettings.newTabMode = newTabSelect.value;
    sendHostAction('settings', 'set', {
      key: 'new-tab-mode',
      value: newTabSelect.value,
    });
  });

  browserWindow.addEventListener('click', (event) => {
    if (!findOptionsMenu.hidden &&
      !findOptionsMenu.contains(event.target) &&
      !findOptionsButton.contains(event.target)) {
      setFindOptionsVisible(false);
    }
    if (!favoriteContextMenu.hidden && !favoriteContextMenu.contains(event.target)) {
      hideFavoriteContextMenu();
    }
    if (!historyContextMenu.hidden && !historyContextMenu.contains(event.target)) {
      hideHistoryContextMenu();
    }
    if (!downloadContextMenu.hidden && !downloadContextMenu.contains(event.target)) {
      hideDownloadContextMenu();
    }
    if (!moreMenu.hidden && !moreMenu.contains(event.target) && !moreButton.contains(event.target)) {
      moreMenu.hidden = true;
      moreButton.setAttribute('aria-expanded', 'false');
      syncOverlayState();
    }
    if (!securityPanel.hidden &&
        !securityPanel.contains(event.target) &&
        !securityButton.contains(event.target)) {
      securityPanel.hidden = true;
      syncOverlayState();
    }
    if (!hubPanel.hidden && !hubPinned &&
        !hubPanel.contains(event.target) &&
        !hubButton.contains(event.target)) {
      closeHub();
    }
    if ((!settingsPanel.hidden || !advancedSettingsPanel.hidden || !searchProviderPanel.hidden || !importFavoritesPanel.hidden || !settingsClearDataPanel.hidden || !passwordManagerPanel.hidden) && !settingsPinned &&
        !settingsPanel.contains(event.target) &&
        !advancedSettingsPanel.contains(event.target) &&
        !searchProviderPanel.contains(event.target) &&
        !importFavoritesPanel.contains(event.target) &&
        !settingsClearDataPanel.contains(event.target) &&
        !passwordManagerPanel.contains(event.target)) {
      closeSettings();
      // 从“更多”菜单打开的设置在点击页面空白处关闭后，“更多”按钮不再保持高亮。
      moreButton.setAttribute('aria-expanded', 'false');
    }
    if (!favoriteFlyout.hidden &&
        !favoriteFlyout.contains(event.target) &&
        !favoriteButton.contains(event.target)) {
      closeFavoriteFlyout();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!findOptionsMenu.hidden) {
        setFindOptionsVisible(false);
      } else if (!findBar.hidden) {
        closeFindBar();
      } else if (!favoriteContextMenu.hidden) {
        hideFavoriteContextMenu();
      } else if (!historyContextMenu.hidden) {
        hideHistoryContextMenu();
      } else if (!downloadContextMenu.hidden) {
        hideDownloadContextMenu();
      } else if (!clearDataPanel.hidden) {
        clearDataPanel.hidden = true;
      } else if (!modalLayer.hidden) {
        modalLayer.hidden = true;
      } else if (!securityPanel.hidden) {
        securityPanel.hidden = true;
      } else {
        hideFlyouts();
      }
      syncOverlayState();
    }
  });

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener('message', (event) => {
      const message = event.data || {};
      if (message.type === 'window-state') {
        updateWindowState(message.maximized, message.fullscreen, message.accentColor);
      } else if (message.type === 'window-mode') {
        updateWindowMode(message);
      } else if (message.type === 'focus-address') {
        focusAddressFromContent(message);
      } else if (message.type === 'open-find') {
        openFindBar();
      } else if (message.type === 'find-state') {
        applyFindState(message);
      } else if (message.type === 'request-close') {
        requestClose();
      } else if (message.type === 'tab-created') {
        addShellTab(message);
      } else if (message.type === 'tab-state') {
        updateTabState(message);
      } else if (message.type === 'favorites-state') {
        renderFavorites(message);
      } else if (message.type === 'password-save-offer') {
        showPasswordSaveOffer(message);
      } else if (message.type === 'passwords-state') {
        renderPasswordRecords(message.items);
      } else if (message.type === 'favorites-import-sources') {
        renderImportSources(message.sources);
      } else if (message.type === 'favorites-import-result') {
        importFavoritesStatus.textContent = message.count > 0
          ? `已导入 ${message.count} 个收藏项。`
          : '没有发现新的收藏项。';
        importFavoritesStatus.hidden = false;
        importFavoritesConfirm.disabled = false;
      } else if (message.type === 'reading-list-state') {
        updateReadingList(message);
      } else if (message.type === 'history-state') {
        updateHistory(message);
      } else if (message.type === 'downloads-state') {
        updateDownloads(message);
      } else if (message.type === 'download-prompt') {
        downloadPrompt = {
          Id: message.id,
          FileName: message.fileName || 'download',
          SourceUrl: message.sourceUrl || '',
          TotalBytes: Number(message.totalBytes) || 0,
        };
        downloadShelfDismissedId = '';
        renderDownloadShelf();
      } else if (message.type === 'download-prompt-closed') {
        if (downloadPrompt && downloadPrompt.Id === message.id) downloadPrompt = null;
        renderDownloadShelf();
      } else if (message.type === 'clear-data-result') {
        finishClearBrowsingData(message);
      } else if (message.type === 'settings-state') {
        applySettingsState(message);
      }
    });
  }

  window.edgePrototype = {
    requestCloseFromHost: requestClose,
    setMaximized: updateWindowState,
    hideFlyouts,
    syncOverlayState,
    getTabElements: tabElements,
    closeTabById: (tabId) => {
      const target = tabElements().find((candidate) => candidate.dataset.tabId === String(tabId));
      if (target) closeTab(target);
    },
  };

  if (window.ResizeObserver) {
    const layoutObserver = new ResizeObserver(() => reportShellLayout());
    [tabBar, document.querySelector('.toolbar'), findBar].forEach((element) => {
      if (element) layoutObserver.observe(element);
    });
    window.addEventListener('resize', reportShellLayout);
  }
  reportShellLayout();

  renderFavorites({ items: [], folders: [] });
  updateReadingList({ items: [] });
  updateHistory({ items: [] });
  updateDownloads({ items: [] });
  updateFindControls(0);
  syncStartupSettingsUi();

  const previewParameters = new URLSearchParams(window.location.search);
  if (previewParameters.get('theme') === 'dark') {
    body.dataset.theme = 'dark';
    themeSelect.value = 'dark';
  }

  const previewState = previewParameters.get('state');
  if (previewState === 'menu') {
    moreMenu.hidden = false;
    moreButton.setAttribute('aria-expanded', 'true');
  } else if (previewState === 'settings') {
    setSettingsState(true, false);
    moreButton.setAttribute('aria-expanded', 'true');
  } else if (previewState === 'hub') {
    setHubState(true, false);
  } else if (previewState === 'favorite') {
    activeTitle = '搜索 - Microsoft 必应';
    activeAddress = 'cn.bing.com';
    favoriteName.value = activeTitle;
    readingListName.value = activeTitle;
    favoriteFlyout.hidden = false;
    favoriteButton.setAttribute('aria-expanded', 'true');
  } else if (previewState === 'dialog') {
    modalLayer.hidden = false;
  }
  syncOverlayState();
})();
