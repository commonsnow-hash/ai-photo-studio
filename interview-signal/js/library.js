/* ==========================================================================
   表达信号台 · 素材库
   ========================================================================== */

import { CLIPS, formatTime } from './data.js';
import {
  mountChrome, icon, faceSceneSvg, escapeHtml, fmtDateTime,
  formatBytes, showToast,
} from './common.js';
import {
  loadAnalyses, clearAnalyses, loadSettings, saveSettings,
} from './store.js';

mountChrome('library');

const MAX_FILE_SIZE = 500 * 1024 * 1024;
const ALLOWED_EXT = /\.(mp4|webm|mov|m4v|ogv)$/i;

const clipGrid = document.getElementById('clipGrid');
const recentBody = document.getElementById('recentBody');
const recentCount = document.getElementById('recentCount');
const clearRecentBtn = document.getElementById('clearRecentBtn');
const uploadPanel = document.getElementById('uploadPanel');
const fileInput = document.getElementById('fileInput');
const fileChip = document.getElementById('fileChip');
const fileName = document.getElementById('fileName');
const fileMeta = document.getElementById('fileMeta');
const analyzeUploadBtn = document.getElementById('analyzeUploadBtn');
const uploadError = document.getElementById('uploadError');
const faceToggle = document.getElementById('faceToggle');
const voiceToggle = document.getElementById('voiceToggle');
const granularity = document.getElementById('granularity');
const settingsError = document.getElementById('settingsError');

let settings = loadSettings();
let selectedFile = null;

/* ===== Clip cards ===== */

