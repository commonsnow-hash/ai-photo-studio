/**
 * AI Photo Studio - Batch Panel Component
 * 批量处理面板组件：标题 + 进度条 + 缩略图网格 + 操作按钮
 */

class BatchPanel {
  constructor(options = {}) {
    this.container = typeof options.container === 'string'
      ? document.querySelector(options.container)
      : options.container;

    if (!this.container) {
      console.error('BatchPanel: container not found');
      return;
    }

    this.title = options.title || '批量处理';
    this.images = options.images || [];
    this.actionLabel = options.actionLabel || '开始批量处理';
    this.nextLabel = options.nextLabel || '下一步';
    this.selectedIndex = 0;
    this.status = 'idle'; // idle, processing, done, error

    this.onStart = options.onStart || (() => {});
    this.onProgress = options.onProgress || (() => {});
    this.onComplete = options.onComplete || (() => {});
    this.onImageClick = options.onImageClick || (() => {});
    this.onNext = options.onNext || null;

    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = '';
    this.container.className = 'batch-panel';
    this.container.style.cssText = `
      display: flex;
      flex-direction: column;
      background: var(--bg-elevated);
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      padding: 16px;
      gap: 12px;
    `;

    // ARIA Live Region for progress updates
    const liveRegion = document.createElement('div');
    liveRegion.id = 'batch-live-region';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    liveRegion.style.cssText = `
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    `;
    this.container.appendChild(liveRegion);

    const header = document.createElement('div');
    header.className = 'batch-panel-header';
    header.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
    `;

    const titleEl = document.createElement('h3');
    titleEl.className = 'batch-panel-title';
    titleEl.style.cssText = `
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
      margin: 0;
    `;
    titleEl.textContent = this.title;

    const countEl = document.createElement('span');
    countEl.className = 'batch-panel-count';
    countEl.style.cssText = `
      font-size: var(--text-xs);
      color: var(--text-tertiary);
      font-family: var(--font-mono);
    `;
    countEl.textContent = `(${this.images.length} 张)`;

    header.appendChild(titleEl);
    header.appendChild(countEl);
    this.container.appendChild(header);

    const progressSection = document.createElement('div');
    progressSection.className = 'batch-panel-progress-section';
    progressSection.style.cssText = `
      display: none;
      flex-direction: column;
      gap: 6px;
    `;

    const progressBarBg = document.createElement('div');
    progressBarBg.className = 'batch-progress-bar';
    progressBarBg.setAttribute('role', 'progressbar');
    progressBarBg.setAttribute('aria-valuemin', '0');
    progressBarBg.setAttribute('aria-valuemax', '100');
    progressBarBg.setAttribute('aria-valuenow', '0');
    progressBarBg.setAttribute('aria-label', '批量处理进度');
    progressBarBg.style.cssText = `
      width: 100%;
      height: 6px;
      background: var(--bg-hover);
      border-radius: 3px;
      overflow: hidden;
    `;

    const progressBarFill = document.createElement('div');
    progressBarFill.className = 'batch-progress-fill';
    progressBarFill.style.cssText = `
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, var(--brand-accent), var(--brand-secondary));
      border-radius: 3px;
      transition: width 0.3s ease;
    `;

    progressBarBg.appendChild(progressBarFill);

    const progressInfo = document.createElement('div');
    progressInfo.className = 'batch-progress-info';
    progressInfo.style.cssText = `
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--text-tertiary);
    `;

    const currentFileEl = document.createElement('span');
    currentFileEl.className = 'batch-progress-file';
    currentFileEl.textContent = '';

    const percentEl = document.createElement('span');
    percentEl.className = 'batch-progress-percent';
    percentEl.textContent = '0%';

    progressInfo.appendChild(currentFileEl);
    progressInfo.appendChild(percentEl);

    progressSection.appendChild(progressBarBg);
    progressSection.appendChild(progressInfo);
    this.container.appendChild(progressSection);

    const thumbGrid = document.createElement('div');
    thumbGrid.className = 'batch-thumb-grid';
    thumbGrid.setAttribute('role', 'list');
    thumbGrid.setAttribute('aria-label', `已选择 ${this.images.length} 张图片`);
    thumbGrid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      max-height: 200px;
      overflow-y: auto;
    `;

    this.images.forEach((img, i) => {
      const thumb = this._createThumb(img, i);
      thumbGrid.appendChild(thumb);
    });

    this.container.appendChild(thumbGrid);

    const actionBtn = document.createElement('button');
    actionBtn.className = 'batch-action-btn btn-primary-accent';
    actionBtn.style.cssText = `
      width: 100%;
      padding: 10px 16px;
      border: none;
      border-radius: var(--radius-md);
      font-size: var(--text-sm);
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      background: var(--brand-accent);
      color: #fff;
    `;
    actionBtn.textContent = this.actionLabel;

    this.container.appendChild(actionBtn);

    this.elements = {
      countEl,
      progressSection,
      progressBarFill,
      currentFileEl,
      percentEl,
      thumbGrid,
      actionBtn
    };
  }

  _createThumb(img, index) {
    const thumb = document.createElement('div');
    thumb.className = 'batch-thumb-item';
    thumb.dataset.index = index;
    thumb.setAttribute('role', 'listitem');
    thumb.setAttribute('tabindex', '0');
    thumb.setAttribute('aria-label', `${img.filename}，评分 ${img.score || 0}，状态 ${img.status || 'pending'}`);
    thumb.style.cssText = `
      position: relative;
      aspect-ratio: 1;
      border-radius: var(--radius-sm);
      overflow: hidden;
      cursor: pointer;
      border: 2px solid ${index === this.selectedIndex ? 'var(--brand-accent)' : 'transparent'};
      transition: border-color 0.2s ease;
    `;

    const imgEl = document.createElement('img');
    imgEl.src = img.previewUrl || img.src || '';
    imgEl.alt = img.filename;
    imgEl.style.cssText = `
      width: 100%;
      height: 100%;
      object-fit: cover;
    `;
    imgEl.onerror = () => {
      imgEl.style.display = 'none';
      thumb.style.background = 'var(--bg-hover)';
    };

    const statusIcon = document.createElement('div');
    statusIcon.className = 'batch-thumb-status';
    statusIcon.style.cssText = `
      position: absolute;
      top: 3px;
      right: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: bold;
      background: ${this._getStatusColor(img.status)};
      color: #fff;
    `;

    if (img.status === 'done') {
      statusIcon.textContent = '✓';
    } else if (img.status === 'processing') {
      statusIcon.textContent = '';
      statusIcon.style.animation = 'pulse 1s ease-in-out infinite';
    } else if (img.status === 'error') {
      statusIcon.textContent = '!';
      statusIcon.style.background = 'var(--brand-red, #e74c3c)';
    } else {
      statusIcon.style.display = 'none';
    }

    thumb.appendChild(imgEl);
    thumb.appendChild(statusIcon);

    // Click handler
    thumb.addEventListener('click', () => {
      this.setSelectedIndex(index);
      this.onImageClick(index, this.images[index]);
    });

    // Keyboard handler for accessibility
    thumb.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.setSelectedIndex(index);
        this.onImageClick(index, this.images[index]);
      }
    });

    return thumb;
  }

  _getStatusColor(status) {
    const colors = {
      pending: 'var(--bg-hover)',
      processing: 'var(--brand-accent)',
      done: 'var(--brand-green, #27ae60)',
      error: 'var(--brand-red, #e74c3c)'
    };
    return colors[status] || colors.pending;
  }

  _bindEvents() {
    const actionBtn = this.elements.actionBtn;
    if (actionBtn) {
      actionBtn.addEventListener('click', () => {
        if (this.status === 'idle' && this.images.length > 0) {
          this.start();
        } else if (this.status === 'done' && this.onNext) {
          this.onNext(this.images);
        }
      });
    }
  }

  setImages(images) {
    this.images = images;
    this.selectedIndex = 0;
    this.status = 'idle';

    if (this.elements) {
      if (this.elements.countEl) {
        this.elements.countEl.textContent = `(${images.length} 张)`;
      }
      if (this.elements.thumbGrid) {
        this.elements.thumbGrid.innerHTML = '';
        images.forEach((img, i) => {
          const thumb = this._createThumb(img, i);
          this.elements.thumbGrid.appendChild(thumb);
        });
      }
      if (this.elements.actionBtn) {
        this.elements.actionBtn.textContent = this.actionLabel;
        this.elements.actionBtn.style.background = 'var(--brand-accent)';
        this.elements.actionBtn.disabled = false;
      }
      if (this.elements.progressSection) {
        this.elements.progressSection.style.display = 'none';
      }
    }
  }

  start() {
    if (this.status !== 'idle' || this.images.length === 0) return;

    this.status = 'processing';

    this.images.forEach(img => {
      img.status = 'pending';
    });

    if (this.elements.progressSection) {
      this.elements.progressSection.style.display = 'flex';
    }
    if (this.elements.actionBtn) {
      this.elements.actionBtn.disabled = true;
      this.elements.actionBtn.setAttribute('aria-disabled', 'true');
      this.elements.actionBtn.style.opacity = '0.7';
      this.elements.actionBtn.textContent = '处理中...';
    }

    this._updateThumbs();
    this.onStart(this.images);
  }

  updateProgress(index, status, data = {}) {
    if (index < 0 || index >= this.images.length) return;

    const img = this.images[index];
    img.status = status;
    if (data.errorMessage) {
      img.errorMessage = data.errorMessage;
    }

    const processedCount = this.images.filter(i =>
      i.status === 'done' || i.status === 'error'
    ).length;
    const total = this.images.length;
    const percent = Math.round((processedCount / total) * 100);

    if (this.elements.progressBarFill) {
      this.elements.progressBarFill.style.width = percent + '%';
    }
    if (this.elements.progressBarBg) {
      this.elements.progressBarBg.setAttribute('aria-valuenow', percent);
    }
    if (this.elements.percentEl) {
      this.elements.percentEl.textContent = percent + '%';
    }
    if (this.elements.currentFileEl && status === 'processing') {
      this.elements.currentFileEl.textContent = `处理中：${img.filename}`;
    }

    // Update Live Region for screen readers
    const liveRegion = this.container.querySelector('#batch-live-region');
    if (liveRegion) {
      liveRegion.textContent = `处理进度：${percent}%，正在处理 ${img.filename}`;
    }

    this._updateThumb(index);
    this.onProgress(index, img);

    if (processedCount >= total) {
      this._complete();
    }
  }

  _complete() {
    this.status = 'done';

    if (this.elements.currentFileEl) {
      this.elements.currentFileEl.textContent = '全部完成';
    }
    if (this.elements.actionBtn) {
      this.elements.actionBtn.disabled = false;
      this.elements.actionBtn.style.opacity = '1';
      if (this.onNext) {
        this.elements.actionBtn.textContent = this.nextLabel;
      } else {
        this.elements.actionBtn.textContent = '处理完成';
      }
    }

    this.onComplete(this.images);
  }

  setSelectedIndex(index) {
    if (index < 0 || index >= this.images.length) return;
    this.selectedIndex = index;
    this._updateThumbs();
  }

  _updateThumbs() {
    if (!this.elements.thumbGrid) return;
    const thumbs = this.elements.thumbGrid.querySelectorAll('.batch-thumb-item');
    thumbs.forEach((thumb, i) => {
      thumb.style.borderColor = i === this.selectedIndex ? 'var(--brand-accent)' : 'transparent';
    });
  }

  _updateThumb(index) {
    if (!this.elements.thumbGrid) return;
    const img = this.images[index];
    const thumb = this.elements.thumbGrid.querySelector(`[data-index="${index}"]`);
    if (!thumb) return;

    const statusIcon = thumb.querySelector('.batch-thumb-status');
    if (statusIcon) {
      statusIcon.style.background = this._getStatusColor(img.status);
      statusIcon.style.display = img.status === 'pending' ? 'none' : 'flex';

      if (img.status === 'done') {
        statusIcon.textContent = '✓';
        statusIcon.style.animation = '';
      } else if (img.status === 'processing') {
        statusIcon.textContent = '';
        statusIcon.style.animation = 'pulse 1s ease-in-out infinite';
      } else if (img.status === 'error') {
        statusIcon.textContent = '!';
        statusIcon.style.animation = '';
      }
    }
  }

  showNextButton(label, onClick) {
    this.nextLabel = label;
    this.onNext = onClick;
    if (this.status === 'done' && this.elements.actionBtn) {
      this.elements.actionBtn.textContent = label;
    }
  }

  setTitle(title) {
    this.title = title;
    const titleEl = this.container.querySelector('.batch-panel-title');
    if (titleEl) titleEl.textContent = title;
  }

  destroy() {
    if (this.container) {
      this.container.innerHTML = '';
    }
    this.images = [];
    this.elements = {};
  }
}

if (typeof window !== 'undefined') {
  window.BatchPanel = BatchPanel;
}
