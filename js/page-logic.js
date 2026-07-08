/**
 * AI Photo Studio - Page Logic
 * 页面交互逻辑 - 增强版（集成 CullingEngine / ArenaManager / RetouchEngine / ColorEngine / WorkflowEngine）
 */

// =====================
// 增强版初始化
// =====================
document.addEventListener('DOMContentLoaded', () => {
  if (window.StateManager) {
    StateManager.init();
  }

  // 调用原有初始化（各页面内联脚本优先，旧版逻辑作为后备）
  initCullingPage();
  initArenaPage();
  initRetouchingPage();
  initColorGradingPage();
  initWorkflowPage();
  initEnhancedFeatures();

  // Footer expand/collapse
  const footerExpandBtn = document.querySelector('.footer-expand-btn');
  const footerExtra = document.querySelector('.footer-extra');
  if (footerExpandBtn && footerExtra) {
    footerExpandBtn.addEventListener('click', () => {
      footerExtra.classList.toggle('hidden');
      const svg = footerExpandBtn.querySelector('svg');
      if (svg) {
        svg.style.transform = footerExtra.classList.contains('hidden') ? '' : 'rotate(180deg)';
      }
    });
  }
});

// 增强功能初始化
function initEnhancedFeatures() {
  // Arena 页增强：7 种决策 + Undo/Redo
  if (window.ArenaManager) {
    initArenaEnhancements();
  }

  // 修图页增强：11 步管线
  if (window.RetouchEngine) {
    initRetouchEnhancements();
  }

  // 调色页增强：5 种算法
  if (window.ColorEngine) {
    initColorEnhancements();
  }

  // 工作流页增强
  if (window.WorkflowEngine) {
    initWorkflowEnhancements();
  }
}

// =====================
// 工具函数
// =====================
function $(selector) {
  return document.querySelector(selector);
}

function $$(selector) {
  return document.querySelectorAll(selector);
}

// Toast stacking: track active toasts to compute vertical offset
let _toastStackId = 0;
let _activeToasts = [];

function showToast(message, duration = 2000) {
  // Only inject shared keyframes once
  if (!document.getElementById('_toast-keyframes')) {
    const style = document.createElement('style');
    style.id = '_toast-keyframes';
    style.textContent = `
      @keyframes toastIn {
        from { opacity: 0; transform: translateX(-50%) translateY(20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes toastOut {
        from { opacity: 1; transform: translateX(-50%) translateY(0); }
        to { opacity: 0; transform: translateX(-50%) translateY(20px); }
      }
    `;
    document.head.appendChild(style);
  }

  const toast = document.createElement('div');
  const toastId = 'toast-' + (++_toastStackId);
  toast.id = toastId;
  toast.className = 'toast-notification';
  // A11y: 让屏幕阅读器自动朗读
  toast.setAttribute('role', 'alert');
  toast.setAttribute('aria-live', 'polite');
  toast.setAttribute('aria-atomic', 'true');
  toast.textContent = message;

  // Calculate stacking offset based on existing active toasts
  const existingCount = _activeToasts.length;
  const toastHeight = 48; // approximate height (12px padding * 2 + ~24px content)
  const toastGap = 8;
  const bottomBase = 80;
  const bottomOffset = bottomBase + existingCount * (toastHeight + toastGap);

  toast.style.cssText = `
    position: fixed;
    bottom: ${bottomOffset}px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--bg-elevated);
    color: var(--text-primary);
    padding: 12px 24px;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-default);
    font-size: var(--text-sm);
    z-index: 9999;
    animation: toastIn 0.3s ease;
    box-shadow: 0 10px 40px rgba(0,0,0,0.5);
    transition: bottom 0.3s ease;
  `;

  _activeToasts.push(toast);
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => {
      toast.remove();
      _activeToasts = _activeToasts.filter(t => t.id !== toastId);
      // Reposition remaining toasts upward
      _activeToasts.forEach((t, i) => {
        t.style.bottom = (bottomBase + i * (toastHeight + toastGap)) + 'px';
      });
    }, 300);
  }, duration);
}

function getScoreClass(score) {
  if (score >= 0.8) return 'good';
  if (score >= 0.6) return 'medium';
  return 'low';
}

// =====================
// Culling Page Logic
// =====================
function shouldSkipCullingInit() {
  if (window._cullingInlineInit) return true;
  if (window._cullingLegacyInit) return true;
  if (document.getElementById('cullingPickFolderBtn')) return true;
  if (document.getElementById('cullingFolderPanel')) return true;
  if (document.getElementById('galleryEmptyState')) return true;
  if (typeof window.startCulling === 'function') return true;
  return false;
}

