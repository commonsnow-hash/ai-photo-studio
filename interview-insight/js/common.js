/* ==========================================================================
   表达信号台 · 公共 UI 层
   页头 / 导航 / 图标 / 弹窗 / Toast / 下载工具
   ========================================================================== */

import { DEMO_DISCLAIMER } from './data.js';

const ICONS = {
  wave: '<path d="M2 12h2.2l1.8-6.5 3 13 2.6-9.5 2 6.5 1.7-3.5H22"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 9 5-5 5 5"/><path d="M12 4v12"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  play: '<path d="m7 4 13 8-13 8V4z"/>',
  pause: '<path d="M8 5v14"/><path d="M16 5v14"/>',
  'skip-back': '<path d="M11 19 3 12l8-7v14z"/><path d="M21 19l-8-7 8-7v14z"/>',
  'skip-forward': '<path d="m13 5 8 7-8 7V5z"/><path d="M3 5l8 7-8 7V5z"/>',
  'zoom-in': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
  'zoom-out': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/><path d="M9.5 14a3.5 3.5 0 0 0 5 0"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  printer: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.3"/><path d="M21 3v6h-6"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  activity: '<path d="M3 12h4l2-7 4 14 2-7h6"/>',
  'eye-off': '<path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c7 0 10 8 10 8a17.8 17.8 0 0 1-2.1 3.1"/><path d="M6.6 6.6A17.7 17.7 0 0 0 2 12s3 8 10 8a10.9 10.9 0 0 0 5.4-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m2 2 20 20"/>',
  'trend-up': '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>',
  'minus-circle': '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>',
  gauge: '<path d="M12 14 16 9"/><path d="M4.5 19a9 9 0 1 1 15 0"/><circle cx="12" cy="14" r="1"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  sparkles: '<path d="M12 3l1.7 5.2L19 10l-5.3 1.8L12 17l-1.7-5.2L5 10l5.3-1.8L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
  shield: '<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  user: '<path d="M20 21c0-4-3.6-6-8-6s-8 2-8 6"/><circle cx="12" cy="7" r="4"/>',
  csv: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4"/><path d="M15 2v4"/><path d="M9 18v4"/><path d="M15 18v4"/><path d="M2 9h4"/><path d="M2 15h4"/><path d="M18 9h4"/><path d="M18 15h4"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
};

export function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}