function waveSvg() {
  return `<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 10h10l3-6 4 12 4-9 4 3 3-2h12l3-5 4 9 4-6h16l3-3 4 7 4-5h11l3 4 4-8 4 10 4-5 3 2h12l3-4 4 7 4-4h14l3-3 4 6 4-9 4 7 4-3h12l3 2 4-5 4 8 3-4h10"
      fill="none" stroke="rgba(250,250,250,0.55)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function clipCard(clip) {
  return `
    <article class="clip-card">
      <div class="clip-thumb">
        ${faceSceneSvg('face-abstract', clip.id)}
        <div class="thumb-scan" aria-hidden="true"></div>
        <div class="thumb-top">
          <span class="thumb-live">DEMO</span>
          <span class="thumb-time">${formatTime(clip.duration)}</span>
        </div>
        <div class="thumb-wave" aria-hidden="true">${waveSvg()}</div>
      </div>
      <div class="clip-body">
        <span class="clip-eyebrow">${escapeHtml(clip.eyebrow)}</span>
        <h3 class="clip-title">${escapeHtml(clip.title)}</h3>
        <div class="clip-meta">
          <span>${icon('clock')}${formatTime(clip.duration)}</span>
          <span>${icon('video')}${escapeHtml(clip.topic)}</span>
        </div>
        <div class="clip-tags">
          <span class="tag">${escapeHtml(clip.guest)}</span>
          <span class="tag tag-ghost">${clip.events.length} 个面部标记</span>
          <span class="tag tag-ghost">${clip.highlights.length} 个关键片段</span>
        </div>
      </div>
      <div class="clip-actions">
        <button class="btn btn-accent btn-sm" type="button" data-start="${clip.id}">
          ${icon('activity')}开始分析
        </button>
        <a class="btn btn-ghost btn-sm" href="analysis.html?clip=${clip.id}&view=result">
          ${icon('external')}示例结果
        </a>
      </div>
    </article>`;
}

clipGrid.innerHTML = CLIPS.map(clipCard).join('');

clipGrid.addEventListener('click', (e) => {
  const startBtn = e.target.closest('[data-start]');
  if (!startBtn) return;
  if (!ensureChannels()) return;
  goToAnalysis(startBtn.dataset.start, 'empty');
});

/* ===== Settings ===== */

function syncSettingsUi() {
  faceToggle.checked = settings.face;
  voiceToggle.checked = settings.voice;
  [...granularity.querySelectorAll('button')].forEach((btn) => {
    const active = btn.dataset.value === settings.granularity;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  settingsError.hidden = settings.face || settings.voice;
}

function persistSettings() {
  settings = {
    face: faceToggle.checked,
    voice: voiceToggle.checked,
    granularity: settings.granularity,
  };
  saveSettings(settings);
  syncSettingsUi();
}

function ensureChannels() {
  if (settings.face || settings.voice) return true;
  settingsError.hidden = false;
  showToast('请至少开启一个分析通道，再开始分析。', 'warning');
  document.querySelector('.settings-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => faceToggle.focus(), 300);
  return false;
}

faceToggle.addEventListener('change', persistSettings);
voiceToggle.addEventListener('change', persistSettings);

granularity.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-value]');
  if (!btn) return;
  settings.granularity = btn.dataset.value;
  saveSettings(settings);
  syncSettingsUi();
});

syncSettingsUi();

/* ===== Navigation ===== */

function goToAnalysis(clipId, view, extra = {}) {
  saveSettings(settings);
  const params = new URLSearchParams({ clip: clipId, view });
  Object.entries(extra).forEach(([k, v]) => params.set(k, v));
  window.location.href = `analysis.html?${params.toString()}`;
}

/* ===== Upload ===== */

function showUploadError(message) {
  uploadError.innerHTML = `${icon('alert')}<span>${escapeHtml(message)}</span>`;
  uploadError.hidden = false;
}

function resetUploadError() {
  uploadError.hidden = true;
  uploadError.innerHTML = '';
}

function validateFile(file) {
  if (!file) return '没有读取到文件，请重新选择。';
  const isVideo = file.type.startsWith('video/') || ALLOWED_EXT.test(file.name);
  if (!isVideo) return '仅支持视频文件（MP4 / WebM / MOV）。';
  if (file.size > MAX_FILE_SIZE) return '文件超过 500MB，请选择更短的访谈片段。';
  return '';
}

function handleFile(file) {
  const error = validateFile(file);
  if (error) {
    selectedFile = null;
    fileChip.classList.remove('is-visible');
    showUploadError(error);
    showToast(error, 'error');
    return;
  }
  selectedFile = file;
  resetUploadError();
  fileName.textContent = file.name;
  fileMeta.textContent = `${formatBytes(file.size)} · 本地预览 · 分析结果为模拟数据`;
  fileChip.classList.add('is-visible');
  showToast('已载入本地素材，不会上传服务器。', 'success');
}

function openFilePicker() {
  fileInput.value = '';
  fileInput.click();
}

uploadPanel.addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  openFilePicker();
});

document.getElementById('chooseFileBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  openFilePicker();
});

document.getElementById('replaceFileBtn').addEventListener('click', openFilePicker);

fileInput.addEventListener('change', () => {
  handleFile(fileInput.files?.[0]);
});

['dragenter', 'dragover'].forEach((type) => {
  uploadPanel.addEventListener(type, (e) => {
    e.preventDefault();
    uploadPanel.classList.add('is-dragover');
  });
});
['dragleave', 'drop'].forEach((type) => {
  uploadPanel.addEventListener(type, (e) => {
    e.preventDefault();
    uploadPanel.classList.remove('is-dragover');
  });
});
uploadPanel.addEventListener('drop', (e) => {
  handleFile(e.dataTransfer?.files?.[0]);
});

analyzeUploadBtn.addEventListener('click', () => {
  if (!selectedFile) {
    showToast('请先选择一个本地视频。', 'warning');
    openFilePicker();
    return;
  }
  if (!ensureChannels()) return;
  goToAnalysis('upload', 'empty', { name: selectedFile.name });
});

/* ===== Recent analyses ===== */

function recentItemHtml(analysis) {
  const params = new URLSearchParams({ clip: analysis.clipId, view: 'result', id: analysis.id });
  if (analysis.clipId === 'upload') params.set('name', analysis.clipTitle);
  return `
    <div class="recent-item">
      <div class="recent-score" aria-hidden="true">${analysis.overall}</div>
      <div class="recent-copy">
        <strong>${escapeHtml(analysis.clipTitle)}</strong>
        <span>${escapeHtml(analysis.band.label)} · ${analysis.events.length} 个标记 · ${fmtDateTime(analysis.createdAt)}</span>
      </div>
      <button class="recent-open" type="button" data-open-recent="${analysis.id}"
        aria-label="打开 ${escapeHtml(analysis.clipTitle)} 的分析结果">
        ${icon('arrow-right')}
      </button>
    </div>`;
}

function renderRecent() {
  const list = loadAnalyses();
  recentCount.textContent = `${list.length} 条`;
  clearRecentBtn.disabled = list.length === 0;
  if (!list.length) {
    recentBody.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon('activity')}</div>
        <h3>还没有分析记录</h3>
        <p>运行一个示例样片，结果会自动保存在本地浏览器，方便再次打开。</p>
        <a class="btn btn-soft btn-sm" href="analysis.html?clip=sample-founder&view=result">${icon('play')}查看示例结果</a>
      </div>`;
    return;
  }
  recentBody.innerHTML = `<div class="recent-list">${list.map(recentItemHtml).join('')}</div>`;
}

recentBody.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open-recent]');
  if (!btn) return;
  const analysis = loadAnalyses().find((item) => item.id === btn.dataset.openRecent);
  if (!analysis) return;
  const params = new URLSearchParams({ clip: analysis.clipId, view: 'result', id: analysis.id });
  if (analysis.clipId === 'upload') params.set('name', analysis.clipTitle);
  window.location.href = `analysis.html?${params.toString()}`;
});

clearRecentBtn.addEventListener('click', () => {
  if (loadAnalyses().length === 0) return;
  if (!window.confirm('清空本地保存的分析记录？示例样片本身不会受影响。')) return;
  clearAnalyses();
  renderRecent();
  showToast('已清空本地分析记录。', 'info');
});

renderRecent();
