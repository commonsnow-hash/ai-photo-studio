/**
 * AI Photo Studio - Shortcut Manager Module
 * 快捷键管理模块：全局注册中心、作用域管理、多套预设、帮助面板
 */

const ShortcutManager = (() => {

  const STORAGE_KEY = 'ai-studio-shortcuts';
  const CURRENT_SCHEME_KEY = 'ai-studio-shortcut-scheme';

  const ScopeLabels = {
    global: '全局',
    culling: '选片',
    arena: '照片去重',
    retouching: '精修',
    colorgrading: '调色',
    workflow: '工作流'
  };

  const SchemeInfo = {
    default: { id: 'default', name: '默认方案', description: 'AI Studio 原生快捷键' },
    lightroom: { id: 'lightroom', name: 'Lightroom 风格', description: 'Adobe Lightroom 经典布局' },
    captureone: { id: 'captureone', name: 'Capture One 风格', description: 'Capture One 专业布局' }
  };

  const PRESET_SCHEMES = {
    default: {
      global: [
        { keys: ['CmdOrCtrl+O'], action: 'import', description: '导入照片' },
        { keys: ['CmdOrCtrl+Z'], action: 'undo', description: '撤销' },
        { keys: ['CmdOrCtrl+Shift+Z'], action: 'redo', description: '重做' },
        { keys: ['?'], action: 'showHelp', description: '快捷键帮助' },
        { keys: ['F'], action: 'fullscreen', description: '全屏预览' },
        { keys: ['1'], action: 'star1', description: '1 星' },
        { keys: ['2'], action: 'star2', description: '2 星' },
        { keys: ['3'], action: 'star3', description: '3 星' },
        { keys: ['4'], action: 'star4', description: '4 星' },
        { keys: ['5'], action: 'star5', description: '5 星' }
      ],
      culling: [
        { keys: ['ArrowRight', ' '], action: 'next', description: '下一张' },
        { keys: ['ArrowLeft'], action: 'prev', description: '上一张' },
        { keys: ['P'], action: 'pick', description: '标记保留' },
        { keys: ['X'], action: 'reject', description: '标记删除' },
        { keys: ['U'], action: 'unflag', description: '标记待定' },
        { keys: ['C'], action: 'compare', description: '对比视图' },
        { keys: ['Z'], action: 'zoom100', description: '放大 100%' },
        { keys: ['G'], action: 'grid', description: '网格视图' },
        { keys: ['L'], action: 'loupe', description: '放大视图' }
      ],
      arena: [
        { keys: ['ArrowLeft', 'A'], action: 'leftWin', description: '左图胜出' },
        { keys: ['ArrowRight', 'D'], action: 'rightWin', description: '右图胜出' },
        { keys: ['ArrowUp', 'W'], action: 'bothKeep', description: '都保留' },
        { keys: ['ArrowDown', 'S'], action: 'bothDrop', description: '都删除' },
        { keys: ['Q'], action: 'kickLeft', description: '踢左图' },
        { keys: ['E'], action: 'kickRight', description: '踢右图' },
        { keys: ['Tab'], action: 'skip', description: '跳过' }
      ],
      retouching: [],
      colorgrading: [],
      workflow: []
    },
    lightroom: {
      global: [
        { keys: ['CmdOrCtrl+Shift+I'], action: 'import', description: '导入照片' },
        { keys: ['CmdOrCtrl+Z'], action: 'undo', description: '撤销' },
        { keys: ['CmdOrCtrl+Shift+Z'], action: 'redo', description: '重做' },
        { keys: ['?'], action: 'showHelp', description: '快捷键帮助' },
        { keys: ['F'], action: 'fullscreen', description: '全屏预览' },
        { keys: ['1'], action: 'star1', description: '1 星' },
        { keys: ['2'], action: 'star2', description: '2 星' },
        { keys: ['3'], action: 'star3', description: '3 星' },
        { keys: ['4'], action: 'star4', description: '4 星' },
        { keys: ['5'], action: 'star5', description: '5 星' },
        { keys: ['0'], action: 'star0', description: '无星' }
      ],
      culling: [
        { keys: ['ArrowRight'], action: 'next', description: '下一张' },
        { keys: ['ArrowLeft'], action: 'prev', description: '上一张' },
        { keys: ['P'], action: 'pick', description: '标记保留' },
        { keys: ['X'], action: 'reject', description: '标记删除' },
        { keys: ['U'], action: 'unflag', description: '标记待定' },
        { keys: ['C'], action: 'compare', description: '对比视图' },
        { keys: [' '], action: 'zoom100', description: '放大 100%' },
        { keys: ['G'], action: 'grid', description: '网格视图' },
        { keys: ['E'], action: 'loupe', description: '放大视图' }
      ],
      arena: [
        { keys: ['ArrowLeft'], action: 'leftWin', description: '左图胜出' },
        { keys: ['ArrowRight'], action: 'rightWin', description: '右图胜出' },
        { keys: ['ArrowUp'], action: 'bothKeep', description: '都保留' },
        { keys: ['ArrowDown'], action: 'bothDrop', description: '都删除' },
        { keys: [','], action: 'kickLeft', description: '踢左图' },
        { keys: ['.'], action: 'kickRight', description: '踢右图' },
        { keys: ['/'], action: 'skip', description: '跳过' }
      ],
      retouching: [],
      colorgrading: [],
      workflow: []
    },
    captureone: {
      global: [
        { keys: ['CmdOrCtrl+Shift+I'], action: 'import', description: '导入照片' },
        { keys: ['CmdOrCtrl+Z'], action: 'undo', description: '撤销' },
        { keys: ['CmdOrCtrl+Shift+Z'], action: 'redo', description: '重做' },
        { keys: ['?'], action: 'showHelp', description: '快捷键帮助' },
        { keys: ['F'], action: 'fullscreen', description: '全屏预览' },
        { keys: ['1'], action: 'star1', description: '1 星' },
        { keys: ['2'], action: 'star2', description: '2 星' },
        { keys: ['3'], action: 'star3', description: '3 星' },
        { keys: ['4'], action: 'star4', description: '4 星' },
        { keys: ['5'], action: 'star5', description: '5 星' }
      ],
      culling: [
        { keys: ['ArrowRight', ' '], action: 'next', description: '下一张' },
        { keys: ['ArrowLeft'], action: 'prev', description: '上一张' },
        { keys: ['F2'], action: 'pick', description: '标记保留' },
        { keys: ['F3'], action: 'reject', description: '标记删除' },
        { keys: ['F4'], action: 'unflag', description: '标记待定' },
        { keys: ['Alt+C'], action: 'compare', description: '对比视图' },
        { keys: ['Alt+Z'], action: 'zoom100', description: '放大 100%' },
        { keys: ['CmdOrCtrl+Alt+G'], action: 'grid', description: '网格视图' },
        { keys: ['CmdOrCtrl+Alt+L'], action: 'loupe', description: '放大视图' }
      ],
      arena: [
        { keys: ['ArrowLeft'], action: 'leftWin', description: '左图胜出' },
        { keys: ['ArrowRight'], action: 'rightWin', description: '右图胜出' },
        { keys: ['ArrowUp'], action: 'bothKeep', description: '都保留' },
        { keys: ['ArrowDown'], action: 'bothDrop', description: '都删除' },
        { keys: ['Delete'], action: 'kickLeft', description: '踢左图' },
        { keys: ['Backspace'], action: 'kickRight', description: '踢右图' },
        { keys: ['Tab'], action: 'skip', description: '跳过' }
      ],
      retouching: [],
      colorgrading: [],
      workflow: []
    }
  };

  const validScopes = ['global', 'culling', 'arena', 'retouching', 'colorgrading', 'workflow'];

  let currentScheme = 'default';
  let scopeStack = ['global'];
  let registeredCallbacks = {};
  let customBindings = null;
  let helpPanelVisible = false;
  let helpPanelElement = null;
  let searchInputElement = null;

  function normalizeKey(key) {
    if (!key) return '';
    return key.trim();
  }

  function parseKeyString(keyStr) {
    const parts = keyStr.split('+').map(p => p.trim());
    let hasCtrl = false;
    let hasCmd = false;
    let hasShift = false;
    let hasAlt = false;
    let mainKey = '';

    parts.forEach(part => {
      const lower = part.toLowerCase();
      if (lower === 'cmdorctrl') {
        hasCmd = true;
        hasCtrl = true;
      } else if (lower === 'cmd' || lower === 'meta') {
        hasCmd = true;
      } else if (lower === 'ctrl' || lower === 'control') {
        hasCtrl = true;
      } else if (lower === 'shift') {
        hasShift = true;
      } else if (lower === 'alt' || lower === 'option') {
        hasAlt = true;
      } else {
        mainKey = part;
      }
    });

    return { hasCtrl, hasCmd, hasShift, hasAlt, mainKey };
  }

  function matchEvent(keyStr, event) {
    const parsed = parseKeyString(keyStr);
    const mainKey = event.key;

    const metaMatch = parsed.hasCmd ? event.metaKey : !event.metaKey;
    const ctrlMatch = parsed.hasCtrl ? event.ctrlKey : !event.ctrlKey;
    const shiftMatch = parsed.hasShift ? event.shiftKey : !event.shiftKey;
    const altMatch = parsed.hasAlt ? event.altKey : !event.altKey;

    const cmdOrCtrlMatch = parsed.hasCmd && parsed.hasCtrl
      ? (event.metaKey || event.ctrlKey)
      : (metaMatch && ctrlMatch);

    let keyMatch = false;
    if (parsed.mainKey === ' ') {
      keyMatch = mainKey === ' ' || event.code === 'Space';
    } else if (parsed.mainKey.length === 1) {
      keyMatch = mainKey.toLowerCase() === parsed.mainKey.toLowerCase();
    } else {
      keyMatch = mainKey === parsed.mainKey || event.code === parsed.mainKey;
    }

    return cmdOrCtrlMatch && shiftMatch && altMatch && keyMatch;
  }

  function formatKeyDisplay(keyStr) {
    const parsed = parseKeyString(keyStr);
    const parts = [];
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;

    if (parsed.hasCmd && parsed.hasCtrl) {
      parts.push(isMac ? '⌘' : 'Ctrl');
    } else if (parsed.hasCmd) {
      parts.push(isMac ? '⌘' : 'Cmd');
    } else if (parsed.hasCtrl) {
      parts.push('Ctrl');
    }
    if (parsed.hasShift) {
      parts.push(isMac ? '⇧' : 'Shift');
    }
    if (parsed.hasAlt) {
      parts.push(isMac ? '⌥' : 'Alt');
    }

    let displayKey = parsed.mainKey;
    if (displayKey === ' ') {
      displayKey = 'Space';
    } else if (displayKey === 'ArrowUp') {
      displayKey = '↑';
    } else if (displayKey === 'ArrowDown') {
      displayKey = '↓';
    } else if (displayKey === 'ArrowLeft') {
      displayKey = '←';
    } else if (displayKey === 'ArrowRight') {
      displayKey = '→';
    }

    parts.push(displayKey);
    return parts.join(isMac ? '' : '+');
  }

  function getCurrentScope() {
    return scopeStack[scopeStack.length - 1] || 'global';
  }

  function setScope(scope) {
    if (!validScopes.includes(scope)) {
      console.warn(`[ShortcutManager] Invalid scope: ${scope}`);
      return;
    }
    scopeStack = [scope];
    if (scope !== 'global') {
      scopeStack.unshift('global');
    }
  }

  function pushScope(scope) {
    if (!validScopes.includes(scope)) {
      console.warn(`[ShortcutManager] Invalid scope: ${scope}`);
      return;
    }
    if (scopeStack.includes(scope)) {
      scopeStack = scopeStack.filter(s => s !== scope);
    }
    scopeStack.push(scope);
  }

  function popScope() {
    if (scopeStack.length > 1) {
      scopeStack.pop();
    }
    return getCurrentScope();
  }

  function getScopeStack() {
    return [...scopeStack];
  }

  function getAllShortcutsForScheme(schemeId) {
    const scheme = PRESET_SCHEMES[schemeId] || PRESET_SCHEMES.default;
    const result = {};

    validScopes.forEach(scope => {
      result[scope] = (scheme[scope] || []).map(s => ({ ...s }));
    });

    if (customBindings && customBindings[schemeId]) {
      Object.keys(customBindings[schemeId]).forEach(scope => {
        if (!result[scope]) result[scope] = [];
        customBindings[schemeId][scope].forEach(custom => {
          const existing = result[scope].findIndex(s => s.action === custom.action);
          if (existing >= 0) {
            result[scope][existing] = { ...result[scope][existing], ...custom };
          } else {
            result[scope].push({ ...custom });
          }
        });
      });
    }

    return result;
  }

  function getCurrentShortcuts() {
    return getAllShortcutsForScheme(currentScheme);
  }

  function checkConflict(keys, scope, skipAction = null) {
    const allShortcuts = getCurrentShortcuts();
    const scopeShortcuts = allShortcuts[scope] || [];
    const conflicts = [];

    scopeShortcuts.forEach(shortcut => {
      if (skipAction && shortcut.action === skipAction) return;
      (shortcut.keys || []).forEach(existingKey => {
        keys.forEach(newKey => {
          if (normalizeKey(existingKey).toLowerCase() === normalizeKey(newKey).toLowerCase()) {
            conflicts.push({
              scope,
              action: shortcut.action,
              description: shortcut.description,
              key: existingKey
            });
          }
        });
      });
    });

    return conflicts;
  }

  function register(action, keys, callback, scope = 'global', description = '') {
    if (!validScopes.includes(scope)) {
      console.warn(`[ShortcutManager] Invalid scope: ${scope}`);
      return false;
    }

    const keyList = Array.isArray(keys) ? keys : [keys];
    const normalizedKeys = keyList.map(normalizeKey);

    const conflicts = checkConflict(normalizedKeys, scope, action);
    if (conflicts.length > 0) {
      conflicts.forEach(c => {
        console.warn(
          `[ShortcutManager] 快捷键冲突: ${c.key} (${scope}) - ` +
          `已有 "${c.description}" (${c.action}), 新注册 "${description}" (${action})`
        );
      });
    }

    if (!registeredCallbacks[scope]) {
      registeredCallbacks[scope] = {};
    }
    registeredCallbacks[scope][action] = {
      callback,
      keys: normalizedKeys,
      description,
      scope
    };

    return true;
  }

  function unregister(action, scope = 'global') {
    if (registeredCallbacks[scope] && registeredCallbacks[scope][action]) {
      delete registeredCallbacks[scope][action];
      return true;
    }
    return false;
  }

  function handleKeyDown(event) {
    if (event.target && (event.target.tagName === 'INPUT' ||
        event.target.tagName === 'TEXTAREA' ||
        event.target.isContentEditable)) {
      if (event.key === '?' && event.shiftKey) {
      } else {
        return;
      }
    }

    for (let i = scopeStack.length - 1; i >= 0; i--) {
      const scope = scopeStack[i];
      const scopeCallbacks = registeredCallbacks[scope];
      if (!scopeCallbacks) continue;

      for (const action in scopeCallbacks) {
        const entry = scopeCallbacks[action];
        if (!entry || !entry.keys) continue;

        for (const key of entry.keys) {
          if (matchEvent(key, event)) {
            if (typeof entry.callback === 'function') {
              event.preventDefault();
              entry.callback(event, { action, scope, key });
            }
            return;
          }
        }
      }
    }
  }

  function getScheme() {
    return currentScheme;
  }

  function setScheme(schemeId) {
    if (!PRESET_SCHEMES[schemeId]) {
      console.warn(`[ShortcutManager] Unknown scheme: ${schemeId}`);
      return false;
    }
    currentScheme = schemeId;
    try {
      localStorage.setItem(CURRENT_SCHEME_KEY, schemeId);
    } catch (e) {}
    return true;
  }

  function getAvailableSchemes() {
    return Object.values(SchemeInfo);
  }

  function loadCustomBindings() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        customBindings = JSON.parse(saved);
      }
    } catch (e) {
      customBindings = null;
    }
    return customBindings;
  }

  function saveCustomBindings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customBindings || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  function setCustomBinding(schemeId, scope, action, keys) {
    if (!customBindings) customBindings = {};
    if (!customBindings[schemeId]) customBindings[schemeId] = {};
    if (!customBindings[schemeId][scope]) customBindings[schemeId][scope] = [];

    const keyList = Array.isArray(keys) ? keys : [keys];
    const idx = customBindings[schemeId][scope].findIndex(s => s.action === action);

    if (idx >= 0) {
      customBindings[schemeId][scope][idx].keys = keyList;
    } else {
      customBindings[schemeId][scope].push({ action, keys: keyList, scope });
    }

    saveCustomBindings();
    return true;
  }

  function resetBindings(schemeId) {
    if (customBindings && customBindings[schemeId]) {
      delete customBindings[schemeId];
      saveCustomBindings();
    }
    return true;
  }

  function resetAllBindings() {
    customBindings = {};
    saveCustomBindings();
    return true;
  }

  function createHelpPanel() {
    if (helpPanelElement) return helpPanelElement;

    const panel = document.createElement('div');
    panel.className = 'shortcut-help-panel';
    panel.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      opacity: 0;
      transition: opacity 0.2s ease;
    `;

    const content = document.createElement('div');
    content.style.cssText = `
      background: #1a1a1a;
      border-radius: 12px;
      width: 90%;
      max-width: 800px;
      max-height: 80vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.1);
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      padding: 20px 24px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    `;

    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = '快捷键';
    title.style.cssText = `
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      color: #fff;
    `;
    const schemeLabel = document.createElement('div');
    schemeLabel.id = 'shortcut-scheme-label';
    schemeLabel.style.cssText = `
      font-size: 13px;
      color: #888;
      margin-top: 4px;
    `;
    titleWrap.appendChild(title);
    titleWrap.appendChild(schemeLabel);

    const searchWrap = document.createElement('div');
    searchWrap.style.cssText = `
      flex: 1;
      max-width: 300px;
      position: relative;
    `;
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = '搜索快捷键...';
    searchInput.style.cssText = `
      width: 100%;
      padding: 8px 12px 8px 36px;
      background: #2a2a2a;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      color: #fff;
      font-size: 14px;
      outline: none;
      box-sizing: border-box;
    `;
    searchInput.addEventListener('input', (e) => filterShortcuts(e.target.value));
    searchInputElement = searchInput;

    const searchIcon = document.createElement('span');
    searchIcon.textContent = '🔍';
    searchIcon.style.cssText = `
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 14px;
      opacity: 0.5;
    `;
    searchWrap.appendChild(searchIcon);
    searchWrap.appendChild(searchInput);

    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '✕';
    closeBtn.style.cssText = `
      width: 32px;
      height: 32px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: #888;
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    closeBtn.addEventListener('mouseenter', () => {
      closeBtn.style.background = '#2a2a2a';
      closeBtn.style.color = '#fff';
    });
    closeBtn.addEventListener('mouseleave', () => {
      closeBtn.style.background = 'transparent';
      closeBtn.style.color = '#888';
    });
    closeBtn.addEventListener('click', hideHelpPanel);

    header.appendChild(titleWrap);
    header.appendChild(searchWrap);
    header.appendChild(closeBtn);

    const body = document.createElement('div');
    body.id = 'shortcut-help-body';
    body.style.cssText = `
      flex: 1;
      overflow-y: auto;
      padding: 16px 24px 24px;
    `;

    const footer = document.createElement('div');
    footer.style.cssText = `
      padding: 12px 24px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: #666;
    `;
    footer.innerHTML = `
      <span>按 <kbd style="padding:2px 6px;background:#333;border-radius:4px;">?</kbd> 显示/隐藏</span>
      <span>当前作用域: <span id="shortcut-current-scope">global</span></span>
    `;

    content.appendChild(header);
    content.appendChild(body);
    content.appendChild(footer);
    panel.appendChild(content);

    panel.addEventListener('click', (e) => {
      if (e.target === panel) {
        hideHelpPanel();
      }
    });

    helpPanelElement = panel;
    document.body.appendChild(panel);

    return panel;
  }

  function renderShortcuts(filter = '') {
    const body = document.getElementById('shortcut-help-body');
    if (!body) return;

    const shortcuts = getCurrentShortcuts();
    const schemeInfo = SchemeInfo[currentScheme];

    const schemeLabel = document.getElementById('shortcut-scheme-label');
    if (schemeLabel) {
      schemeLabel.textContent = `${schemeInfo.name} - ${schemeInfo.description}`;
    }

    const scopeEl = document.getElementById('shortcut-current-scope');
    if (scopeEl) {
      scopeEl.textContent = scopeStack.map(s => ScopeLabels[s] || s).join(' → ');
    }

    const lowerFilter = filter.toLowerCase();
    let html = '';

    validScopes.forEach(scope => {
      const scopeShortcuts = shortcuts[scope] || [];
      if (scopeShortcuts.length === 0) return;

      let filtered = scopeShortcuts;
      if (lowerFilter) {
        filtered = scopeShortcuts.filter(s =>
          (s.description && s.description.toLowerCase().includes(lowerFilter)) ||
          (s.action && s.action.toLowerCase().includes(lowerFilter)) ||
          (s.keys && s.keys.some(k => k.toLowerCase().includes(lowerFilter)))
        );
      }

      if (filtered.length === 0) return;

      const isActive = scopeStack.includes(scope);
      html += `
        <div class="shortcut-group" style="margin-bottom: 20px;">
          <h3 style="
            margin: 0 0 12px;
            font-size: 13px;
            font-weight: 600;
            color: ${isActive ? '#fff' : '#666'};
            text-transform: uppercase;
            letter-spacing: 0.5px;
            display: flex;
            align-items: center;
            gap: 8px;
          ">
            ${ScopeLabels[scope] || scope}
            ${isActive ? '<span style="font-size:10px;padding:2px 6px;background:#2a4d2a;color:#4ade80;border-radius:4px;text-transform:none;letter-spacing:0;">当前</span>' : ''}
          </h3>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px;">
      `;

      filtered.forEach(shortcut => {
        const keyDisplay = (shortcut.keys || []).map(k => formatKeyDisplay(k)).join(' / ');
        html += `
          <div style="
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            background: rgba(255, 255, 255, 0.02);
            border-radius: 6px;
            gap: 12px;
          ">
            <span style="color: #ccc; font-size: 13px;">${shortcut.description || shortcut.action}</span>
            <span style="
              display: flex;
              gap: 4px;
              flex-shrink: 0;
            ">
              ${(shortcut.keys || []).map(k => `<kbd style="
                padding: 3px 8px;
                background: #2a2a2a;
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 4px;
                font-size: 12px;
                color: #ddd;
                font-family: ui-monospace, SFMono-Regular, monospace;
              ">${formatKeyDisplay(k)}</kbd>`).join('<span style="color:#555;">/</span>')}
            </span>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    });

    if (!html) {
      html = `
        <div style="
          text-align: center;
          padding: 60px 20px;
          color: #666;
          font-size: 14px;
        ">
          没有找到匹配的快捷键
        </div>
      `;
    }

    body.innerHTML = html;
  }

  function filterShortcuts(query) {
    renderShortcuts(query);
  }

  function showHelpPanel() {
    createHelpPanel();
    helpPanelVisible = true;
    renderShortcuts('');

    requestAnimationFrame(() => {
      helpPanelElement.style.opacity = '1';
    });

    if (searchInputElement) {
      setTimeout(() => searchInputElement.focus(), 50);
    }
  }

  function hideHelpPanel() {
    if (!helpPanelElement || !helpPanelVisible) return;

    helpPanelVisible = false;
    helpPanelElement.style.opacity = '0';

    setTimeout(() => {
      if (!helpPanelVisible && helpPanelElement && helpPanelElement.parentNode) {
        helpPanelElement.parentNode.removeChild(helpPanelElement);
        helpPanelElement = null;
        searchInputElement = null;
      }
    }, 200);
  }

  function toggleHelpPanel() {
    if (helpPanelVisible) {
      hideHelpPanel();
    } else {
      showHelpPanel();
    }
  }

  function init() {
    try {
      const savedScheme = localStorage.getItem(CURRENT_SCHEME_KEY);
      if (savedScheme && PRESET_SCHEMES[savedScheme]) {
        currentScheme = savedScheme;
      }
    } catch (e) {}

    loadCustomBindings();

    document.addEventListener('keydown', handleKeyDown);

    register('showHelp', ['?'], () => {
      toggleHelpPanel();
    }, 'global', '快捷键帮助');

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && helpPanelVisible) {
        hideHelpPanel();
      }
    });
  }

  init();

  return {
    ScopeLabels,
    SchemeInfo,
    register,
    unregister,
    setScope,
    pushScope,
    popScope,
    getCurrentScope,
    getScopeStack,
    getScheme,
    setScheme,
    getAvailableSchemes,
    getCurrentShortcuts,
    getAllShortcutsForScheme,
    checkConflict,
    setCustomBinding,
    resetBindings,
    resetAllBindings,
    showHelpPanel,
    hideHelpPanel,
    toggleHelpPanel,
    formatKeyDisplay
  };
})();

window.ShortcutManager = ShortcutManager;