export function faceSceneSvg(className = 'face-abstract', idSuffix = 'a') {
  const glowId = `faceGlow-${idSuffix}`;
  return `
    <svg class="${className}" viewBox="0 0 200 140" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="${glowId}" cx="50%" cy="42%" r="52%">
          <stop offset="0%" stop-color="rgba(255,255,255,0.14)"/>
          <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="60" r="58" fill="url(#${glowId})"/>
      <circle cx="100" cy="60" r="50" stroke="rgba(255,255,255,0.09)" stroke-dasharray="2 6"/>
      <ellipse cx="100" cy="54" rx="24" ry="30" fill="rgba(255,255,255,0.085)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/>
      <path d="M63 140c2-24 17-39 37-39s35 15 37 39" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.17)" stroke-width="1"/>
      <path d="M78 45c4-8 12-12 22-12s18 4 22 12" stroke="rgba(255,255,255,0.32)" stroke-width="1" stroke-linecap="round"/>
      <circle cx="91" cy="53" r="1.3" fill="rgba(255,255,255,0.7)"/>
      <circle cx="109" cy="53" r="1.3" fill="rgba(255,255,255,0.7)"/>
      <circle cx="100" cy="64" r="1.1" fill="rgba(255,255,255,0.5)"/>
      <path d="M93 74h14" stroke="rgba(255,255,255,0.38)" stroke-width="1" stroke-linecap="round"/>
      <path d="M8 127h12l4-9 5 18 5-13 4 6 4-3h14l4-5 4 10 5-7h12l3-4 4 8 5-5h13l4 5 4-9 5 11 4-6h12l4 3h24" stroke="rgba(255,255,255,0.16)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="100" cy="54" r="30" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
    </svg>`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtDateTime(iso) {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

const NAV_ITEMS = [
  { key: 'library', label: '素材库', href: 'index.html', icon: 'folder' },
  { key: 'workspace', label: '分析工作台', href: 'analysis.html', icon: 'activity' },
  { key: 'report', label: '分析报告', href: 'report.html', icon: 'file-text' },
  { key: 'lie', label: '测谎模拟', href: 'interrogation.html', icon: 'scan' },
];

export function mountChrome(active = 'library') {
  const host = document.getElementById('appHeader');
  if (!host) return;
  host.innerHTML = `
    <header class="app-header">
      <div class="app-header-inner">
        <a class="brand" href="index.html" aria-label="访谈表达节奏观察首页">
          <span class="brand-mark">${icon('wave')}</span>
          <span class="brand-text">
            <strong>访谈表达节奏观察</strong>
            <span>Interview Rhythm Insight</span>
          </span>
        </a>
        <nav class="app-nav" aria-label="主导航">
          ${NAV_ITEMS.map((item) => `
            <a href="${item.href}" class="app-nav-link${item.key === active ? ' is-active' : ''}"
              aria-label="${item.label}" ${item.key === active ? 'aria-current="page"' : ''}>
              ${icon(item.icon)}<span>${item.label}</span>
            </a>`).join('')}
        </nav>
        <div class="app-header-actions">
          <span class="demo-badge"><span class="demo-dot"></span>技术演示 · 不构成事实判断</span>
          <button class="btn btn-outline btn-sm" type="button" data-open-boundary aria-label="边界说明">
            ${icon('shield')}<span>边界说明</span>
          </button>
        </div>
      </div>
    </header>
    <div class="toast-stack" id="toastStack" role="region" aria-label="通知" aria-live="polite"></div>
    <button class="judgment-pill" type="button" data-open-boundary
      aria-label="本片段不作出判断，打开边界说明">
      <span class="judgment-dot" aria-hidden="true"></span>
      <span class="judgment-text">本片段不作出判断</span>
      <span class="judgment-sub" aria-hidden="true">DESCRIPTIVE</span>
    </button>
  `;

  document.body.insertAdjacentHTML('beforeend', boundaryModalHtml());
  document.querySelectorAll('[data-open-boundary]').forEach((btn) => {
    btn.addEventListener('click', () => openModal('boundaryModal'));
  });
  bindModalDismiss();
}

function boundaryModalHtml() {
  return `
  <div class="modal boundary-modal" id="boundaryModal" role="dialog" aria-modal="true" aria-labelledby="boundaryTitle">
    <div class="modal-backdrop" data-close-modal></div>
    <div class="modal-content modal-wide">
      <div class="modal-header">
        <div class="modal-heading">
          <span class="modal-kicker">${icon('shield')} BOUNDARY</span>
          <h3 id="boundaryTitle">分析边界与使用限制</h3>
        </div>
        <button class="modal-close" type="button" data-close-modal aria-label="关闭边界说明">${icon('x')}</button>
      </div>
      <div class="modal-body boundary-body">
        <p class="boundary-lead">${DEMO_DISCLAIMER}</p>
        <div class="boundary-grid">
          <div class="boundary-item">
            <h4>${icon('check')} 会输出</h4>
            <ul>
              <li>语音活动段与时间码（不做说话人身份识别）</li>
              <li>面部动作的出现时刻、持续时间与强度</li>
              <li>音高、近似语速、能量、停顿的描述性曲线</li>
              <li>按时间聚合的「表达波动」指数（0–100）</li>
            </ul>
          </div>
          <div class="boundary-item">
            <h4>${icon('x')} 不会输出</h4>
            <ul>
              <li>真伪、动机、人格或心理诊断</li>
              <li>任何结论性判断或对真实人物的评价</li>
            </ul>
          </div>
        </div>
        <div class="boundary-note">
          <strong>为什么不能据此判断真伪？</strong>
          <p>面部动作与语音特征会受到镜头、光线、遮挡、剪辑、语言、文化、个体习惯与当下语境影响。单一或组合信号都不足以证明内心状态，更不足以判断表述是否真实。</p>
        </div>
        <div class="boundary-note">
          <strong>当前数据的来源</strong>
          <p>上传视频的画面与音轨只在浏览器内计算：抽帧、MediaPipe 面部关键点、Web Audio 声学特征都在本地完成，原始音视频不会上传。解读文本来自本地 Mock provider，只接收 10 秒窗口聚合特征（≤200KB），不调用真实模型，也不保存任何截图。</p>
        </div>
        <p class="boundary-usage">${icon('alert')} 不得用于审讯、招聘、保险、司法、内容审核等会对个人产生实质影响的决策。</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-accent" type="button" data-close-modal>我已了解</button>
      </div>
    </div>
  </div>`;
}

let lastFocused = null;

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocused = document.activeElement;
  modal.classList.add('is-open');
  document.body.classList.add('modal-open');
  const focusable = modal.querySelector('.modal-close, .btn-accent, .btn, [href], input, select, textarea');
  window.setTimeout(() => focusable?.focus(), 40);
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove('is-open');
  if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
  lastFocused?.focus?.();
}

function bindModalDismiss() {
  document.addEventListener('click', (e) => {
    const closer = e.target.closest('[data-close-modal]');
    if (closer) {
      const modal = closer.closest('.modal');
      if (modal) closeModal(modal.id);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = [...document.querySelectorAll('.modal.is-open')].pop();
    if (open) closeModal(open.id);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const open = [...document.querySelectorAll('.modal.is-open')].pop();
    if (!open) return;
    const nodes = [...open.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((node) => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden');
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

export function showToast(message, type = 'info', duration = 3600) {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const toast = document.createElement('div');
  const iconName = { success: 'check', error: 'alert', warning: 'alert', info: 'info' }[type] || 'info';
  toast.className = `toast-notification toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `
    ${icon(iconName, 'toast-icon')}
    <span class="toast-message">${escapeHtml(message)}</span>
    <button class="toast-close" type="button" aria-label="关闭通知">${icon('x')}</button>`;
  stack.appendChild(toast);
  const remove = () => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 220);
  };
  toast.querySelector('.toast-close').addEventListener('click', remove);
  window.setTimeout(remove, duration);
}

export function downloadFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
