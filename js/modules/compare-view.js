/**
 * AI Photo Studio - Compare View Module
 * 多图对比视图模块：2图/4图/Survey模式、同步缩放平移、放大镜
 */

const CompareView = (() => {

  const Mode = {
    SPLIT_H: 'split_h',
    SPLIT_V: 'split_v',
    OVERLAY: 'overlay',
    GRID_4: 'grid_4',
    SURVEY: 'survey'
  };

  const ModeLabels = {
    split_h: '左右分割',
    split_v: '上下分割',
    overlay: '叠加模式',
    grid_4: '四宫格',
    survey: 'Survey'
  };

  let isOpen = false;
  let photos = [];
  let currentMode = Mode.SPLIT_H;
  let eventListeners = {};

  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let minScale = 0.1;
  let maxScale = 8;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartTX = 0;
  let dragStartTY = 0;

  let loupeActive = false;
  let loupeSize = 200;
  let loupeZoom = 2;

  let overlayOpacity = 0.5;
  let splitPosition = 50;

  let selectedSurveyIndices = [];

  let modalEl = null;
  let viewportEl = null;
  let imagesContainerEl = null;
  let toolbarEl = null;
  let thumbBarEl = null;
  let loupeEl = null;

  function emit(event, data) {
    const callbacks = eventListeners[event] || [];
    callbacks.forEach(cb => {
      try { cb(data); } catch (e) { console.error(e); }
    });
  }

  function on(event, callback) {
    if (!eventListeners[event]) eventListeners[event] = [];
    eventListeners[event].push(callback);
  }

  function off(event, callback) {
    if (!eventListeners[event]) return;
    eventListeners[event] = eventListeners[event].filter(cb => cb !== callback);
  }

  function open(photoList, initialMode = Mode.SPLIT_H) {
    if (isOpen) return;
    photos = Array.isArray(photoList) ? photoList : [photoList];
    if (photos.length === 0) return;

    currentMode = initialMode;
    scale = 1;
    translateX = 0;
    translateY = 0;
    splitPosition = 50;
    overlayOpacity = 0.5;
    selectedSurveyIndices = photos.length <= 8
      ? photos.map((_, i) => i)
      : [0, 1, 2, 3, 4, 5, 6, 7];

    _injectStyles();
    _createModal();
    _renderMode();
    _renderThumbs();
    _updateToolbarModeButtons();
    _bindEvents();

    isOpen = true;
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      if (modalEl) {
        modalEl.style.opacity = '1';
        modalEl.style.visibility = 'visible';
      }
    });
  }

  function close() {
    if (!isOpen) return;
    if (modalEl) {
      modalEl.style.opacity = '0';
      modalEl.style.visibility = 'hidden';
      setTimeout(() => {
        if (modalEl && modalEl.parentNode) {
          modalEl.parentNode.removeChild(modalEl);
        }
        modalEl = null;
        viewportEl = null;
        imagesContainerEl = null;
        toolbarEl = null;
        thumbBarEl = null;
        loupeEl = null;
      }, 250);
    }
    _unbindEvents();
    isOpen = false;
    document.body.style.overflow = '';
    emit('close');
  }

  function setMode(mode) {
    if (!isOpen) return;
    currentMode = mode;
    scale = 1;
    translateX = 0;
    translateY = 0;
    _renderMode();
    _updateToolbarModeButtons();
  }

  let stylesInjected = false;

  function _injectStyles() {
    if (stylesInjected) return;
    const style = document.createElement('style');
    style.className = 'compare-view-styles';
    style.textContent = `
      .cv-tool-btn:hover {
        background: var(--bg-elevated) !important;
        color: var(--text-primary) !important;
      }
      .cv-mode-btn:hover {
        background: var(--bg-elevated) !important;
        color: var(--text-primary) !important;
      }
      .cv-thumb:hover {
        transform: scale(1.05);
      }
      .compare-thumb-bar::-webkit-scrollbar {
        height: 6px;
      }
      .compare-thumb-bar::-webkit-scrollbar-track {
        background: transparent;
      }
      .compare-thumb-bar::-webkit-scrollbar-thumb {
        background: var(--border-default);
        border-radius: 3px;
      }
      .compare-thumb-bar::-webkit-scrollbar-thumb:hover {
        background: var(--text-tertiary);
      }
    `;
    document.head.appendChild(style);
    stylesInjected = true;
  }

  function _createModal() {
    modalEl = document.createElement('div');
    modalEl.className = 'compare-view-modal';
    modalEl.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2000;
      background: rgba(10, 10, 9, 0.95);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      display: flex;
      flex-direction: column;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.25s ease, visibility 0.25s ease;
    `;

    toolbarEl = document.createElement('div');
    toolbarEl.className = 'compare-view-toolbar';
    toolbarEl.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 20px;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border-subtle);
      flex-shrink: 0;
      gap: 16px;
    `;
    modalEl.appendChild(toolbarEl);

    const leftTools = document.createElement('div');
    leftTools.style.cssText = 'display: flex; align-items: center; gap: 8px; flex: 1;';
    toolbarEl.appendChild(leftTools);

    const modeGroup = document.createElement('div');
    modeGroup.className = 'cv-mode-group';
    modeGroup.style.cssText = `
      display: flex;
      align-items: center;
      background: var(--bg-tertiary);
      border-radius: var(--radius-md);
      padding: 2px;
      gap: 2px;
    `;
    leftTools.appendChild(modeGroup);

    const modeButtons = [
      { mode: Mode.SPLIT_H, label: '左右', icon: 'M8 3v18M3 5h10v14H3zM13 5h8v14h-8z' },
      { mode: Mode.SPLIT_V, label: '上下', icon: 'M3 8h18M5 3h14v10H5zM5 13h14v8H5z' },
      { mode: Mode.OVERLAY, label: '叠加', icon: 'M4 4h10v10H4zM10 10h10v10H10z' },
      { mode: Mode.GRID_4, label: '四宫', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
      { mode: Mode.SURVEY, label: 'Survey', icon: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4z' }
    ];
    modeButtons.forEach(btn => {
      const button = document.createElement('button');
      button.className = 'cv-mode-btn';
      button.dataset.mode = btn.mode;
      button.style.cssText = `
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 6px 10px;
        border: none;
        border-radius: var(--radius-sm);
        background: transparent;
        color: var(--text-secondary);
        font-size: var(--text-xs);
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      `;
      button.innerHTML = `
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="${btn.icon}"/>
        </svg>
        <span>${btn.label}</span>
      `;
      button.addEventListener('click', () => setMode(btn.mode));
      modeGroup.appendChild(button);
    });

    const zoomGroup = document.createElement('div');
    zoomGroup.style.cssText = `
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: 12px;
      padding: 2px;
      background: var(--bg-tertiary);
      border-radius: var(--radius-md);
    `;
    leftTools.appendChild(zoomGroup);

    const zoomOutBtn = _createToolBtn('-', '缩小', () => zoomBy(0.8));
    zoomGroup.appendChild(zoomOutBtn);

    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'cv-zoom-label';
    zoomLabel.style.cssText = `
      font-size: var(--text-xs);
      font-family: var(--font-mono);
      color: var(--text-secondary);
      min-width: 48px;
      text-align: center;
    `;
    zoomLabel.textContent = '100%';
    zoomGroup.appendChild(zoomLabel);

    const zoomInBtn = _createToolBtn('+', '放大', () => zoomBy(1.25));
    zoomGroup.appendChild(zoomInBtn);

    const fitBtn = _createToolBtn('↔', '适应屏幕', () => fitToScreen());
    fitBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
    zoomGroup.appendChild(fitBtn);

    const oneToOneBtn = _createToolBtn('1:1', '实际大小', () => zoomTo(1));
    zoomGroup.appendChild(oneToOneBtn);

    const loupeBtn = _createToolBtn('🔍', '放大镜', () => toggleLoupe());
    loupeBtn.className = 'cv-loupe-btn cv-tool-btn';
    loupeBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>';
    zoomGroup.appendChild(loupeBtn);

    const rightTools = document.createElement('div');
    rightTools.style.cssText = 'display: flex; align-items: center; gap: 8px;';
    toolbarEl.appendChild(rightTools);

    const infoText = document.createElement('span');
    infoText.className = 'cv-info-text';
    infoText.style.cssText = `
      font-size: var(--text-xs);
      color: var(--text-tertiary);
      font-family: var(--font-mono);
    `;
    infoText.textContent = `${photos.length} 张照片`;
    rightTools.appendChild(infoText);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'cv-close-btn';
    closeBtn.style.cssText = `
      width: 32px;
      height: 32px;
      border-radius: var(--radius-md);
      background: var(--bg-tertiary);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    `;
    closeBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    closeBtn.addEventListener('click', close);
    rightTools.appendChild(closeBtn);

    viewportEl = document.createElement('div');
    viewportEl.className = 'compare-viewport';
    viewportEl.style.cssText = `
      flex: 1;
      position: relative;
      overflow: hidden;
      background: var(--bg-primary);
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    `;
    modalEl.appendChild(viewportEl);

    imagesContainerEl = document.createElement('div');
    imagesContainerEl.className = 'compare-images-container';
    imagesContainerEl.style.cssText = `
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    viewportEl.appendChild(imagesContainerEl);

    loupeEl = document.createElement('div');
    loupeEl.className = 'compare-loupe';
    loupeEl.style.cssText = `
      position: absolute;
      width: ${loupeSize}px;
      height: ${loupeSize}px;
      border-radius: 50%;
      border: 2px solid var(--brand-accent);
      overflow: hidden;
      pointer-events: none;
      display: none;
      z-index: 100;
      box-shadow: 0 8px 24px rgba(0,0,0,0.5);
      background: var(--bg-primary);
    `;
    viewportEl.appendChild(loupeEl);

    const loupeContent = document.createElement('div');
    loupeContent.className = 'loupe-content';
    loupeContent.style.cssText = `
      position: absolute;
      width: 100%;
      height: 100%;
      overflow: hidden;
    `;
    loupeEl.appendChild(loupeContent);

    thumbBarEl = document.createElement('div');
    thumbBarEl.className = 'compare-thumb-bar';
    thumbBarEl.style.cssText = `
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 20px;
      background: var(--bg-secondary);
      border-top: 1px solid var(--border-subtle);
      flex-shrink: 0;
      overflow-x: auto;
      scrollbar-width: thin;
    `;
    modalEl.appendChild(thumbBarEl);

    document.body.appendChild(modalEl);
  }

  function _createToolBtn(icon, title, onClick) {
    const btn = document.createElement('button');
    btn.className = 'cv-tool-btn';
    btn.title = title;
    btn.style.cssText = `
      width: 28px;
      height: 28px;
      border-radius: var(--radius-sm);
      background: transparent;
      border: none;
      color: var(--text-secondary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--text-sm);
      font-family: var(--font-mono);
      transition: all 0.15s ease;
    `;
    btn.textContent = icon;
    btn.addEventListener('click', onClick);
    btn.addEventListener('mouseenter', () => {
      btn.style.background = 'var(--bg-elevated)';
      btn.style.color = 'var(--text-primary)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = 'transparent';
      btn.style.color = 'var(--text-secondary)';
    });
    return btn;
  }

  function _renderMode() {
    if (!imagesContainerEl) return;
    imagesContainerEl.innerHTML = '';

    switch (currentMode) {
      case Mode.SPLIT_H:
        _renderSplitHorizontal();
        break;
      case Mode.SPLIT_V:
        _renderSplitVertical();
        break;
      case Mode.OVERLAY:
        _renderOverlay();
        break;
      case Mode.GRID_4:
        _renderGrid4();
        break;
      case Mode.SURVEY:
        _renderSurvey();
        break;
    }

    _updateTransform();
  }

  function _renderSplitHorizontal() {
    if (!imagesContainerEl) return;
    const p1 = photos[0];
    const p2 = photos[1] || photos[0];
    if (!p1) return;

    imagesContainerEl.style.display = 'block';
    imagesContainerEl.style.width = '100%';
    imagesContainerEl.style.height = '100%';
    imagesContainerEl.style.inset = 'auto';
    imagesContainerEl.style.position = 'relative';

    const wrapper = document.createElement('div');
    wrapper.className = 'split-h-wrapper';
    wrapper.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0;
      transform-origin: center center;
    `;
    imagesContainerEl.appendChild(wrapper);

    const leftPanel = document.createElement('div');
    leftPanel.className = 'split-panel split-left';
    leftPanel.style.cssText = `
      position: relative;
      width: 50%;
      height: 100%;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    const leftImg = document.createElement('img');
    leftImg.src = _getPhotoSrc(p1);
    leftImg.alt = p1.filename || 'Photo 1';
    leftImg.style.cssText = `
      max-width: 100%;
      max-height: 80vh;
      object-fit: contain;
      display: block;
      -webkit-user-drag: none;
      user-drag: none;
    `;
    leftImg.draggable = false;
    leftPanel.appendChild(leftImg);

    const rightPanel = document.createElement('div');
    rightPanel.className = 'split-panel split-right';
    rightPanel.style.cssText = `
      position: relative;
      width: 50%;
      height: 100%;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    const rightImg = document.createElement('img');
    rightImg.src = _getPhotoSrc(p2);
    rightImg.alt = p2.filename || 'Photo 2';
    rightImg.style.cssText = `
      max-width: 100%;
      max-height: 80vh;
      object-fit: contain;
      display: block;
      -webkit-user-drag: none;
      user-drag: none;
    `;
    rightImg.draggable = false;
    rightPanel.appendChild(rightImg);

    const divider = document.createElement('div');
    divider.className = 'split-divider-h';
    divider.style.cssText = `
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: var(--brand-accent);
      left: ${splitPosition}%;
      transform: translateX(-50%);
      cursor: ew-resize;
      z-index: 10;
    `;

    const dividerHandle = document.createElement('div');
    dividerHandle.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--brand-accent);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    `;
    dividerHandle.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/><polyline points="9 18 15 12 9 6"/></svg>';
    divider.appendChild(dividerHandle);

    wrapper.appendChild(leftPanel);
    wrapper.appendChild(rightPanel);
    wrapper.appendChild(divider);

    let isDraggingDivider = false;
    divider.addEventListener('mousedown', (e) => {
      isDraggingDivider = true;
      e.preventDefault();
      e.stopPropagation();
    });
    document.addEventListener('mousemove', (e) => {
      if (!isDraggingDivider) return;
      const rect = wrapper.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      splitPosition = Math.max(5, Math.min(95, pct));
      divider.style.left = splitPosition + '%';
      leftPanel.style.width = splitPosition + '%';
      rightPanel.style.width = (100 - splitPosition) + '%';
    });
    document.addEventListener('mouseup', () => {
      isDraggingDivider = false;
    });
  }

  function _renderSplitVertical() {
    if (!imagesContainerEl) return;
    const p1 = photos[0];
    const p2 = photos[1] || photos[0];
    if (!p1) return;

    imagesContainerEl.style.display = 'block';
    imagesContainerEl.style.width = '100%';
    imagesContainerEl.style.height = '100%';
    imagesContainerEl.style.inset = 'auto';
    imagesContainerEl.style.position = 'relative';

    const wrapper = document.createElement('div');
    wrapper.className = 'split-v-wrapper';
    wrapper.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      transform-origin: center center;
      width: 100%;
      height: 100%;
    `;
    imagesContainerEl.appendChild(wrapper);

    const topPanel = document.createElement('div');
    topPanel.className = 'split-panel split-top';
    topPanel.style.cssText = `
      position: relative;
      width: 100%;
      height: ${splitPosition}%;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    const topImg = document.createElement('img');
    topImg.src = _getPhotoSrc(p1);
    topImg.alt = p1.filename || 'Photo 1';
    topImg.style.cssText = `
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
      -webkit-user-drag: none;
      user-drag: none;
    `;
    topImg.draggable = false;
    topPanel.appendChild(topImg);

    const bottomPanel = document.createElement('div');
    bottomPanel.className = 'split-panel split-bottom';
    bottomPanel.style.cssText = `
      position: relative;
      width: 100%;
      height: ${100 - splitPosition}%;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    const bottomImg = document.createElement('img');
    bottomImg.src = _getPhotoSrc(p2);
    bottomImg.alt = p2.filename || 'Photo 2';
    bottomImg.style.cssText = `
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
      -webkit-user-drag: none;
      user-drag: none;
    `;
    bottomImg.draggable = false;
    bottomPanel.appendChild(bottomImg);

    const divider = document.createElement('div');
    divider.className = 'split-divider-v';
    divider.style.cssText = `
      position: absolute;
      left: 0;
      right: 0;
      height: 2px;
      background: var(--brand-accent);
      top: ${splitPosition}%;
      transform: translateY(-50%);
      cursor: ns-resize;
      z-index: 10;
    `;

    const dividerHandle = document.createElement('div');
    dividerHandle.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--brand-accent);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    `;
    dividerHandle.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="8 15 12 9 16 15"/><polyline points="8 9 12 15 16 9"/></svg>';
    divider.appendChild(dividerHandle);

    wrapper.appendChild(topPanel);
    wrapper.appendChild(bottomPanel);
    wrapper.appendChild(divider);

    let isDraggingDivider = false;
    divider.addEventListener('mousedown', (e) => {
      isDraggingDivider = true;
      e.preventDefault();
      e.stopPropagation();
    });
    document.addEventListener('mousemove', (e) => {
      if (!isDraggingDivider) return;
      const rect = wrapper.getBoundingClientRect();
      const pct = ((e.clientY - rect.top) / rect.height) * 100;
      splitPosition = Math.max(5, Math.min(95, pct));
      divider.style.top = splitPosition + '%';
      topPanel.style.height = splitPosition + '%';
      bottomPanel.style.height = (100 - splitPosition) + '%';
    });
    document.addEventListener('mouseup', () => {
      isDraggingDivider = false;
    });
  }

  function _renderOverlay() {
    if (!imagesContainerEl) return;
    const p1 = photos[0];
    const p2 = photos[1] || photos[0];
    if (!p1) return;

    imagesContainerEl.style.display = 'flex';
    imagesContainerEl.style.alignItems = 'center';
    imagesContainerEl.style.justifyContent = 'center';
    imagesContainerEl.style.inset = '0';
    imagesContainerEl.style.position = 'absolute';
    imagesContainerEl.style.width = 'auto';
    imagesContainerEl.style.height = 'auto';

    const wrapper = document.createElement('div');
    wrapper.className = 'overlay-wrapper';
    wrapper.style.cssText = `
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      transform-origin: center center;
    `;
    imagesContainerEl.appendChild(wrapper);

    const baseImg = document.createElement('img');
    baseImg.className = 'overlay-img overlay-base';
    baseImg.src = _getPhotoSrc(p1);
    baseImg.alt = p1.filename || 'Base';
    baseImg.style.cssText = `
      max-width: 90vw;
      max-height: 75vh;
      object-fit: contain;
      display: block;
      -webkit-user-drag: none;
      user-drag: none;
    `;
    baseImg.draggable = false;
    wrapper.appendChild(baseImg);

    const overlayImg = document.createElement('img');
    overlayImg.className = 'overlay-img overlay-top';
    overlayImg.src = _getPhotoSrc(p2);
    overlayImg.alt = p2.filename || 'Overlay';
    overlayImg.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      opacity: ${overlayOpacity};
      -webkit-user-drag: none;
      user-drag: none;
    `;
    overlayImg.draggable = false;
    wrapper.appendChild(overlayImg);

    const opacitySlider = document.createElement('div');
    opacitySlider.className = 'overlay-opacity-control';
    opacitySlider.style.cssText = `
      position: absolute;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      background: rgba(0,0,0,0.7);
      backdrop-filter: blur(10px);
      border-radius: var(--radius-full);
      z-index: 20;
    `;
    opacitySlider.innerHTML = `
      <span style="font-size: var(--text-xs); color: var(--text-secondary);">不透明度</span>
      <input type="range" min="0" max="100" value="${overlayOpacity * 100}" 
        style="width: 120px; accent-color: var(--brand-accent);">
      <span class="opacity-value" style="font-size: var(--text-xs); font-family: var(--font-mono); color: var(--text-primary); min-width: 36px; text-align: right;">${Math.round(overlayOpacity * 100)}%</span>
    `;
    const slider = opacitySlider.querySelector('input[type="range"]');
    const valueEl = opacitySlider.querySelector('.opacity-value');
    slider.addEventListener('input', (e) => {
      overlayOpacity = e.target.value / 100;
      overlayImg.style.opacity = overlayOpacity;
      valueEl.textContent = e.target.value + '%';
    });
    slider.addEventListener('mousedown', (e) => e.stopPropagation());
    wrapper.appendChild(opacitySlider);
  }

  function _renderGrid4() {
    if (!imagesContainerEl) return;
    const gridPhotos = photos.slice(0, 4);
    while (gridPhotos.length < 4) gridPhotos.push(photos[0]);

    imagesContainerEl.style.display = 'flex';
    imagesContainerEl.style.alignItems = 'center';
    imagesContainerEl.style.justifyContent = 'center';
    imagesContainerEl.style.inset = '0';
    imagesContainerEl.style.position = 'absolute';
    imagesContainerEl.style.width = 'auto';
    imagesContainerEl.style.height = 'auto';

    const wrapper = document.createElement('div');
    wrapper.className = 'grid-4-wrapper';
    wrapper.style.cssText = `
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: 2px;
      width: 100%;
      height: 100%;
      transform-origin: center center;
      background: var(--bg-primary);
    `;
    imagesContainerEl.appendChild(wrapper);

    gridPhotos.forEach((photo, i) => {
      const cell = document.createElement('div');
      cell.className = `grid-4-cell grid-cell-${i}`;
      cell.style.cssText = `
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--bg-secondary);
      `;

      const img = document.createElement('img');
      img.src = _getPhotoSrc(photo);
      img.alt = photo.filename || `Photo ${i + 1}`;
      img.style.cssText = `
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        display: block;
        -webkit-user-drag: none;
        user-drag: none;
      `;
      img.draggable = false;
      cell.appendChild(img);

      const label = document.createElement('div');
      label.style.cssText = `
        position: absolute;
        top: 8px;
        left: 8px;
        padding: 2px 8px;
        background: rgba(0,0,0,0.6);
        border-radius: var(--radius-sm);
        font-size: var(--text-xs);
        font-family: var(--font-mono);
        color: var(--text-primary);
        z-index: 5;
      `;
      label.textContent = `${i + 1}`;
      cell.appendChild(label);

      wrapper.appendChild(cell);
    });
  }

  function _renderSurvey() {
    if (!imagesContainerEl) return;
    const surveyPhotos = selectedSurveyIndices.map(i => photos[i]).filter(Boolean);
    if (surveyPhotos.length === 0) surveyPhotos.push(photos[0]);

    imagesContainerEl.style.display = 'flex';
    imagesContainerEl.style.alignItems = 'center';
    imagesContainerEl.style.justifyContent = 'center';
    imagesContainerEl.style.inset = '0';
    imagesContainerEl.style.position = 'absolute';
    imagesContainerEl.style.width = 'auto';
    imagesContainerEl.style.height = 'auto';

    const wrapper = document.createElement('div');
    wrapper.className = 'survey-wrapper';
    wrapper.style.cssText = `
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 4px;
      padding: 10px;
      transform-origin: center center;
      width: 100%;
      height: 100%;
    `;
    imagesContainerEl.appendChild(wrapper);

    surveyPhotos.forEach((photo, i) => {
      const cell = document.createElement('div');
      cell.className = `survey-cell survey-cell-${i}`;
      cell.style.cssText = `
        position: relative;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--bg-secondary);
        border-radius: var(--radius-sm);
      `;

      const img = document.createElement('img');
      img.src = _getPhotoSrc(photo);
      img.alt = photo.filename || `Photo ${i + 1}`;
      img.style.cssText = `
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        display: block;
        -webkit-user-drag: none;
        user-drag: none;
      `;
      img.draggable = false;
      cell.appendChild(img);

      const label = document.createElement('div');
      label.style.cssText = `
        position: absolute;
        bottom: 6px;
        left: 6px;
        padding: 2px 8px;
        background: rgba(0,0,0,0.6);
        border-radius: var(--radius-sm);
        font-size: var(--text-xs);
        font-family: var(--font-mono);
        color: var(--text-primary);
        z-index: 5;
      `;
      label.textContent = photo.filename || `${i + 1}`;
      cell.appendChild(label);

      wrapper.appendChild(cell);
    });
  }

  function _renderThumbs() {
    if (!thumbBarEl) return;
    thumbBarEl.innerHTML = '';

    const countLabel = document.createElement('span');
    countLabel.style.cssText = `
      font-size: var(--text-xs);
      color: var(--text-tertiary);
      flex-shrink: 0;
      padding: 0 4px;
    `;
    countLabel.textContent = `${photos.length} 张`;
    thumbBarEl.appendChild(countLabel);

    photos.forEach((photo, i) => {
      const thumb = document.createElement('div');
      thumb.className = 'cv-thumb';
      thumb.dataset.index = i;
      const isSelected = currentMode === Mode.SURVEY
        ? selectedSurveyIndices.includes(i)
        : (i === 0 || i === 1);
      thumb.style.cssText = `
        width: 56px;
        height: 56px;
        border-radius: var(--radius-sm);
        overflow: hidden;
        cursor: pointer;
        flex-shrink: 0;
        border: 2px solid ${isSelected ? 'var(--brand-accent)' : 'transparent'};
        transition: all 0.15s ease;
        position: relative;
      `;

      const img = document.createElement('img');
      img.src = _getPhotoSrc(photo);
      img.alt = photo.filename || '';
      img.style.cssText = `
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      `;
      thumb.appendChild(img);

      const idxBadge = document.createElement('span');
      idxBadge.style.cssText = `
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: rgba(0,0,0,0.7);
        font-size: 10px;
        font-family: var(--font-mono);
        color: var(--text-primary);
        display: flex;
        align-items: center;
        justify-content: center;
      `;
      idxBadge.textContent = i + 1;
      thumb.appendChild(idxBadge);

      thumb.addEventListener('click', () => _onThumbClick(i));
      thumbBarEl.appendChild(thumb);
    });
  }

  function _onThumbClick(index) {
    if (currentMode === Mode.SURVEY) {
      const idx = selectedSurveyIndices.indexOf(index);
      if (idx > -1) {
        if (selectedSurveyIndices.length > 1) {
          selectedSurveyIndices.splice(idx, 1);
        }
      } else {
        if (selectedSurveyIndices.length < 8) {
          selectedSurveyIndices.push(index);
          selectedSurveyIndices.sort((a, b) => a - b);
        }
      }
      _renderMode();
      _renderThumbs();
    } else {
      if (photos.length >= 2) {
        const tmp = photos[0];
        photos[0] = photos[index];
        photos[index] = tmp;
        _renderMode();
        _renderThumbs();
      }
    }
  }

  function _updateTransform() {
    if (!imagesContainerEl) return;
    const wrapper = imagesContainerEl.children[0];
    if (!wrapper) return;

    wrapper.style.transform = `translate(calc(-50% + ${translateX}px), calc(-50% + ${translateY}px)) scale(${scale})`;
    _updateZoomLabel();
  }

  function _updateZoomLabel() {
    const label = toolbarEl?.querySelector('.cv-zoom-label');
    if (label) {
      label.textContent = Math.round(scale * 100) + '%';
    }
  }

  function _updateToolbarModeButtons() {
    const btns = toolbarEl?.querySelectorAll('.cv-mode-btn');
    if (!btns) return;
    btns.forEach(btn => {
      const isActive = btn.dataset.mode === currentMode;
      btn.style.background = isActive ? 'var(--brand-accent)' : 'transparent';
      btn.style.color = isActive ? '#fff' : 'var(--text-secondary)';
    });
  }

  function zoomBy(factor, centerX, centerY) {
    const newScale = Math.max(minScale, Math.min(maxScale, scale * factor));
    if (newScale === scale) return;

    if (centerX !== undefined && centerY !== undefined && viewportEl) {
      const rect = viewportEl.getBoundingClientRect();
      const cx = centerX - rect.left - rect.width / 2;
      const cy = centerY - rect.top - rect.height / 2;
      const ratio = newScale / scale;
      translateX = cx - (cx - translateX) * ratio;
      translateY = cy - (cy - translateY) * ratio;
    }

    scale = newScale;
    _updateTransform();
  }

  function zoomTo(newScale) {
    scale = Math.max(minScale, Math.min(maxScale, newScale));
    translateX = 0;
    translateY = 0;
    _updateTransform();
  }

  function fitToScreen() {
    scale = 1;
    translateX = 0;
    translateY = 0;
    _updateTransform();
  }

  function toggleLoupe() {
    loupeActive = !loupeActive;
    if (loupeEl) {
      loupeEl.style.display = loupeActive ? 'block' : 'none';
    }
    const btn = toolbarEl?.querySelector('.cv-loupe-btn');
    if (btn) {
      btn.style.background = loupeActive ? 'var(--brand-accent)' : 'transparent';
      btn.style.color = loupeActive ? '#fff' : 'var(--text-secondary)';
    }
  }

  function _getPhotoSrc(photo) {
    if (!photo) return '';
    return photo.previewUrl || photo.src || photo.url || '';
  }

  function _bindEvents() {
    if (viewportEl) {
      viewportEl.addEventListener('wheel', _onWheel, { passive: false });
      viewportEl.addEventListener('mousedown', _onMouseDown);
      viewportEl.addEventListener('mousemove', _onMouseMove);
      viewportEl.addEventListener('mouseleave', _onMouseLeave);
    }
    document.addEventListener('mouseup', _onMouseUp);
    document.addEventListener('keydown', _onKeyDown);
  }

  function _unbindEvents() {
    if (viewportEl) {
      viewportEl.removeEventListener('wheel', _onWheel);
      viewportEl.removeEventListener('mousedown', _onMouseDown);
      viewportEl.removeEventListener('mousemove', _onMouseMove);
      viewportEl.removeEventListener('mouseleave', _onMouseLeave);
    }
    document.removeEventListener('mouseup', _onMouseUp);
    document.removeEventListener('keydown', _onKeyDown);
  }

  function _onWheel(e) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    zoomBy(delta, e.clientX, e.clientY);
  }

  function _onMouseDown(e) {
    if (e.button !== 0) return;
    if (e.target.closest('.split-divider-h') || e.target.closest('.split-divider-v')) return;
    if (e.target.closest('.overlay-opacity-control')) return;

    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartTX = translateX;
    dragStartTY = translateY;

    if (viewportEl) viewportEl.style.cursor = 'grabbing';
  }

  function _onMouseMove(e) {
    if (loupeActive && loupeEl && viewportEl) {
      const rect = viewportEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      loupeEl.style.left = (x - loupeSize / 2) + 'px';
      loupeEl.style.top = (y - loupeSize / 2) + 'px';
      _updateLoupeContent(e.clientX, e.clientY);
    }

    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    translateX = dragStartTX + dx;
    translateY = dragStartTY + dy;
    _updateTransform();
  }

  function _onMouseLeave() {
    if (loupeEl) {
      loupeEl.style.display = 'none';
    }
  }

  function _onMouseUp() {
    isDragging = false;
    if (viewportEl) viewportEl.style.cursor = 'grab';
  }

  function _updateLoupeContent(clientX, clientY) {
    if (!loupeEl || !viewportEl) return;
    const content = loupeEl.querySelector('.loupe-content');
    if (!content) return;

    const firstImg = imagesContainerEl?.querySelector('img');
    if (!firstImg) return;

    const imgRect = firstImg.getBoundingClientRect();
    const viewportRect = viewportEl.getBoundingClientRect();

    const imgX = (clientX - imgRect.left) / imgRect.width;
    const imgY = (clientY - imgRect.top) / imgRect.height;

    content.innerHTML = '';
    const loupeImg = document.createElement('img');
    loupeImg.src = firstImg.src;
    loupeImg.style.cssText = `
      position: absolute;
      width: ${imgRect.width * loupeZoom}px;
      height: ${imgRect.height * loupeZoom}px;
      left: ${-imgX * imgRect.width * loupeZoom + loupeSize / 2}px;
      top: ${-imgY * imgRect.height * loupeZoom + loupeSize / 2}px;
      object-fit: contain;
      pointer-events: none;
    `;
    content.appendChild(loupeImg);
  }

  function _onKeyDown(e) {
    if (!isOpen) return;

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        close();
        break;
      case '1':
        e.preventDefault();
        setMode(Mode.SPLIT_H);
        break;
      case '2':
        e.preventDefault();
        setMode(Mode.GRID_4);
        break;
      case '+':
      case '=':
        e.preventDefault();
        zoomBy(1.25);
        break;
      case '-':
      case '_':
        e.preventDefault();
        zoomBy(0.8);
        break;
      case '0':
        e.preventDefault();
        zoomTo(1);
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        fitToScreen();
        break;
      case 'l':
      case 'L':
        e.preventDefault();
        toggleLoupe();
        break;
    }
  }

  function markKeep(photo) {
    emit('markKeep', photo);
  }

  function markDelete(photo) {
    emit('markDelete', photo);
  }

  return {
    Mode,
    ModeLabels,
    open,
    close,
    isOpen: () => isOpen,
    setMode,
    on,
    off,
    zoomBy,
    zoomTo,
    fitToScreen,
    toggleLoupe,
    markKeep,
    markDelete
  };
})();

window.CompareView = CompareView;