function initCullingPage() {
  if (!document.querySelector('.culling-layout')) return;

  if (shouldSkipCullingInit()) return;
  window._cullingLegacyInit = true;

  const state = window.StateManager;
  let images = [];
  try {
    if (state.getWorkflowImages) {
      const wf = state.getWorkflowImages('culling');
      if (Array.isArray(wf) && wf.length > 0) {
        images = wf.slice(0, 16);
      }
    }
    if (images.length === 0 && typeof state.getImages === 'function') {
      const all = state.getImages();
      if (Array.isArray(all) && all.length > 0) {
        images = all.slice(0, 16);
      }
    }
  } catch (e) {
    // Observability: 上报错误到 Console + 自定义事件总线
    Observability.report('initCullingPage.failed', { error: e.message });
    images = [];
  }
  const imagesView = images;
  let currentPreviewIndex = 0;

  // 动态生成缩略图
  const galleryGrid = $('.gallery-grid');
  if (galleryGrid) {
    galleryGrid.innerHTML = imagesView.map((img, index) => `
      <div class="gallery-thumb ${img.selected ? 'selected' : ''}"
           data-index="${index}"
           role="button"
           tabindex="0"
           aria-selected="${img.selected ? 'true' : 'false'}"
           aria-label="${img.filename}, 评分 ${img.score.toFixed(2)}">
        <div class="thumb-bg" style="background: ${img.gradient};">
          <img src="${img.sampleSrc}" alt="${img.filename}"
               style="width: 100%; height: 100%; object-fit: cover;"
               loading="lazy"
               onerror="handleImageError(this, '${img.filename.replace(/'/g, "\\'")}')">
        </div>
        ${img.starred ? '<div class="thumb-star">&#11088;</div>' : ''}
        <div class="thumb-overlay">
          <span class="thumb-filename">${img.filename.replace('.RAW', '')}</span>
          <span class="thumb-score ${getScoreClass(img.score)}">${img.score.toFixed(2)}</span>
        </div>
      </div>
    `).join('');

    /**
     * 图片加载失败处理（友好降级 + Toast 提示）
     */
    function handleImageError(imgEl, filename) {
      if (!imgEl || !imgEl.parentElement) return;
      // 替换为错误状态
      const parent = imgEl.parentElement;
      parent.innerHTML = `
        <div class="error-state" role="alert" style="padding:12px; font-size:11px;">
          <div class="error-state-icon" style="font-size:20px;">⚠️</div>
          <div class="error-state-message">图片加载失败</div>
          <div class="error-state-action" style="font-size:10px; margin-top:4px;">${filename}</div>
        </div>
      `;
      // 触发 Toast 提示（首次失败时）
      if (!window._imgErrorReported) {
        window._imgErrorReported = true;
        if (window.UI && UI.showToast) {
          UI.showToast('部分图片加载失败，请检查资源', 'warning');
        }
      }
    }
    window.handleImageError = handleImageError;

    // 缩略图点击 + 键盘支持
    $$('.gallery-thumb').forEach((thumb, index) => {
      const onActivate = (e) => {
        const img = imagesView[index];

        // 切换选中状态
        thumb.classList.toggle('selected');
        const isSelected = thumb.classList.contains('selected');
        thumb.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        if (img) img.selected = isSelected;
        if (img && state.toggleImageSelection) {
          state.toggleImageSelection(img.id);
        }
        updateSelectedCount();

        // 更新预览
        currentPreviewIndex = index;
        updatePreview(img);
      };

      thumb.addEventListener('click', onActivate);
      // A11y: 键盘 Enter/Space 触发
      thumb.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate(e);
        }
      });
    });

    // Double-click thumbnail to open Lightbox
    $$('.gallery-thumb').forEach((thumb, index) => {
      thumb.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.Lightbox && images.length) {
          const lbImages = images.map(img => ({
            src: img.sampleSrc || '',
            name: img.filename || ''
          }));
          window.Lightbox.open(lbImages, index);
        }
      });
    });
  }

  // 初始化预览
  if (images.length > 0) {
    updatePreview(images[0]);
  }

  // 预设切换
  $$('.preset-card').forEach(card => {
    card.addEventListener('click', () => {
      $$('.preset-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      const presetId = card.dataset.preset;
      if (presetId) {
        if (typeof state.setCullingPreset === 'function') {
          state.setCullingPreset(presetId);
        }
        const presetsList = window.presets || (state.getAllPresets && state.getAllPresets()) || [];
        const presetName = presetsList.find(p => p.id === presetId)?.name || presetId;
        showToast(`已切换到「${presetName}」预设`);
      }
    });
  });

  // 选取比例滑块
  const ratioSlider = $('.ratio-slider');
  if (ratioSlider) {
    ratioSlider.addEventListener('input', () => {
      const value = parseInt(ratioSlider.value) / 100;
      if (typeof state.setSelectRatio === 'function') {
        state.setSelectRatio(value);
      }
    });
  }

  // 开始选片按钮 — skip if inline script already bound (has startCulling in scope)
  const startBtn = $('.btn-culling-start');
  if (startBtn && typeof window.startCulling !== 'function') {
    startBtn.addEventListener('click', () => {
      startBtn.disabled = true;
      const originalText = startBtn.textContent;
      startBtn.textContent = '选片处理中...';
      simulateCullingProgress(() => {
        startBtn.disabled = false;
        startBtn.textContent = originalText;
        showToast(`选片完成！已选取 ${state.getSelectedCount()} 张照片`);
      });
    });
  }

  // 全选/反选/仅星标
  $$('.culling-center button').forEach(btn => {
    const text = btn.textContent.trim();
    if (text === '全选') {
      btn.addEventListener('click', () => {
        images.forEach(img => img.selected = true);
        $$('.gallery-thumb').forEach(t => t.classList.add('selected'));
        updateSelectedCount();
        showToast('已全选');
      });
    }
    if (text === '反选') {
      btn.addEventListener('click', () => {
        images.forEach((img, i) => {
          img.selected = !img.selected;
          const thumb = $$('.gallery-thumb')[i];
          if (thumb) thumb.classList.toggle('selected', img.selected);
        });
        updateSelectedCount();
        showToast('已反选');
      });
    }
    if (text === '仅星标') {
      btn.addEventListener('click', () => {
        images.forEach((img, i) => {
          img.selected = img.starred;
          const thumb = $$('.gallery-thumb')[i];
          if (thumb) thumb.classList.toggle('selected', img.starred);
        });
        updateSelectedCount();
        showToast(`已选中 ${imagesView.filter(i => i.starred).length} 张星标照片`);
      });
    }
  });

  function updateSelectedCount() {
    const selectedCountEl = document.getElementById('cullingSelectedCount');
    if (selectedCountEl) {
      selectedCountEl.textContent = state.getSelectedCount();
    }
  }

  function updatePreview(img) {
    const preview = $('.preview-placeholder');
    if (preview && img) {
      preview.style.background = '#1a1a1a';
      preview.style.cursor = 'pointer';
      preview.innerHTML = `
        <img src="${img.sampleSrc}" alt="${img.filename}" 
             style="width: 100%; height: 100%; object-fit: contain;"
             onerror="this.style.display='none'">
      `;

      // Click preview to open Lightbox
      preview.onclick = () => {
        if (window.Lightbox && images.length && currentPreviewIndex >= 0) {
          const lbImages = images.map(i => ({
            src: i.sampleSrc || '',
            name: i.filename || ''
          }));
          window.Lightbox.open(lbImages, currentPreviewIndex);
        }
      };
    }

    // 更新文件信息
    const detailRows = $$('.detail-card .detail-row .detail-value');
    if (detailRows.length >= 5) {
      detailRows[0].textContent = img.filename;
      detailRows[1].textContent = img.path;
      detailRows[2].textContent = `${img.width} x ${img.height}`;
      detailRows[3].textContent = img.size;
      detailRows[4].textContent = img.format;
    }

    // 更新评分明细
    const scoreValues = $$('.score-item-value');
    if (scoreValues.length >= 4) {
      scoreValues[0].textContent = img.qualityScore.toFixed(2);
      scoreValues[1].textContent = img.faceScore.toFixed(2);
      scoreValues[2].textContent = img.uniqueness.toFixed(2);
      scoreValues[3].textContent = img.aestheticScore.toFixed(2);
    }

    // 更新综合评分
    const compositeScore = $('.composite-score');
    if (compositeScore) {
      compositeScore.textContent = img.score.toFixed(2);
    }
  }

  function simulateCullingProgress(callback) {
    const phases = ['扫描解码', '初筛过滤', '人脸检测', '画质评分', '去重', '美学评分', '综合排名'];
    const phaseNames = $$('.phase-name');
    const progressBar = $('.progress-bar-fill');
    let currentPhase = 0;
    let progress = 0;

    const interval = setInterval(() => {
      progress += 2 + Math.random() * 3;

      const newPhase = Math.min(Math.floor(progress / (100 / phases.length)), phases.length - 1);
      if (newPhase !== currentPhase) {
        currentPhase = newPhase;
        if (phaseNames[currentPhase]) {
          phaseNames[currentPhase].style.color = 'var(--brand-accent)';
        }
      }

      if (progressBar) {
        progressBar.style.width = `${Math.min(progress, 100)}%`;
      }

      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(callback, 200);
      }
    }, 80);
  }
}

