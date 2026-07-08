/**
 * AI Photo Studio - UI Components
 * 通用 UI 组件：Toast、ProgressBar、Modal、Slider、Spinner
 */

const UI = (() => {

  // =====================
  // Toast 通知
  // =====================
  let toastContainer = null;
  let toastCounter = 0;
  const TOAST_MAX_VISIBLE = 3;

  const TOAST_ICONS = {
    success: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    warning: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    error: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    info: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
  };

  function ensureToastContainer() {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.style.cssText = `
        position: fixed;
        bottom: 80px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        pointer-events: none;
      `;
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function dismissToast(toast) {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }

  function showToast(message, type = 'info', duration = 2000) {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;

    // Assign unique data-toast-id
    const toastId = `toast-${++toastCounter}`;
    toast.setAttribute('data-toast-id', toastId);

    // ARIA attributes for accessibility
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'polite');

    // Type icon SVG
    const iconHtml = TOAST_ICONS[type] || TOAST_ICONS.info;
    toast.insertAdjacentHTML('beforeend', iconHtml);

    // Message text
    const msgEl = document.createElement('span');
    msgEl.className = 'toast-message';
    msgEl.textContent = message;
    toast.appendChild(msgEl);

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    closeBtn.addEventListener('click', () => {
      clearTimeout(autoDismissTimer);
      dismissToast(toast);
    });
    toast.appendChild(closeBtn);

    // Remove oldest toast if exceeding max visible count
    while (container.children.length >= TOAST_MAX_VISIBLE) {
      const oldest = container.children[0];
      dismissToast(oldest);
      // Break to let hiding animation play; next overflow will be caught on subsequent calls
      break;
    }

    container.appendChild(toast);

    const autoDismissTimer = setTimeout(() => {
      dismissToast(toast);
    }, duration);

    return toast;
  }

  // =====================
  // ProgressBar 进度条
  // =====================
  function createProgressBar(container, options = {}) {
    const {
      initialValue = 0,
      showLabel = false,
      height = 6,
      color = 'var(--brand-accent)',
      bgColor = 'var(--bg-tertiary)'
    } = options;

    const wrapper = document.createElement('div');
    wrapper.style.cssText = `
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 4px;
    `;

    const barBg = document.createElement('div');
    barBg.style.cssText = `
      width: 100%;
      height: ${height}px;
      background: ${bgColor};
      border-radius: ${height / 2}px;
      overflow: hidden;
    `;

    const barFill = document.createElement('div');
    barFill.style.cssText = `
      height: 100%;
      width: ${initialValue}%;
      background: ${color};
      border-radius: ${height / 2}px;
      transition: width 0.3s ease;
    `;

    barBg.appendChild(barFill);
    wrapper.appendChild(barBg);

    let labelEl = null;
    if (showLabel) {
      labelEl = document.createElement('div');
      labelEl.style.cssText = `
        font-size: var(--text-xs);
        color: var(--text-secondary);
        font-family: var(--font-mono);
        text-align: right;
      `;
      labelEl.textContent = `${initialValue.toFixed(0)}%`;
      wrapper.appendChild(labelEl);
    }

    if (container) {
      container.appendChild(wrapper);
    }

    return {
      element: wrapper,
      setValue(value) {
        const v = Math.max(0, Math.min(100, value));
        barFill.style.width = `${v}%`;
        if (labelEl) labelEl.textContent = `${v.toFixed(0)}%`;
      },
      getValue() {
        return parseFloat(barFill.style.width) || 0;
      }
    };
  }

  // =====================
  // Modal 模态框
  // =====================
  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const modal = e.currentTarget;
    const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function showModal(options = {}) {
    const {
      title = '',
      content = '',
      confirmText = '确定',
      cancelText = '取消',
      showCancel = true,
      onConfirm = null,
      onCancel = null,
      width = '400px'
    } = options;

    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(4px);
      animation: uiFadeIn 0.2s ease;
    `;

    const modal = document.createElement('div');
    modal.style.cssText = `
      background: var(--bg-secondary);
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      width: ${width};
      max-width: 90vw;
      max-height: 80vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: uiSlideUp 0.3s ease;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      padding: 16px 20px;
      border-bottom: 1px solid var(--border-subtle);
      font-size: var(--text-lg);
      font-weight: var(--font-weight-semibold);
      color: var(--text-primary);
    `;
    header.textContent = title;

    const body = document.createElement('div');
    body.style.cssText = `
      padding: 20px;
      overflow-y: auto;
      flex: 1;
      color: var(--text-secondary);
      font-size: var(--text-sm);
      line-height: 1.6;
    `;
    if (typeof content === 'string') {
      body.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      body.appendChild(content);
    }

    const footer = document.createElement('div');
    footer.style.cssText = `
      padding: 12px 20px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    `;

    if (showCancel) {
      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = cancelText;
      cancelBtn.style.cssText = `
        padding: 8px 16px;
        border: 1px solid var(--border-default);
        background: var(--bg-tertiary);
        color: var(--text-primary);
        border-radius: var(--radius-md);
        font-size: var(--text-sm);
        cursor: pointer;
        transition: all 0.2s;
      `;
      cancelBtn.addEventListener('mouseenter', () => {
        cancelBtn.style.background = 'var(--bg-elevated)';
      });
      cancelBtn.addEventListener('mouseleave', () => {
        cancelBtn.style.background = 'var(--bg-tertiary)';
      });
      cancelBtn.addEventListener('click', () => {
        if (onCancel) onCancel();
        close();
      });
      footer.appendChild(cancelBtn);
    }

    const confirmBtn = document.createElement('button');
    confirmBtn.textContent = confirmText;
    confirmBtn.style.cssText = `
      padding: 8px 16px;
      border: none;
      background: var(--brand-accent);
      color: #fff;
      border-radius: var(--radius-md);
      font-size: var(--text-sm);
      cursor: pointer;
      transition: all 0.2s;
    `;
    confirmBtn.addEventListener('mouseenter', () => {
      confirmBtn.style.opacity = '0.9';
    });
    confirmBtn.addEventListener('mouseleave', () => {
      confirmBtn.style.opacity = '1';
    });
    confirmBtn.addEventListener('click', () => {
      if (onConfirm) {
        const result = onConfirm();
        if (result !== false) close();
      } else {
        close();
      }
    });
    footer.appendChild(confirmBtn);

    modal.appendChild(header);
    modal.appendChild(body);
    modal.appendChild(footer);
    overlay.appendChild(modal);

    function close() {
      overlay.style.animation = 'uiFadeOut 0.2s ease forwards';
      modal.style.animation = 'uiSlideDown 0.2s ease forwards';
      setTimeout(() => overlay.remove(), 200);
    }

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        if (onCancel) onCancel();
        close();
      }
    });

    // 添加动画样式
    if (!document.getElementById('ui-modal-styles')) {
      const style = document.createElement('style');
      style.id = 'ui-modal-styles';
      style.textContent = `
        @keyframes uiFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes uiFadeOut { from { opacity: 1; } to { opacity: 0; } }
        @keyframes uiSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes uiSlideDown {
          from { opacity: 1; transform: translateY(0); }
          to { opacity: 0; transform: translateY(20px); }
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(overlay);

    // Focus trap: bind trapFocus to the overlay (dialog container)
    overlay.addEventListener('keydown', trapFocus);

    // Auto-focus the first focusable element inside the modal
    requestAnimationFrame(() => {
      const focusable = overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (focusable.length > 0) focusable[0].focus();
    });

    // Save the previously focused element and enhance close with focus cleanup
    let previousActiveElement = document.activeElement;

    const _originalClose = close;
    close = function() {
      overlay.removeEventListener('keydown', trapFocus);
      _originalClose();
      // Restore focus to the element that had focus before the modal opened
      if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
        previousActiveElement.focus();
      }
    };

    return {
      element: overlay,
      close,
      setContent(html) {
        body.innerHTML = html;
      },
      setTitle(text) {
        header.textContent = text;
      }
    };
  }

  // =====================
  // Spinner 加载动画
  // =====================
  function createSpinner(container, options = {}) {
    const { size = 24, color = 'var(--brand-accent)' } = options;

    const spinner = document.createElement('div');
    spinner.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      border: 2px solid var(--bg-tertiary);
      border-top-color: ${color};
      border-radius: 50%;
      animation: uiSpin 0.8s linear infinite;
    `;

    if (!document.getElementById('ui-spinner-styles')) {
      const style = document.createElement('style');
      style.id = 'ui-spinner-styles';
      style.textContent = `
        @keyframes uiSpin {
          to { transform: rotate(360deg); }
        }
      `;
      document.head.appendChild(style);
    }

    if (container) {
      container.appendChild(spinner);
    }

    return {
      element: spinner,
      show() { spinner.style.display = 'block'; },
      hide() { spinner.style.display = 'none'; },
      remove() { spinner.remove(); }
    };
  }

  // =====================
  // Slider 滑块
  // =====================
  function createSlider(container, options = {}) {
    const {
      label = '',
      id = '',
      min = 0,
      max = 100,
      step = 1,
      value = 50,
      onChange = null,
      showValue = true
    } = options;

    const row = document.createElement('div');
    row.style.cssText = `
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: var(--text-xs);
      color: var(--text-secondary);
    `;

    const nameLabel = document.createElement('span');
    nameLabel.textContent = label;

    header.appendChild(nameLabel);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = min;
    slider.max = max;
    slider.step = step;
    slider.value = value;
    slider.className = 'param-slider';

    // Add aria-label for accessibility
    slider.setAttribute('aria-label', label || id || 'Slider');

    // Add aria-valuenow, aria-valuemin, aria-valuemax
    slider.setAttribute('aria-valuemin', min);
    slider.setAttribute('aria-valuemax', max);
    slider.setAttribute('aria-valuenow', value);

    if (id) {
      slider.id = id;
    }

    let valueDisplay = null;
    if (showValue) {
      valueDisplay = document.createElement('span');
      valueDisplay.textContent = parseFloat(value).toFixed(step < 1 ? 2 : 0);
      header.appendChild(valueDisplay);
    }

    row.appendChild(header);
    row.appendChild(slider);

    slider.addEventListener('input', function() {
      slider.setAttribute('aria-valuenow', this.value);
      if (valueDisplay) {
        valueDisplay.textContent = parseFloat(this.value).toFixed(step < 1 ? 2 : 0);
      }
      if (onChange) onChange(parseFloat(this.value), slider);
    });

    if (container) {
      container.appendChild(row);
    }

    return {
      element: row,
      slider,
      getValue() { return parseFloat(slider.value); },
      setValue(val) {
        slider.value = val;
        slider.setAttribute('aria-valuenow', val);
        if (valueDisplay) {
          valueDisplay.textContent = parseFloat(val).toFixed(step < 1 ? 2 : 0);
        }
      }
    };
  }

  // =====================
  // 数字滚动动画
  // =====================
  function animateNumber(element, from, to, duration = 1000) {
    const startTime = performance.now();
    const diff = to - from;

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = from + diff * easeProgress;
      element.textContent = current.toFixed(2);

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }

    requestAnimationFrame(update);
  }

  // =====================
  // 确认对话框
  // =====================
  function confirmDialog(message, onConfirm, onCancel) {
    return showModal({
      title: '确认操作',
      content: `<p>${message}</p>`,
      confirmText: '确定',
      cancelText: '取消',
      showCancel: true,
      onConfirm,
      onCancel
    });
  }

  return {
    showToast,
    createProgressBar,
    showModal,
    confirmDialog,
    createSpinner,
    createSlider,
    animateNumber
  };
})();

window.UI = UI;
