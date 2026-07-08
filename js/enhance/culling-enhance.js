const CullingPageEnhance = (() => {
  let filterState = FilterSort.getDefaultFilter();
  let sortState = { key: 'score', ascending: false };
  let selectedPhotos = [];

  function init() {
    if (typeof FilterSort === 'undefined' || typeof ShortcutManager === 'undefined') {
      console.warn('CullingPageEnhance: 依赖模块未加载');
      return;
    }
    injectFilterPanel();
    injectExifPanel();
    injectCompareButton();
    initShortcuts();
  }

  function injectFilterPanel() {
    const leftCol = document.querySelector('.culling-left');
    if (!leftCol) return;

    const panel = document.createElement('div');
    panel.className = 'filter-panel-enhance';
    panel.innerHTML = `
      <div class="section-title" style="display: flex; justify-content: space-between; align-items: center; cursor: pointer;" id="filterToggle">
        <span>筛选与排序</span>
        <svg class="w-3.5 h-3.5 text-tertiary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="transition: transform 0.2s;" id="filterToggleIcon"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div id="filterContent" style="display: block;">
        <div style="margin-bottom: 12px;">
          <div class="text-xs text-tertiary mb-1.5" style="margin-bottom: 6px; margin-top: 8px;">评分范围</div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <input type="range" id="filterScoreMin" min="0" max="100" value="0" style="flex: 1; accent-color: var(--brand-accent);">
            <input type="range" id="filterScoreMax" min="0" max="100" value="100" style="flex: 1; accent-color: var(--brand-accent);">
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span class="text-xs" style="color: var(--text-tertiary); font-family: var(--font-mono);" id="scoreMinLabel">0</span>
            <span class="text-xs" style="color: var(--text-tertiary); font-family: var(--font-mono);" id="scoreMaxLabel">100</span>
          </div>
        </div>
        <div style="margin-bottom: 12px;">
          <div class="text-xs text-tertiary mb-1.5" style="margin-bottom: 6px;">星级</div>
          <div style="display: flex; gap: 4px;" id="starFilter">
            <button data-star="1" class="star-filter-btn" style="flex: 1; padding: 4px 0; border-radius: 4px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 12px;">1★</button>
            <button data-star="2" class="star-filter-btn" style="flex: 1; padding: 4px 0; border-radius: 4px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 12px;">2★</button>
            <button data-star="3" class="star-filter-btn" style="flex: 1; padding: 4px 0; border-radius: 4px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 12px;">3★</button>
            <button data-star="4" class="star-filter-btn" style="flex: 1; padding: 4px 0; border-radius: 4px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 12px;">4★</button>
            <button data-star="5" class="star-filter-btn" style="flex: 1; padding: 4px 0; border-radius: 4px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 12px;">5★</button>
          </div>
        </div>
        <div style="margin-bottom: 12px;">
          <div class="text-xs text-tertiary mb-1.5" style="margin-bottom: 6px;">格式</div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;" id="formatFilter">
            <label style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--text-secondary); cursor: pointer;">
              <input type="checkbox" value="RAW" checked style="accent-color: var(--brand-accent);"> RAW
            </label>
            <label style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--text-secondary); cursor: pointer;">
              <input type="checkbox" value="JPG" checked style="accent-color: var(--brand-accent);"> JPG
            </label>
            <label style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--text-secondary); cursor: pointer;">
              <input type="checkbox" value="PNG" checked style="accent-color: var(--brand-accent);"> PNG
            </label>
          </div>
        </div>
        <div style="margin-bottom: 12px;">
          <div class="text-xs text-tertiary mb-1.5" style="margin-bottom: 6px;">人脸</div>
          <select id="faceFilter" style="width: 100%; padding: 6px 8px; border-radius: 6px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px;">
            <option value="all">全部照片</option>
            <option value="yes">有人脸</option>
            <option value="no">无人脸</option>
          </select>
        </div>
        <div>
          <div class="text-xs text-tertiary mb-1.5" style="margin-bottom: 6px;">排序方式</div>
          <select id="sortSelect" style="width: 100%; padding: 6px 8px; border-radius: 6px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px;">
            <option value="score-desc">评分 (高→低)</option>
            <option value="score-asc">评分 (低→高)</option>
            <option value="filename-asc">文件名 (A→Z)</option>
            <option value="filename-desc">文件名 (Z→A)</option>
            <option value="captureTime-desc">拍摄时间 (新→旧)</option>
            <option value="captureTime-asc">拍摄时间 (旧→新)</option>
            <option value="random">随机排序</option>
          </select>
        </div>
        <div style="margin-top: 10px; display: flex; gap: 6px;">
          <button id="applyFilterBtn" style="flex: 1; padding: 6px 10px; border-radius: 6px; background: var(--brand-accent); color: var(--brand-dark); border: none; font-size: 12px; font-weight: 500; cursor: pointer;">应用筛选</button>
          <button id="resetFilterBtn" style="padding: 6px 10px; border-radius: 6px; background: var(--bg-tertiary); color: var(--text-secondary); border: 1px solid var(--border-subtle); font-size: 12px; cursor: pointer;">重置</button>
        </div>
      </div>
    `;

    const startBtn = leftCol.querySelector('.btn-culling-start');
    if (startBtn) {
      startBtn.parentNode.insertBefore(panel, startBtn);
    } else {
      leftCol.appendChild(panel);
    }

    const toggle = document.getElementById('filterToggle');
    const content = document.getElementById('filterContent');
    const icon = document.getElementById('filterToggleIcon');
    toggle.addEventListener('click', () => {
      const isHidden = content.style.display === 'none';
      content.style.display = isHidden ? 'block' : 'none';
      icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
    });

    const scoreMin = document.getElementById('filterScoreMin');
    const scoreMax = document.getElementById('filterScoreMax');
    const scoreMinLabel = document.getElementById('scoreMinLabel');
    const scoreMaxLabel = document.getElementById('scoreMaxLabel');
    scoreMin.addEventListener('input', () => {
      scoreMinLabel.textContent = scoreMin.value;
      if (parseInt(scoreMin.value) > parseInt(scoreMax.value)) {
        scoreMax.value = scoreMin.value;
        scoreMaxLabel.textContent = scoreMax.value;
      }
    });
    scoreMax.addEventListener('input', () => {
      scoreMaxLabel.textContent = scoreMax.value;
      if (parseInt(scoreMax.value) < parseInt(scoreMin.value)) {
        scoreMin.value = scoreMax.value;
        scoreMinLabel.textContent = scoreMin.value;
      }
    });

    document.querySelectorAll('.star-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        btn.style.background = btn.classList.contains('active') ? 'var(--brand-accent)' : 'transparent';
        btn.style.color = btn.classList.contains('active') ? 'var(--brand-dark)' : 'var(--text-tertiary)';
        btn.style.borderColor = btn.classList.contains('active') ? 'var(--brand-accent)' : 'var(--border-subtle)';
      });
    });

    document.getElementById('applyFilterBtn').addEventListener('click', applyFilter);
    document.getElementById('resetFilterBtn').addEventListener('click', resetFilter);
  }

  function injectExifPanel() {
    const rightCol = document.querySelector('.culling-right');
    if (!rightCol) return;

    const exifCard = document.createElement('div');
    exifCard.className = 'detail-card';
    exifCard.id = 'exifCard';
    exifCard.innerHTML = `
      <div class="section-title">拍摄参数</div>
      <div id="exifLoading" style="text-align: center; padding: 12px 0;">
        <div class="text-xs text-tertiary">加载中...</div>
      </div>
      <div id="exifContent" style="display: none;">
        <div class="detail-row">
          <span class="detail-label">相机</span>
          <span class="detail-value" id="exifCamera" style="font-size: 11px;">--</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">镜头</span>
          <span class="detail-value" id="exifLens" style="font-size: 11px;">--</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">光圈</span>
          <span class="detail-value" id="exifAperture" style="font-family: var(--font-mono); color: var(--brand-accent);">f/--</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">快门</span>
          <span class="detail-value" id="exifShutter" style="font-family: var(--font-mono);">--s</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">ISO</span>
          <span class="detail-value" id="exifIso" style="font-family: var(--font-mono);">--</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">焦距</span>
          <span class="detail-value" id="exifFocal" style="font-family: var(--font-mono);">--mm</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">拍摄时间</span>
          <span class="detail-value" id="exifDateTime" style="font-size: 10px;">--</span>
        </div>
      </div>
    `;

    const scoreCard = rightCol.querySelector('.detail-card:nth-child(2)');
    if (scoreCard) {
      scoreCard.parentNode.insertBefore(exifCard, scoreCard.nextSibling);
    } else {
      rightCol.appendChild(exifCard);
    }

    loadExifForCurrent();
  }

  function loadExifForCurrent() {
    if (typeof ExifReader === 'undefined') return;

    const mockExif = {
      make: 'Nikon',
      model: 'Z 7II',
      lensModel: 'NIKKOR Z 50mm f/1.8 S',
      fNumber: 1.8,
      exposureTime: '1/200',
      iso: 400,
      focalLength: 50,
      dateTimeOriginal: '2024-06-15 14:32:18'
    };

    const loading = document.getElementById('exifLoading');
    const content = document.getElementById('exifContent');
    if (loading) loading.style.display = 'none';
    if (content) content.style.display = 'block';

    if (document.getElementById('exifCamera')) {
      document.getElementById('exifCamera').textContent = (mockExif.make || '') + ' ' + (mockExif.model || '');
    }
    if (document.getElementById('exifLens')) {
      document.getElementById('exifLens').textContent = mockExif.lensModel || '--';
    }
    if (document.getElementById('exifAperture')) {
      document.getElementById('exifAperture').textContent = 'f/' + (mockExif.fNumber || '--');
    }
    if (document.getElementById('exifShutter')) {
      document.getElementById('exifShutter').textContent = (mockExif.exposureTime || '--') + 's';
    }
    if (document.getElementById('exifIso')) {
      document.getElementById('exifIso').textContent = 'ISO ' + (mockExif.iso || '--');
    }
    if (document.getElementById('exifFocal')) {
      document.getElementById('exifFocal').textContent = (mockExif.focalLength || '--') + 'mm';
    }
    if (document.getElementById('exifDateTime')) {
      document.getElementById('exifDateTime').textContent = mockExif.dateTimeOriginal || '--';
    }
  }

  function injectCompareButton() {
    const counterBar = document.querySelector('.culling-center .flex.items-center.justify-between');
    if (!counterBar) return;

    const btnGroup = counterBar.querySelector('.flex.items-center.gap-2');
    if (!btnGroup) return;

    const compareBtn = document.createElement('button');
    compareBtn.className = 'px-3 py-1 rounded text-xs font-medium btn-action-sm';
    compareBtn.id = 'compareBtn';
    compareBtn.style.display = 'none';
    compareBtn.innerHTML = `
      <span style="display: flex; align-items: center; gap: 4px;">
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
        对比 (<span id="compareCount">0</span>)
      </span>
    `;
    compareBtn.title = '选择2-4张照片后点击对比 (快捷键 C)';
    btnGroup.insertBefore(compareBtn, btnGroup.firstChild);

    compareBtn.addEventListener('click', openCompareView);
  }

  function applyFilter() {
    const scoreMin = parseInt(document.getElementById('filterScoreMin')?.value || 0);
    const scoreMax = parseInt(document.getElementById('filterScoreMax')?.value || 100);
    const sortVal = document.getElementById('sortSelect')?.value || 'score-desc';
    const [sortKey, sortDir] = sortVal.split('-');

    filterState = {
      ...FilterSort.getDefaultFilter(),
      scoreMin: scoreMin / 100,
      scoreMax: scoreMax / 100
    };
    sortState = { key: sortKey, ascending: sortDir === 'asc' };

    showToast(`已应用筛选 (评分 ${scoreMin}-${scoreMax})`);
  }

  function resetFilter() {
    document.getElementById('filterScoreMin').value = 0;
    document.getElementById('filterScoreMax').value = 100;
    document.getElementById('scoreMinLabel').textContent = '0';
    document.getElementById('scoreMaxLabel').textContent = '100';
    document.getElementById('sortSelect').value = 'score-desc';
    document.getElementById('faceFilter').value = 'all';
    document.querySelectorAll('.star-filter-btn').forEach(btn => {
      btn.classList.remove('active');
      btn.style.background = 'transparent';
      btn.style.color = 'var(--text-tertiary)';
      btn.style.borderColor = 'var(--border-subtle)';
    });
    filterState = FilterSort.getDefaultFilter();
    sortState = { key: 'score', ascending: false };
    showToast('已重置筛选');
  }

  function openCompareView() {
    if (typeof CompareView === 'undefined') {
      showToast('对比视图模块未加载');
      return;
    }

    const samplePhotos = [
      { src: '../assets/samples/photo-01.png', filename: 'DSC_4521.RAW', id: '1' },
      { src: '../assets/samples/photo-02.png', filename: 'DSC_4522.RAW', id: '2' }
    ];

    CompareView.open(samplePhotos, 'split_h');
  }

  function initShortcuts() {
    if (typeof ShortcutManager === 'undefined') return;

    ShortcutManager.setScope('culling');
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
    init,
    applyFilter,
    resetFilter,
    openCompareView
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  if (document.querySelector('.culling-layout')) {
    CullingPageEnhance.init();
  }
});