// =====================
// Arena Page Logic
// =====================
function shouldSkipArenaInit() {
  if (window.arenaInitialized) return true;
  if (window._arenaLegacyInit) return true;
  if (window.ArenaManager && ArenaManager.getGroups && ArenaManager.getGroups().length > 0) return true;
  if (document.getElementById('arenaProgressText')) return true;
  if (document.getElementById('arenaGoToRetouchBtn')) return true;
  return false;
}

function initArenaPage() {
  if (!document.querySelector('.arena-image-panel') && !document.querySelector('.arena-vote-btn')) return;

  if (shouldSkipArenaInit()) return;
  window._arenaLegacyInit = true;

  const state = window.StateManager;
  const sampleImages = (window.sampleImages && window.sampleImages.length > 0)
    ? window.sampleImages
    : ((state.getSampleImages && state.getSampleImages()) || []);
  let currentPair = 0;
  const totalPairs = 12;
  let winners = [];
  let history = [];

  // 生成对比对
  const pairs = [];
  for (let i = 0; i < totalPairs; i++) {
    pairs.push({
      left: sampleImages[i % sampleImages.length],
      right: sampleImages[(i + 1) % sampleImages.length]
    });
  }

  // 初始化图片
  updatePair(pairs[0]);

  // Double-click arena panel to open Lightbox
  $$('.arena-image-panel').forEach((panel, index) => {
    panel.style.cursor = 'zoom-in';
    panel.addEventListener('dblclick', () => {
      if (window.Lightbox && pairs.length && currentPair >= 0) {
        const pair = pairs[currentPair];
        const lbImages = [
          { src: pair?.left?.src || '', name: pair?.left?.filename || 'Left' },
          { src: pair?.right?.src || '', name: pair?.right?.filename || 'Right' }
        ];
        window.Lightbox.open(lbImages, index);
      }
    });
  });

  // 投票按钮
  $$('.arena-vote-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.textContent.trim();
      let vote = '';

      if (text.includes('左侧胜出')) {
        vote = 'left';
        winners.push(pairs[currentPair].left);
      } else if (text.includes('右侧胜出')) {
        vote = 'right';
        winners.push(pairs[currentPair].right);
      } else if (text.includes('都保留')) {
        vote = 'both';
        winners.push(pairs[currentPair].left, pairs[currentPair].right);
      } else if (text.includes('都淘汰')) {
        vote = 'reject';
      } else if (text.includes('跳过')) {
        vote = 'skip';
        showToast('已跳过本轮');
      }

      history.push({ pair: currentPair, vote });
      showToast(`已投票: ${text}`);

      if (currentPair < totalPairs - 1) {
        currentPair++;
        updatePair(pairs[currentPair]);
        updateProgress();
      } else {
        showToast(`所有组别投票完成！已选出 ${winners.length} 张`);
      }
    });
  });

  // 撤销
  const undoBtn = document.querySelector('button[onclick*="undo"]') || $$('button')[10];
  if (undoBtn && history.length > 0) {
    undoBtn.addEventListener('click', () => {
      if (history.length > 0) {
        const last = history.pop();
        currentPair = last.pair;
        if (last.vote === 'left' || last.vote === 'right' || last.vote === 'both') {
          winners.pop();
          if (last.vote === 'both') winners.pop();
        }
        updatePair(pairs[currentPair]);
        updateProgress();
        showToast('已撤销上一步');
      }
    });
  }

  function updatePair(pair) {
    const panels = $$('.arena-image-panel');
    if (panels.length >= 2) {
      // 左侧
      const leftPlaceholder = panels[0].querySelector('.placeholder-img');
      if (leftPlaceholder) {
        leftPlaceholder.style.background = '#1a1a1a';
        leftPlaceholder.innerHTML = `
          <img src="${pair.left.src}" alt="" 
               style="width: 100%; height: 100%; object-fit: contain;"
               onerror="this.style.display='none'">
        `;
      }
      const leftBadge = panels[0].querySelector('.arena-filename-badge');
      if (leftBadge) leftBadge.textContent = pair.left.filename;

      // 右侧
      const rightPlaceholder = panels[1].querySelector('.placeholder-img');
      if (rightPlaceholder) {
        rightPlaceholder.style.background = '#1a1a1a';
        rightPlaceholder.innerHTML = `
          <img src="${pair.right.src}" alt="" 
               style="width: 100%; height: 100%; object-fit: contain;"
               onerror="this.style.display='none'">
        `;
      }
      const rightBadge = panels[1].querySelector('.arena-filename-badge');
      if (rightBadge) rightBadge.textContent = pair.right.filename;
    }
  }

  function updateProgress() {
    const progressFill = $('.arena-progress-bar-fill');
    if (progressFill) {
      progressFill.style.width = `${((currentPair + 1) / totalPairs) * 100}%`;
    }

    const groupText = $('.arena-progress-bar + div + div .text-sm:last-child');
    if (groupText) {
      groupText.textContent = `第 ${currentPair + 1} 组 / 共 ${totalPairs} 组`;
    }
  }
}

