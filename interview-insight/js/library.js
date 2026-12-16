/* ==========================================================================
   素材库：示例样片 / 本地上传 / 分析设置 / 最近分析
   上传视频在进入工作台前完成真实管线计算，结果写入 IndexedDB 后跳转。
   ========================================================================== */

import { CLIPS, formatTime } from './data.js';
import {
  mountChrome, icon, faceSceneSvg, escapeHtml, fmtDateTime,
  formatBytes, showToast,
} from './common.js';
import {
  listAnalyses, clearAnalyses, loadSettings, saveSettings, saveAnalysis, addCheckpoint,
} from './store.js';
import { analyzeVideoFile } from './pipeline/analyzer.js';
import { probeVideo } from './pipeline/frame-sampler.js';
import { LIMITS } from './pipeline/constants.js';

mountChrome('library');

const MAX_FILE_SIZE = LIMITS.hard.bytes;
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
const consentCheck = document.getElementById('consentCheck');
const consentRow = document.getElementById('consentRow');
const demoVideoBtn = document.getElementById('demoVideoBtn');

let settings = loadSettings();
let selectedFile = null;
let selectedProbe = null;
let running = false;
let abortController = null;

/* ===== Clip cards ===== */

function waveSvg() {
  return `<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 10h10l3-6 4 12 4-9 4 3 3-2h12l3-5 4 9 4-6h16l3-3 4 7 4-5h11l3 4 4-8 4 10 4-5 3 2h12l3-4 4 7 4-4h14l3-3 4 6 4-9 4 7 4-3h12l3 2 4-5 4 8 3-4h10"
      fill="none" stroke="rgba(250,250,250,0.55)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function clipCard(clip) {
  const eventCount = clip.faceMarks?.length || clip.events?.length || 0;
  const momentCount = clip.highlightPlan?.length || clip.highlights?.length || 0;
  return `
    <article class="clip-card">
      <div class="clip-thumb">
        <img src="${escapeHtml(clip.poster || '')}" alt="${escapeHtml(clip.title)}的合成访谈画面" loading="lazy">
        <div class="thumb-top">
          <span class="thumb-live">SYNTHETIC · 合成</span>
          <span class="thumb-time">${formatTime(clip.duration)}</span>
        </div>
        <span class="thumb-synthetic">AI 生成人物 · 合成音轨</span>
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
          <span class="tag tag-ghost">${eventCount} 个面部标记</span>
          <span class="tag tag-ghost">${momentCount} 个特写</span>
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
  goToAnalysis(startBtn.dataset.start, 'empty', { autostart: '1' });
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

function validateType(file) {
  if (!file) return '没有读取到文件，请重新选择。';
  const isVideo = file.type.startsWith('video/') || ALLOWED_EXT.test(file.name);
  if (!isVideo) return '仅支持视频文件（MP4 / WebM / MOV）。';
  if (file.size > MAX_FILE_SIZE) return '文件超过 1GB 硬上限，请先压缩或裁剪。';
  return '';
}

async function handleFile(file) {
  const typeError = validateType(file);
  if (typeError) {
    selectedFile = null;
    selectedProbe = null;
    fileChip.classList.remove('is-visible');
    showUploadError(typeError);
    showToast(typeError, 'error');
    return false;
  }
  let probe;
  try {
    probe = await probeVideo(file);
  } catch (error) {
    selectedFile = null;
    fileChip.classList.remove('is-visible');
    showUploadError(error.message || '无法读取视频，请确认文件未损坏。');
    showToast('无法读取视频元数据。', 'error');
    return false;
  }
  if (probe.duration > LIMITS.hard.durationSec) {
    selectedFile = null;
    fileChip.classList.remove('is-visible');
    const message = `视频时长 ${formatTime(probe.duration)} 超过 60 分钟硬上限，请先裁剪片段。`;
    showUploadError(message);
    showToast(message, 'error');
    return false;
  }
  selectedFile = file;
  selectedProbe = probe;
  resetUploadError();
  fileName.textContent = file.name;
  const suggested = probe.duration > LIMITS.suggested.durationSec || file.size > LIMITS.suggested.bytes;
  fileMeta.textContent = `${formatBytes(file.size)} · ${formatTime(probe.duration)} · ${probe.width}×${probe.height}${suggested ? ' · 超过建议上限，可能较慢' : ' · 本地计算'}`;
  fileChip.classList.add('is-visible');
  showToast(suggested ? '已载入素材；超过建议上限，分析可能较慢。' : '已载入本地素材，不会上传服务器。', suggested ? 'warning' : 'success');
  return true;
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

demoVideoBtn.addEventListener('click', async (e) => {
  e.stopPropagation();
  demoVideoBtn.disabled = true;
  try {
    const response = await fetch('assets/sample-studio-01.mp4');
    if (!response.ok) throw new Error('示例视频不可用');
    const blob = await response.blob();
    const file = new File([blob], 'synthetic-sample-01.mp4', { type: 'video/mp4' });
    await handleFile(file);
    showToast('已载入合成样例，可点击「开始分析」运行真实管线。', 'success');
  } catch (error) {
    showToast(`示例视频加载失败：${error.message}`, 'error');
  } finally {
    demoVideoBtn.disabled = false;
  }
});

/* ===== Pipeline progress modal ===== */

function setPipelineProgress({ percent, stage, stageIndex, detail }) {
  document.getElementById('pipelinePercent').textContent = `${percent}%`;
  document.getElementById('pipelineStage').textContent = stage;
  document.getElementById('pipelineDetail').textContent = detail || stage;
  const fill = document.getElementById('pipelineFill');
  fill.style.width = `${percent}%`;
  document.getElementById('pipelineProgress').setAttribute('aria-valuenow', String(percent));
  [...document.getElementById('pipelineSteps').children].forEach((li, i) => {
    li.classList.toggle('is-done', i < stageIndex);
    li.classList.toggle('is-active', i === stageIndex);
  });
}

function openPipelineModal() {
  const panel = document.getElementById('pipelinePanel');
  panel.hidden = false;
  setPipelineProgress({ percent: 0, stage: '读取媒体与音轨', stageIndex: 0, detail: '准备本地分析…' });
  panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closePipelineModal() {
  document.getElementById('pipelinePanel').hidden = true;
}

document.getElementById('cancelPipelineBtn').addEventListener('click', () => {
  abortController?.abort();
});

async function startUploadAnalysis() {
  if (!selectedFile) {
    showToast('请先选择一个本地视频。', 'warning');
    openFilePicker();
    return;
  }
  if (!ensureChannels()) return;
  if (!consentCheck.checked) {
    showToast('请先勾选「技术演示，不构成事实判断」确认项。', 'warning');
    consentRow.classList.add('is-error');
    consentCheck.focus();
    return;
  }
  consentRow.classList.remove('is-error');
  running = true;
  analyzeUploadBtn.disabled = true;
  abortController = new AbortController();
  openPipelineModal();
  const sessionId = `an-up-${Date.now().toString(36)}`;

  try {
    const { analysis, features } = await analyzeVideoFile(selectedFile, {
      settings,
      sessionId,
      signal: abortController.signal,
      onProgress: setPipelineProgress,
      onStatus: (detail) => {
        document.getElementById('pipelineDetail').textContent = detail;
      },
      onCheckpoint: (stage, payload) => addCheckpoint(sessionId, stage, payload),
    });
    setPipelineProgress({ percent: 100, stage: '完成', stageIndex: 4, detail: '正在保存特征与元数据…' });
    await saveAnalysis(analysis, features);
    running = false;
    closePipelineModal();
    const params = new URLSearchParams({ clip: 'upload', view: 'result', id: analysis.id });
    window.location.href = `analysis.html?${params.toString()}`;
  } catch (error) {
    running = false;
    abortController = null;
    analyzeUploadBtn.disabled = false;
    if (error?.name === 'AbortError') {
      closePipelineModal();
      showToast('已取消本次分析。', 'info');
      return;
    }
    setPipelineProgress({ percent: 0, stage: '分析中断', stageIndex: 0, detail: error.message || '分析失败' });
    showToast(error.message || '分析失败，请重试或更换素材。', 'error');
  }
}

analyzeUploadBtn.addEventListener('click', startUploadAnalysis);

/* ===== Recent analyses ===== */

function recentItemHtml(item) {
  const params = new URLSearchParams({ clip: item.clipId, view: 'result', id: item.id });
  return `
    <div class="recent-item">
      <div class="recent-score" aria-hidden="true">${item.overall}</div>
      <div class="recent-copy">
        <strong>${escapeHtml(item.clipTitle)}</strong>
        <span>${escapeHtml(item.bandLabel)} · ${item.eventCount} 个标记 · ${item.realCompute ? '真实计算' : '合成样片'} · ${fmtDateTime(item.createdAt)}</span>
      </div>
      <button class="recent-open" type="button" data-open-recent="${item.id}"
        aria-label="打开 ${escapeHtml(item.clipTitle)} 的分析结果">
        ${icon('arrow-right')}
      </button>
    </div>`;
}

function renderRecent() {
  const list = listAnalyses();
  recentCount.textContent = `${list.length} 条`;
  clearRecentBtn.disabled = list.length === 0;
  if (!list.length) {
    recentBody.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon('activity')}</div>
        <h3>还没有分析记录</h3>
        <p>运行一个示例样片或上传本地视频，结果会自动保存在浏览器本地，方便再次打开。</p>
        <a class="btn btn-soft btn-sm" href="analysis.html?clip=sample-studio-01&view=result">${icon('play')}查看示例结果</a>
      </div>`;
    return;
  }
  recentBody.innerHTML = `<div class="recent-list">${list.map(recentItemHtml).join('')}</div>`;
}

recentBody.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open-recent]');
  if (!btn) return;
  const item = listAnalyses().find((entry) => entry.id === btn.dataset.openRecent);
  if (!item) return;
  const params = new URLSearchParams({ clip: item.clipId, view: 'result', id: item.id });
  window.location.href = `analysis.html?${params.toString()}`;
});

clearRecentBtn.addEventListener('click', async () => {
  if (listAnalyses().length === 0) return;
  if (!window.confirm('清空本地保存的分析记录与特征数据？示例样片本身不会受影响。')) return;
  await clearAnalyses();
  renderRecent();
  showToast('已清空本地分析记录。', 'info');
});

renderRecent();

window.addEventListener('beforeunload', () => {
  if (running) abortController?.abort();
});
