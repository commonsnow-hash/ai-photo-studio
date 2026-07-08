const ColorGradingEnhance = (() => {
  function init() {
    if (typeof ReferencePresets === 'undefined') {
      console.warn('ColorGradingEnhance: ReferencePresets 未加载');
      return;
    }
    injectPresetLibrary();
    initShortcuts();
  }

  function injectPresetLibrary() {
    const leftPanel = document.querySelector('.color-left-panel, .retouch-left, [class*="left"]');
    if (!leftPanel) {
      const main = document.querySelector('main');
      if (!main) return;
    }

    const presets = ReferencePresets.getBuiltin();
    const panel = document.createElement('div');
    panel.className = 'preset-library-enhance detail-card';
    panel.style.cssText = `
      margin-bottom: 16px;
      padding: 12px;
      background: var(--bg-secondary);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
    `;

    let presetsHtml = presets.map(p => `
      <div class="preset-library-item" data-id="${p.id}" title="${p.description}" style="cursor: pointer; transition: all 0.2s;">
        <div class="preset-library-thumb" style="
          aspect-ratio: 3/2;
          border-radius: 6px;
          background: ${p.thumbnail};
          margin-bottom: 6px;
          border: 2px solid transparent;
        "></div>
        <div class="text-xs font-medium" style="color: var(--text-primary);">${p.name}</div>
      </div>
    `).join('');

    panel.innerHTML = `
      <div class="section-title" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; cursor: pointer;" id="presetLibToggle">
        <span>风格预设库</span>
        <svg class="w-3.5 h-3.5 text-tertiary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" id="presetLibIcon"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div id="presetLibContent">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">
          ${presetsHtml}
        </div>
        <div style="margin-top: 8px;">
          <button id="uploadRefBtn" style="width: 100%; padding: 6px; border-radius: 6px; background: var(--bg-tertiary); border: 1px dashed var(--border-subtle); color: var(--text-tertiary); font-size: 11px; cursor: pointer;">
            + 上传自定义参考图
          </button>
          <input type="file" id="refFileInput" accept="image/*" style="display: none;">
        </div>
      </div>
    `;

    const firstDetailCard = document.querySelector('.culling-right .detail-card, .detail-card');
    if (firstDetailCard && firstDetailCard.parentNode) {
      firstDetailCard.parentNode.insertBefore(panel, firstDetailCard);
    } else {
      const rightCol = document.querySelector('.culling-right, .color-right, .retouch-right');
      if (rightCol) {
        rightCol.insertBefore(panel, rightCol.firstChild);
      }
    }

    const toggle = document.getElementById('presetLibToggle');
    const content = document.getElementById('presetLibContent');
    const icon = document.getElementById('presetLibIcon');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const isHidden = content.style.display === 'none';
        content.style.display = isHidden ? 'block' : 'none';
        icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      });
    }

    document.querySelectorAll('.preset-library-item').forEach(item => {
      item.addEventListener('click', () => {
        const id = item.dataset.id;
        applyPreset(id);
        document.querySelectorAll('.preset-library-item .preset-library-thumb').forEach(t => {
          t.style.borderColor = 'transparent';
        });
        item.querySelector('.preset-library-thumb').style.borderColor = 'var(--brand-accent)';
      });
    });

    const uploadBtn = document.getElementById('uploadRefBtn');
    const fileInput = document.getElementById('refFileInput');
    if (uploadBtn && fileInput) {
      uploadBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', handleUpload);
    }
  }

  function applyPreset(id) {
    const preset = ReferencePresets.getPreset(id);
    if (!preset) return;
    ReferencePresets.applyPreset(id);
    showToast(`已应用「${preset.name}」风格`);
  }

  function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const preset = ReferencePresets.addUserPreset(
        file.name.replace(/\.[^/.]+$/, ''),
        ev.target.result,
        {}
      );
      showToast(`已添加自定义预设「${preset.name}」`);
    };
    reader.readAsDataURL(file);
  }

  function initShortcuts() {
    if (typeof ShortcutManager === 'undefined') return;
    ShortcutManager.setScope('colorgrading');
  }

  function showToast(message) {
    let toast = document.getElementById('enhanceToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'enhanceToast';
      toast.style.cssText = `
        position: fixed; top: 80px; left: 50%; transform: translateX(-50%);
        background: var(--bg-elevated); color: var(--text-primary);
        padding: 8px 16px; border-radius: 8px;
        border: 1px solid var(--border-subtle);
        font-size: 13px; z-index: 1000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        opacity: 0; transition: opacity 0.2s ease;
        pointer-events: none;
      `;
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = '0';
    }, 2000);
  }

  return {
    init
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  const isColorPage = window.location.pathname.includes('colorgrading') ||
                     window.location.pathname.includes('retouching');
  if (isColorPage) {
    setTimeout(() => ColorGradingEnhance.init(), 100);
  }
});