// ===== Arena Keyboard Shortcuts =====
document.addEventListener('keydown', function(e) {
    // Only active on arena page
    if (!document.querySelector('.arena-layout')) return;
    
    const voteButtons = document.querySelectorAll('.arena-vote-btn');
    if (voteButtons.length < 5) return;
    
    switch(e.key) {
        case 'ArrowLeft':
            e.preventDefault();
            voteButtons[0].click(); // Vote Left
            break;
        case 'ArrowRight':
            e.preventDefault();
            voteButtons[1].click(); // Vote Right
            break;
        case 'ArrowUp':
            e.preventDefault();
            voteButtons[2].click(); // Skip
            break;
        case 'ArrowDown':
            e.preventDefault();
            voteButtons[3].click(); // Both
            break;
    }
});

// =====================
// Retouching Page Logic
// =====================
function shouldSkipRetouchInit() {
  if (window.retouchInitialized) return true;
  if (window._retouchLegacyInit) return true;
  if (window.RetouchEngine && RetouchEngine.getSteps) return true;
  if (document.querySelector('.retouch-pipeline')) return true;
  if (document.getElementById('retouchGoToColorBtn')) return true;
  return false;
}

function initRetouchingPage() {
  if (!document.querySelector('.retouching-layout')) return;

  if (shouldSkipRetouchInit()) return;
  window._retouchLegacyInit = true;

  const processor = window.ImageProcessor;
  let currentImage = null;
  let afterCanvas = null;
  let isProcessing = false;

  const retouchParams = {
    skinSmoothing: 0.5,
    whitening: 0.2,
    blemishRemoval: 0.5,
    codeformerFidelity: 0.7
  };

  // 加载默认图片
  const beforeImg = $('.comparison-before');
  const defaultSrc = '../assets/samples/photo-01.png';

  processor.loadImage(defaultSrc).then(img => {
    currentImage = img;
    updateAfterImage();

    // 更新 info bar
    const infoBar = $('.comparison-info-bar');
    if (infoBar) {
      infoBar.innerHTML = `
        <span>分辨率: ${img.width} x ${img.height}</span>
        <span class="info-separator">|</span>
        <span>文件大小: 15.2 MB</span>
        <span class="info-separator">|</span>
        <span>格式: JPG</span>
      `;
    }

    // Click comparison images to open Lightbox
    const compImages = document.querySelectorAll('.comparison-panel img');
    compImages.forEach((cImg, index) => {
      cImg.style.cursor = 'zoom-in';
      cImg.addEventListener('dblclick', () => {
        if (window.Lightbox) {
          const sources = Array.from(compImages).map(i => ({
            src: i.src || '',
            name: i.closest('.comparison-before') ? '原图' : '效果'
          }));
          window.Lightbox.open(sources, index);
        }
      });
    });
  });

  // 滑块实时更新
  $$('.param-slider').forEach(slider => {
    slider.addEventListener('input', () => {
      const value = parseFloat(slider.value);
      const valueSpan = slider.parentElement.querySelector('.slider-value');
      if (valueSpan) {
        valueSpan.textContent = value.toFixed(2);
      }

      const label = slider.closest('.param-row')?.querySelector('.param-label')?.textContent;
      if (label && currentImage) {
        if (label.includes('磨皮')) retouchParams.skinSmoothing = value;
        else if (label.includes('美白')) retouchParams.whitening = value;
        else if (label.includes('瑕疵')) retouchParams.blemishRemoval = value;
        else if (label.includes('保真')) retouchParams.codeformerFidelity = value;

        updateAfterImage();
      }
    });
  });

  // 开关切换
  $$('.toggle-switch input').forEach(toggle => {
    toggle.addEventListener('change', () => {
      const label = toggle.parentElement.parentElement.querySelector('.toggle-label');
      if (label) {
        showToast(`${label.textContent}: ${toggle.checked ? '开启' : '关闭'}`);
      }
      if (currentImage) updateAfterImage();
    });
  });

  // 开始精修按钮
  const retouchBtn = document.getElementById('startRetouchBtn');
  if (retouchBtn) {
    retouchBtn.addEventListener('click', async () => {
      if (isProcessing || !currentImage) return;
      isProcessing = true;
      retouchBtn.disabled = true;
      retouchBtn.textContent = '处理中 0%';

      const container = $('.comparison-container');
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 10;';

      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      container.appendChild(canvas);

      let progress = 0;
      const step = () => {
        progress += Math.random() * 8;
        if (progress >= 100) progress = 100;
        retouchBtn.textContent = `处理中 ${Math.round(progress)}%`;

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 扫描线效果
        const scanY = canvas.height * (progress / 100);
        const gradient = ctx.createLinearGradient(0, 0, 0, scanY);
        gradient.addColorStop(0, 'rgba(212, 212, 216, 0.15)');
        gradient.addColorStop(1, 'rgba(212, 212, 216, 0.05)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, scanY);

        ctx.strokeStyle = 'rgba(212, 212, 216, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, scanY);
        ctx.lineTo(canvas.width, scanY);
        ctx.stroke();

        if (progress < 100) {
          requestAnimationFrame(step);
        } else {
          canvas.remove();
          retouchBtn.disabled = false;
          retouchBtn.textContent = '开始精修';
          isProcessing = false;
          showToast('精修完成！');
          updateInfoBarWithTime(2.3);
        }
      };
      step();
    });
  }

  // 导出按钮
  $$('.btn-secondary').forEach(btn => {
    if (btn.textContent.includes('导出 LUT')) {
      btn.addEventListener('click', () => {
        showToast('正在生成 LUT 文件...');
        setTimeout(() => {
          showToast('LUT 已导出到: ~/Documents/AIStudio/LUT/');
        }, 1000);
      });
    }
    if (btn.textContent.includes('导出照片')) {
      btn.addEventListener('click', () => {
        showToast('正在导出精修照片...');
        setTimeout(() => {
          showToast('已导出 1 张照片到: ~/Photos/Retouched/');
        }, 800);
      });
    }
  });

  function updateAfterImage() {
    if (!currentImage) return;

    const afterImg = $('#comparisonAfter');
    if (!afterImg) return;

    const result = processor.applyRetouch(currentImage, retouchParams);
    afterImg.src = result.toDataURL('image/jpeg', 0.9);
  }

  function updateInfoBarWithTime(time) {
    const infoBar = $('.comparison-info-bar');
    if (infoBar) {
      infoBar.innerHTML = `
        <span>处理时间: ${time}s</span>
        <span class="info-separator">|</span>
        <span>分辨率: ${currentImage?.width || 0} x ${currentImage?.height || 0}</span>
        <span class="info-separator">|</span>
        <span>降级步骤: 无</span>
      `;
    }
  }
}

// =====================
// Color Grading Page Logic
// =====================
function shouldSkipColorGradingInit() {
  if (window.colorInitialized) return true;
  if (window._colorLegacyInit) return true;
  if (window.ColorEngine && ColorEngine.getAlgorithms) return true;
  if (document.querySelector('.algorithm-options')) return true;
  if (document.querySelector('.roi-toggle-container')) return true;
  if (document.getElementById('colorGoToWorkflowBtn')) return true;
  return false;
}

function initColorGradingPage() {
  if (!document.querySelector('.cg-layout')) return;

  if (shouldSkipColorGradingInit()) return;
  window._colorLegacyInit = true;

  const processor = window.ImageProcessor;
  let currentImage = null;
  let currentAlgorithm = 'auto';
  let strength = 0.7;
  let isProcessing = false;

  const defaultSrc = '../assets/samples/photo-05.png';

  processor.loadImage(defaultSrc).then(img => {
    currentImage = img;
    const beforeImg = $('.comparison-before');
    if (beforeImg) beforeImg.src = defaultSrc;
    updateAfterImage();
  });

  // 算法选择
  $$('.algo-option input[type="radio"]').forEach(radio => {
    radio.addEventListener('change', () => {
      $$('.algo-option').forEach(opt => opt.classList.remove('selected'));
      radio.closest('.algo-option').classList.add('selected');
      currentAlgorithm = radio.value;
      if (currentImage) updateAfterImage();

      const name = radio.closest('.algo-option')?.querySelector('span')?.textContent;
      showToast(`已选择: ${name}`);
    });
  });

  // 强度滑块
  $$('.cg-panel .param-slider').forEach(slider => {
    slider.addEventListener('input', () => {
      const value = parseFloat(slider.value);
      const valueSpan = slider.parentElement.querySelector('.slider-value');
      if (valueSpan) {
        valueSpan.textContent = value.toFixed(2);
      }

      const label = slider.closest('.param-row')?.querySelector('.param-label')?.textContent;
      if (label && currentImage) {
        if (label.includes('强度')) {
          strength = value;
          updateAfterImage();
        }
      }
    });
  });

  // 开关切换
  $$('.cg-panel .toggle-switch input').forEach(toggle => {
    toggle.addEventListener('change', () => {
      const label = toggle.parentElement.parentElement.querySelector('.toggle-label');
      if (label) {
        showToast(`${label.textContent}: ${toggle.checked ? '开启' : '关闭'}`);
      }
    });
  });

  // 开始调色按钮
  const colorBtn = document.getElementById('startColorBtn');
  if (colorBtn) {
    colorBtn.addEventListener('click', () => {
      if (isProcessing || !currentImage) return;
      isProcessing = true;
      colorBtn.disabled = true;
      colorBtn.textContent = '处理中...';

      // 更新审计日志
      const entries = $$('.audit-entry');
      entries.forEach((entry, i) => {
        setTimeout(() => {
          const timeEl = entry.querySelector('.audit-time');
          if (timeEl) {
            timeEl.textContent = `${Math.floor(Math.random() * 400 + 100)}ms`;
            timeEl.style.color = 'var(--state-success)';
          }
        }, i * 150);
      });

      setTimeout(() => {
        colorBtn.disabled = false;
        colorBtn.textContent = '开始调色';
        isProcessing = false;
        showToast('调色完成！');
        updateInfoBar(1.8);
      }, 1500);
    });
  }

  // 导出 LUT
  $$('.btn-secondary').forEach(btn => {
    if (btn.textContent.includes('.cube LUT') || btn.textContent.includes('导出')) {
      btn.addEventListener('click', () => {
        showToast('正在导出 .cube LUT 文件...');
        setTimeout(() => {
          showToast('LUT 已导出: AI-Studio-Session-LUT.cube');
        }, 1000);
      });
    }
  });

  function updateAfterImage() {
    if (!currentImage) return;

    const afterImg = $('#comparisonAfter');
    if (!afterImg) return;

    const result = processor.applyColorGrading(currentImage, currentAlgorithm, strength);
    afterImg.src = result.toDataURL('image/jpeg', 0.9);
  }

  function updateInfoBar(time) {
    const infoBar = $('.comparison-info-bar');
    if (infoBar) {
      infoBar.innerHTML = `
        <span>算法: ${currentAlgorithm} (OT1D)</span>
        <span class="info-separator">|</span>
        <span>处理时间: ${time}s</span>
        <span class="info-separator">|</span>
        <span>像素: ${(currentImage.width * currentImage.height / 1000000).toFixed(1)}M</span>
      `;
    }
  }
}

// =====================
// Workflow Page Logic
// =====================
function shouldSkipWorkflowInit() {
  if (window.workflowInitialized) return true;
  if (window._workflowLegacyInit) return true;
  if (window.WorkflowEngine && WorkflowEngine.STAGES) return true;
  if (document.querySelector('.wf-pipeline')) return true;
  if (document.querySelector('.wf-config-panel')) return true;
  if (document.querySelector('.wf-output-gallery')) return true;
  return false;
}

function initWorkflowPage() {
  if (!document.querySelector('.wf-stage-item')) return;

  if (shouldSkipWorkflowInit()) return;
  window._workflowLegacyInit = true;

  const sampleImages = window.sampleImages || [];
  let isRunning = false;

  // 输出画廊 - 动态创建
  const galleryContainer = $('.wf-gallery-empty');
  if (galleryContainer && sampleImages.length > 0) {
    const parent = galleryContainer.parentElement;
    const title = parent.querySelector('.wf-section-title');

    const galleryGrid = document.createElement('div');
    galleryGrid.className = 'wf-output-gallery';
    galleryGrid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-top: 12px;
    `;

    for (let i = 0; i < 8; i++) {
      const img = sampleImages[i % sampleImages.length];
      const item = document.createElement('div');
      item.className = 'wf-gallery-item';
      item.style.cssText = `
        aspect-ratio: 3/4;
        border-radius: var(--radius-sm);
        background: var(--bg-tertiary);
        overflow: hidden;
        position: relative;
      `;
      item.innerHTML = `
        <img src="${img.src}" alt="" 
             style="width: 100%; height: 100%; object-fit: cover; opacity: 0.2; transition: opacity 0.6s ease;"
             class="wf-gallery-img"
             data-index="${i}"
             onerror="this.style.display='none'">
      `;
      galleryGrid.appendChild(item);
    }

    galleryContainer.style.display = 'none';
    parent.appendChild(galleryGrid);
  }

  // 阶段开关
  $$('.wf-toggle-switch').forEach(toggle => {
    toggle.addEventListener('click', () => {
      toggle.classList.toggle('on');
      const label = toggle.parentElement.querySelector('.wf-toggle-label');
      if (label) {
        showToast(`${label.textContent}: ${toggle.classList.contains('on') ? '开启' : '关闭'}`);
      }
    });
  });

  // 浏览按钮
  $$('.wf-browse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      showToast('文件夹选择（模拟）');
    });
  });

  // 开始批量处理
  const startBtns = $$('button');
  let startBtn = null;
  startBtns.forEach(btn => {
    if (btn.textContent.includes('开始批量')) startBtn = btn;
  });

  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (isRunning) return;
      isRunning = true;
      startBtn.disabled = true;

      const stages = $$('.wf-stage-item');
      const galleryImgs = $$('.wf-gallery-img');
      const totalImages = galleryImgs.length || 8;
      let currentStage = 0;
      let completedImages = 0;

      const stageInterval = setInterval(() => {
        // 上一个阶段完成
        if (currentStage > 0 && stages[currentStage - 1]) {
          stages[currentStage - 1].classList.remove('active');
          stages[currentStage - 1].classList.add('completed');
          const timeEl = stages[currentStage - 1].querySelector('.wf-stage-time');
          if (timeEl) {
            timeEl.textContent = `${(Math.random() * 2 + 0.5).toFixed(1)}s`;
          }
        }

        // 当前阶段激活
        if (currentStage < stages.length) {
          stages[currentStage].classList.add('active');
          currentStage++;
        }

        // 逐步点亮图片
        if (completedImages < totalImages) {
          const imgsToLight = Math.min(2, totalImages - completedImages);
          for (let i = 0; i < imgsToLight; i++) {
            if (galleryImgs[completedImages + i]) {
              galleryImgs[completedImages + i].style.opacity = '1';
            }
          }
          completedImages += imgsToLight;
        }

        // 更新状态文本
        const statusTexts = $$('.wf-stats-row span:last-child');
        if (statusTexts.length > 0) {
          statusTexts[statusTexts.length - 1].textContent = `${completedImages}/${totalImages} 处理中`;
        }

        if (currentStage >= stages.length && completedImages >= totalImages) {
          clearInterval(stageInterval);
          startBtn.disabled = false;
          isRunning = false;
          showToast('批量处理完成！');

          // 最后一个阶段标记完成
          if (stages[stages.length - 1]) {
            stages[stages.length - 1].classList.remove('active');
            stages[stages.length - 1].classList.add('completed');
          }
        }
      }, 600);
    });
  }
}

// =====================
// Arena 增强功能
// =====================
function initArenaEnhancements() {
  const arenaLayout = document.querySelector('.arena-layout');
  if (!arenaLayout) return;

  // 初始化 ArenaManager（如果从选片页跳转过来）
  if (window.ArenaManager && !ArenaManager.getGroups().length) {
    const selectedImages = StateManager.getSelectedImages();
    if (selectedImages.length >= 2) {
      ArenaManager.createGroups(selectedImages, 4);
    }
  }

  // 添加 Undo/Redo 按钮状态更新
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  const undoBtn = document.querySelector('.arena-undo-btn');
  const redoBtn = document.querySelector('.arena-redo-btn');

  if (undoBtn) {
    undoBtn.disabled = !ArenaManager.canUndo();
    undoBtn.style.opacity = ArenaManager.canUndo() ? '1' : '0.5';
  }
  if (redoBtn) {
    redoBtn.disabled = !ArenaManager.canRedo();
    redoBtn.style.opacity = ArenaManager.canRedo() ? '1' : '0.5';
  }
}

// =====================
// 修图增强功能
// =====================
function initRetouchEnhancements() {
  const retouchingLayout = document.querySelector('.retouching-layout');
  if (!retouchingLayout) return;

  // 初始化 RetouchEngine
  if (window.RetouchEngine) {
    RetouchEngine.reset();
  }

  // 生成 11 步管线 UI
  generateRetouchPipelineUI();
}

function generateRetouchPipelineUI() {
  const pipelineContainer = document.querySelector('.retouch-pipeline');
  if (!pipelineContainer || !window.RetouchEngine) return;

  const steps = RetouchEngine.getSteps();
  const params = RetouchEngine.getParams();

  pipelineContainer.innerHTML = steps.map(step => `
    <div class="pipeline-step ${step.enabled ? 'enabled' : ''}" data-step="${step.id}">
      <div class="step-header">
        <span class="step-name">${step.name}</span>
        <label class="step-toggle">
          <input type="checkbox" ${step.enabled ? 'checked' : ''}
                 onchange="RetouchEngine.toggleStep('${step.id}', this.checked); updateRetouchUI();">
          <span class="toggle-slider"></span>
        </label>
      </div>
      ${step.paramKey ? `
        <div class="step-param">
          <input type="range" min="0" max="1" step="0.1"
                 value="${params[step.paramKey] || 0.5}"
                 oninput="RetouchEngine.setParams({ '${step.paramKey}': parseFloat(this.value) }); updateRetouchUI();">
          <span class="param-value">${(params[step.paramKey] || 0).toFixed(1)}</span>
        </div>
      ` : ''}
    </div>
  `).join('');
}

function updateRetouchUI() {
  const beforeImg = document.querySelector('.comparison-before img');
  const afterImg = document.querySelector('.comparison-after');

  if (beforeImg && afterImg && window.ImageProcessor) {
    ImageProcessor.loadImage(beforeImg.src).then(img => {
      if (window.RetouchEngine) {
        RetouchEngine.setImage(img);
        const result = RetouchEngine.processToDataURL();
        if (result) afterImg.src = result;
      }
    });
  }
}

// =====================
// 调色增强功能
// =====================
function initColorEnhancements() {
  const cgLayout = document.querySelector('.cg-layout');
  if (!cgLayout) return;

  // 初始化 ColorEngine
  if (window.ColorEngine) {
    ColorEngine.reset();
  }

  // 生成算法选择 UI
  generateAlgorithmUI();
  generateRoiToggle();
}

function generateAlgorithmUI() {
  const algoContainer = document.querySelector('.algorithm-options');
  if (!algoContainer || !window.ColorEngine) return;

  const algorithms = ColorEngine.getAlgorithms();
  const currentAlgo = ColorEngine.getAlgorithm();

  algoContainer.innerHTML = algorithms.map(algo => `
    <div class="algo-option ${algo.id === currentAlgo ? 'selected' : ''}"
         onclick="selectAlgorithm('${algo.id}')">
      <input type="radio" name="algorithm" value="${algo.id}"
             ${algo.id === currentAlgo ? 'checked' : ''}>
      <span>${algo.name}</span>
      <small>${algo.shortName}</small>
    </div>
  `).join('');
}

function selectAlgorithm(algoId) {
  if (window.ColorEngine) {
    ColorEngine.setAlgorithm(algoId);
    $$('.algo-option').forEach(opt => {
      opt.classList.toggle('selected', opt.querySelector(`[value="${algoId}"]`));
    });

    // 更新调色效果
    updateColorGradeUI();

    const algo = ColorEngine.getAlgorithms().find(a => a.id === algoId);
    if (window.UI) {
      UI.showToast(`已选择: ${algo?.name || algoId}`, 'info', 1500);
    }
  }
}

function updateColorGradeUI() {
  const beforeImg = document.querySelector('.comparison-before img');
  const afterImg = document.querySelector('.comparison-after');

  if (beforeImg && afterImg && window.ImageProcessor) {
    ImageProcessor.loadImage(beforeImg.src).then(img => {
      if (window.ColorEngine) {
        ColorEngine.setSourceImage(img);
        const result = ColorEngine.applyColorGrade(img);
        if (result) afterImg.src = result.toDataURL('image/jpeg', 0.9);
      }
    });
  }
}

function generateRoiToggle() {
  const roiContainer = document.querySelector('.roi-toggle-container');
  if (!roiContainer) return;

  roiContainer.innerHTML = `
    <button class="roi-toggle-btn" onclick="toggleRoiView()">
      <span class="roi-icon">👁</span>
      <span class="roi-label">显示 ROI 蒙版</span>
    </button>
  `;
}

function toggleRoiView() {
  if (window.ColorEngine) {
    const visible = ColorEngine.toggleRoi();
    const btn = document.querySelector('.roi-toggle-btn .roi-label');
    if (btn) {
      btn.textContent = visible ? '隐藏 ROI 蒙版' : '显示 ROI 蒙版';
    }
    updateColorGradeUI();
  }
}

// =====================
// 工作流增强功能
// =====================
function initWorkflowEnhancements() {
  const wfLayout = document.querySelector('.wf-layout');
  if (!wfLayout) return;

  // 初始化 WorkflowEngine
  if (window.WorkflowEngine) {
    WorkflowEngine.reset();
  }

  // 生成 P0-P7 管线 UI
  generateWorkflowPipelineUI();
  generateWorkflowConfig();
}

function generateWorkflowPipelineUI() {
  const pipelineContainer = document.querySelector('.wf-pipeline');
  if (!pipelineContainer || !window.WorkflowEngine) return;

  const stages = WorkflowEngine.STAGES;
  const config = WorkflowEngine.getConfig();

  pipelineContainer.innerHTML = stages.map(stage => `
    <div class="wf-stage-item" data-stage="${stage.id}">
      <div class="wf-stage-header">
        <span class="wf-stage-id">${stage.shortName}</span>
        <span class="wf-stage-name">${stage.name}</span>
        <span class="wf-stage-status">待处理</span>
      </div>
      <div class="wf-stage-progress" style="width: 0%"></div>
      <div class="wf-stage-time">--:--</div>
    </div>
  `).join('');
}

function generateWorkflowConfig() {
  const configContainer = document.querySelector('.wf-config-panel');
  if (!configContainer || !window.WorkflowEngine) return;

  const config = WorkflowEngine.getConfig();

  configContainer.innerHTML = `
    <div class="wf-toggle-item">
      <span class="wf-toggle-label">照片去重</span>
      <div class="wf-toggle-switch ${config.enableArena ? 'on' : ''}"
           onclick="toggleWorkflowConfig('enableArena', this)"></div>
    </div>
    <div class="wf-toggle-item">
      <span class="wf-toggle-label">照片精修</span>
      <div class="wf-toggle-switch ${config.enableRetouch ? 'on' : ''}"
           onclick="toggleWorkflowConfig('enableRetouch', this)"></div>
    </div>
    <div class="wf-toggle-item">
      <span class="wf-toggle-label">AI 调色</span>
      <div class="wf-toggle-switch ${config.enableColor ? 'on' : ''}"
           onclick="toggleWorkflowConfig('enableColor', this)"></div>
    </div>
    <div class="wf-toggle-item">
      <span class="wf-toggle-label">LUT 生成</span>
      <div class="wf-toggle-switch ${config.enableLut ? 'on' : ''}"
           onclick="toggleWorkflowConfig('enableLut', this)"></div>
    </div>
  `;
}

function toggleWorkflowConfig(key, element) {
  if (window.WorkflowEngine) {
    const current = WorkflowEngine.getConfig()[key];
    WorkflowEngine.setConfig({ [key]: !current });
    element.classList.toggle('on', !current);

    if (window.UI) {
      UI.showToast(`${key}: ${!current ? '开启' : '关闭'}`, 'info', 1000);
    }
  }
}

// =====================
// 原有初始化（保留向后兼容）
// =====================
// document.addEventListener('DOMContentLoaded', () => {
//   initCullingPage();
//   initArenaPage();
//   initRetouchingPage();
//   initColorGradingPage();
//   initWorkflowPage();
// });

// ===== Double-Click Zoom =====
document.addEventListener('dblclick', function(e) {
    const preview = e.target.closest('.preview-placeholder') || 
                    e.target.closest('.comparison-panel');
    if (!preview) return;
    
    // Check if already zoomed
    if (preview.classList.contains('zoomed-in')) {
        preview.classList.remove('zoomed-in');
        preview.style.cursor = 'zoom-in';
        return;
    }
    
    preview.classList.add('zoomed-in');
    preview.style.cursor = 'zoom-out';
    e.preventDefault();
});

// ===== Lightbox Component =====
const Lightbox = {
  images: [],
  currentIndex: 0,
  _previouslyFocused: null,

  open(images, index) {
    this.images = images || [];
    this.currentIndex = index || 0;
    this.render();

    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;

    // A11y: 保存当前焦点，关闭时归还
    this._previouslyFocused = document.activeElement;

    // A11y: 添加 ARIA 属性
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', '图片预览');

    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';

    // A11y: 焦点进入 close 按钮
    const closeBtn = lightbox.querySelector('.lightbox-close');
    if (closeBtn) setTimeout(() => closeBtn.focus(), 50);
  },

  close() {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    lightbox.classList.remove('active');
    document.body.style.overflow = '';

    // A11y: 焦点归还
    if (this._previouslyFocused && this._previouslyFocused.focus) {
      this._previouslyFocused.focus();
    }
    this._previouslyFocused = null;
  },

  navigate(direction) {
    if (!this.images.length) return;
    this.currentIndex = (this.currentIndex + direction + this.images.length) % this.images.length;
    this.render();
  },

  render() {
    const img = document.getElementById('lightboxImage');
    const filename = document.getElementById('lightboxFilename');
    const current = document.getElementById('lightboxCurrent');
    const total = document.getElementById('lightboxTotal');
    const item = this.images[this.currentIndex];
    if (item) {
      img.src = item.src || item;
      img.alt = item.name || '';
      filename.textContent = item.name || '';
      current.textContent = this.currentIndex + 1;
      total.textContent = this.images.length;
    }
  },

  init() {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;

    // Close button
    lightbox.querySelector('.lightbox-close').addEventListener('click', () => this.close());

    // Nav buttons
    lightbox.querySelector('.lightbox-nav.prev').addEventListener('click', () => this.navigate(-1));
    lightbox.querySelector('.lightbox-nav.next').addEventListener('click', () => this.navigate(1));

    // Click background to close
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.classList.contains('lightbox-image-container')) {
        this.close();
      }
    });

    // Keyboard navigation + Focus trap
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('active')) return;

      // Focus trap: Tab 键循环焦点
      if (e.key === 'Tab') {
        const focusable = lightbox.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      switch (e.key) {
        case 'Escape': this.close(); break;
        case 'ArrowLeft': this.navigate(-1); break;
        case 'ArrowRight': this.navigate(1); break;
      }
    });
  }
};

// Initialize lightbox on DOM ready
document.addEventListener('DOMContentLoaded', () => Lightbox.init());
window.Lightbox = Lightbox;

