/* ==========================================================================
   分析工作台
   状态机 / 合成样片视频舞台 / 本地真实管线 / 证据卡 / 时间轴 / 导出
   ========================================================================== */

import {
  CLIPS, EVENT_TYPES, METRICS, getClip, buildSampleAnalysis, formatTime, formatTimeCs,
} from './data.js';
import {
  mountChrome, icon, faceSceneSvg, escapeHtml, showToast, openModal, closeModal,
} from './common.js';
import {
  getAnalysis, saveAnalysis, loadSettings, saveReport, addCheckpoint,
} from './store.js';
import { analyzeVideoFile } from './pipeline/analyzer.js';
import { probeVideo } from './pipeline/frame-sampler.js';
import { LIMITS, FACE_SOURCE_LABELS } from './pipeline/constants.js';
import { buildNarration, narrationAt, narrationTokens } from './export/narration.js';

mountChrome('workspace');

const params = new URLSearchParams(window.location.search);
const clipId = params.get('clip') || 'sample-studio-01';
const requestedView = params.get('view') || 'empty';
const requestedId = params.get('id');
const settings = loadSettings();
const isUpload = clipId === 'upload';

const $ = (id) => document.getElementById(id);

let clip = isUpload
  ? { id: 'upload', mode: 'upload', title: params.get('name') || '本地访谈素材', guest: '上传素材', host: '未识别', duration: 0, topic: '本地视频 · 真实计算' }
  : getClip(clipId);

let analysis = null;
let currentView = 'loading';
let currentTime = 0;
let playing = false;
let rafId = null;
let lastFrame = 0;
let analysisTimer = null;
let zoom = 1;
let scrubbing = false;
let selected = { type: null, id: null };
let markerEls = [];
let closeupEls = [];
let scrubbingStage = false;
let currentFile = null;
let videoUrl = null;
let sampleObjectUrl = null;
let abortController = null;
let analyzing = false;
let lastError = null;
let overlayEnabled = true;
let narrationOn = true;
let narration = null;
let soundOn = false;
let videoBound = false;
let lastSliceAt = -1;

const PLAY_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m7 4 13 8-13 8V4z"/></svg>';
const PAUSE_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 5v14"/><path d="M16 5v14"/></svg>';
const MUTED_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m17 9 4 6"/><path d="m21 9-4 6"/></svg>';
const SOUND_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></svg>';

const STEPS = [
  '读取媒体与音轨',
  '计算语音特征',
  '抽帧与面部特征',
  '对齐 100ms 网格',
  '聚合窗口与 Mock 解读',
];

const TRACK_CONFIG = {
  face: { button: 'toggleFace', lanes: ['face'] },
  voice: { button: 'toggleVoice', lanes: ['pitch', 'speed', 'energy', 'pause'] },
  tension: { button: 'toggleTension', lanes: ['tension'] },
};

const ARC_LENGTH = Math.PI * 78;

/* ==========================================================================
   Boot
   ========================================================================== */

$('emptyScene').innerHTML = faceSceneSvg('stage-person', 'empty');
$('stageScene').innerHTML = faceSceneSvg('stage-person', 'stage');

initMeter();
renderClipHeader();
setView('loading');
bindStaticEvents();

if (!isUpload) attachSampleVideo(clip);

window.setTimeout(bootstrap, 320);

async function bootstrap() {
  if (isUpload && requestedView === 'result' && requestedId) {
    const cached = await getAnalysis(requestedId);
    if (cached) {
      analysis = cached;
      clip = {
        ...clip,
        title: cached.clipTitle,
        duration: cached.duration,
        topic: cached.topic,
      };
      renderClipHeader();
      setView('result');
      renderResult();
      replaceUrl('result', analysis.id);
      return;
    }
    showToast('未找到该分析结果，可能已被清空。', 'warning');
  }

  if (isUpload) {
    $('emptyScene').hidden = false;
    $('emptyVideo').hidden = true;
    setView('empty');
    return;
  }

  if (requestedView === 'result') {
    analysis = await buildSampleAnalysis(clip, { granularity: settings.granularity });
    await saveAnalysis(analysis);
    setView('result');
    renderResult();
    replaceUrl('result', analysis.id);
  } else {
    setView('empty');
    if (params.get('autostart') === '1') startSampleAnalysis();
  }
}

/* ==========================================================================
   Header & view state
   ========================================================================== */

function renderClipHeader() {
  $('clipTitle').textContent = clip.title;
  const duration = clip.duration ? formatTime(clip.duration) : '--:--';
  const tag = isUpload ? '本地上传 · 真实计算' : '合成样片 · 虚构人物';
  $('clipSub').innerHTML = [
    `<span>${icon('user')}${escapeHtml(clip.guest || '上传素材')}</span>`,
    `<span>${icon('mic')}${escapeHtml(clip.host || '未识别')}</span>`,
    `<span>${icon('clock')}${duration}</span>`,
    `<span>${icon('video')}${escapeHtml(clip.topic || '本地视频')}</span>`,
    `<span class="tag">${tag}</span>`,
  ].join('');
  $('emptyTitle').textContent = clip.title || '本地访谈素材';
  $('emptyDesc').textContent = isUpload
    ? '选择本地视频后，抽帧、面部关键点与声学特征将在本机浏览器计算；解读文本由 Mock provider 生成。'
    : '这是 AI 合成的虚构访谈样片：画面、语音与字幕均为合成内容，可直接查看叠加层、证据卡与时间轴。';
  $('emptyDuration').textContent = duration;
  $('totalTime').textContent = duration;
  $('stageTimecode').textContent = `00:00.00 / ${formatTimeCs(clip.duration || 0)}`;
  $('startAnalysisBtn').lastChild.textContent = isUpload ? '选择视频并分析' : '开始分析';
  $('emptyTimelineNote').textContent = isUpload
    ? '尚未载入视频 · 点击「选择视频并分析」运行本地管线'
    : '尚未开始分析 · 点击上方「开始分析」生成时间轴';
  $('scopeHint').textContent = isUpload ? '5 个阶段 · 本地真实计算' : '5 个阶段 · 合成样片';
  document.title = `${clip.title} · 分析工作台`;
}

function setView(view) {
  currentView = view;
  $('loadingState').hidden = view !== 'loading';
  $('emptyState').hidden = view !== 'empty';
  $('analyzingState').hidden = view !== 'analyzing';
  $('errorState').hidden = view !== 'error';
  $('resultState').hidden = view !== 'result';

  const chip = $('statusChip');
  const label = $('statusText');
  chip.className = 'status-chip';
  if (view === 'loading') label.textContent = '载入中';
  if (view === 'empty') label.textContent = '待分析';
  if (view === 'analyzing') {
    chip.classList.add('is-running');
    label.textContent = '分析中';
  }
  if (view === 'result') {
    chip.classList.add('is-done');
    label.textContent = '分析完成';
  }
  if (view === 'error') {
    chip.classList.add('is-error');
    label.textContent = '分析异常';
  }

  $('reanalyzeBtn').disabled = !['empty', 'result', 'error'].includes(view) || analyzing;
  $('exportBtn').disabled = view !== 'result' || analyzing;
  $('filmBtn').disabled = view !== 'result' || analyzing || isUpload;
  $('reanalyzeLabel').textContent = view === 'result' ? '重新分析' : '开始分析';

  if (view !== 'result' && playing) pause();
  if (view !== 'analyzing') $('stagePanel').classList.remove('is-scanning');
  const boundary = document.querySelector('.boundary-strip');
  if (boundary) boundary.hidden = view === 'result';
}

function replaceUrl(view, id) {
  const next = new URLSearchParams({ clip: clipId, view });
  if (id) next.set('id', id);
  window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
}

/* ==========================================================================
   合成样片视频
   ========================================================================== */

function attachSampleVideo(sample) {
  if (!sample?.video) return;
  const video = $('stageVideo');
  const empty = $('emptyVideo');
  const useUrl = (url) => {
    video.src = url;
    video.muted = !soundOn;
    video.hidden = false;
    video.load();
    if (empty) {
      empty.src = url;
      empty.hidden = false;
      empty.load();
    }
  };
  video.poster = sample.poster || '';
  if (empty) empty.poster = sample.poster || '';
  useUrl(sample.video);
  bindVideoEvents(video);

  // 本地静态服务（python -m http.server）不支持 Range，直接以 URL 播放无法 seek；
  // 因此把样片取成 Blob URL，保证时间轴定位与编号导航可用。
  fetch(sample.video)
    .then((response) => (response.ok ? response.blob() : null))
    .then((blob) => {
      if (!blob) return;
      if (sampleObjectUrl) URL.revokeObjectURL(sampleObjectUrl);
      sampleObjectUrl = URL.createObjectURL(blob);
      const resumeAt = currentTime;
      useUrl(sampleObjectUrl);
      const applyTime = () => {
        try { video.currentTime = resumeAt; } catch { /* ignore */ }
      };
      video.addEventListener('loadedmetadata', applyTime, { once: true });
      drawStageOverlay();
    })
    .catch(() => { /* 保留直链播放 */ });

  $('emptyScene').hidden = true;
  $('stageScene').hidden = true;
  video.addEventListener('loadeddata', () => {
    drawStageOverlay();
    drawSlices();
  }, { once: true });
}

function bindVideoEvents(video) {
  if (videoBound) return;
  videoBound = true;
  video.addEventListener('loadedmetadata', () => {
    drawStageOverlay();
    drawSlices();
  });
  video.addEventListener('timeupdate', () => {
    if (!analysis) return;
    if (playing) {
      currentTime = video.currentTime;
      updatePlayhead(true);
    }
  });
  video.addEventListener('seeked', () => {
    if (!analysis) return;
    if (!playing) {
      currentTime = video.currentTime;
      updatePlayhead();
    }
  });
  video.addEventListener('ended', () => {
    currentTime = clip.duration;
    updatePlayhead();
    pause();
  });
  video.addEventListener('play', () => {
    if (!playing) {
      playing = true;
      lastFrame = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  });
  video.addEventListener('pause', () => {
    if (playing && !video.ended) {
      /* 保持时钟与视频一致 */
      lastFrame = performance.now();
    }
  });
}

/* ==========================================================================
   Sample analysis（合成样片 · 真实推理）
   ========================================================================== */

function startSampleAnalysis() {
  clearInterval(analysisTimer);
  pause();
  currentTime = 0;
  selected = { type: null, id: null };
  $('stagePanel').classList.add('is-scanning');
  setView('analyzing');
  updateProgress(0, 0, '合成样片 · 读取离线特征');

  const steps = [...$('analyzingSteps').children];
  steps.forEach((li, i) => { li.className = `analyzing-step${i === 0 ? ' is-active' : ''}`; });

  const startedAt = performance.now();
  const durationMs = 2200;
  analysisTimer = window.setInterval(() => {
    const pct = Math.min(100, Math.round(((performance.now() - startedAt) / durationMs) * 100));
    const stepIndex = Math.min(4, Math.floor(pct / 20));
    updateProgress(pct, stepIndex, '合成样片 · MediaPipe 真实面部推理 + 真实音轨');
    if (pct >= 100) {
      clearInterval(analysisTimer);
      analysisTimer = null;
      finishSampleAnalysis();
    }
  }, 80);
}

async function finishSampleAnalysis() {
  $('stagePanel').classList.remove('is-scanning');
  analysis = await buildSampleAnalysis(clip, { granularity: settings.granularity });
  await saveAnalysis(analysis);
  setView('result');
  renderResult();
  replaceUrl('result', analysis.id);
  showToast('合成样片分析完成 · 音频特征来自真实音轨', 'success');
}

function updateProgress(pct, stepIndex, detail) {
  $('progressFill').style.width = `${pct}%`;
  $('analyzingPercent').textContent = `${pct}%`;
  $('analyzingProgress').setAttribute('aria-valuenow', String(pct));
  $('analyzingStage').textContent = STEPS[stepIndex] || STEPS[4];
  if (detail) $('analyzingSub').textContent = detail;
  [...$('analyzingSteps').children].forEach((li, i) => {
    li.classList.toggle('is-done', i < stepIndex);
    li.classList.toggle('is-active', i === stepIndex);
  });
}

function cancelAnalysis() {
  if (analyzing) {
    abortController?.abort();
    return;
  }
  clearInterval(analysisTimer);
  analysisTimer = null;
  $('stagePanel').classList.remove('is-scanning');
  setView('empty');
  showToast('已取消本次分析。', 'info');
}

/* ==========================================================================
   Upload analysis（真实管线）
   ========================================================================== */

function openFilePicker() {
  const input = $('workspaceFileInput');
  input.value = '';
  input.click();
}

$('workspaceFileInput').addEventListener('change', async () => {
  const file = $('workspaceFileInput').files?.[0];
  if (file) await acceptFile(file);
});

async function acceptFile(file) {
  if (!(file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name))) {
    showToast('仅支持视频文件（MP4 / WebM / MOV）。', 'error');
    return;
  }
  if (file.size > LIMITS.hard.bytes) {
    showToast('文件超过 1GB 硬上限，请先压缩或裁剪。', 'error');
    return;
  }
  let probe;
  try {
    probe = await probeVideo(file);
  } catch (error) {
    showToast(error.message || '无法读取视频，请确认文件未损坏。', 'error');
    return;
  }
  if (probe.duration > LIMITS.hard.durationSec) {
    showToast(`视频时长 ${formatTime(probe.duration)} 超过 60 分钟硬上限。`, 'error');
    return;
  }
  if (!window.confirm('技术演示，不构成事实判断。分析只描述面部动作与语音节奏，不用于判断真伪、动机或人格。是否继续？')) {
    return;
  }
  currentFile = file;
  attachVideo(file);
  clip = {
    ...clip,
    id: 'upload',
    mode: 'upload',
    title: file.name.replace(/[<>]/g, ''),
    guest: '上传素材',
    host: '未识别',
    duration: probe.duration,
    topic: '本地视频 · 真实计算 + Mock 解读',
  };
  renderClipHeader();
  await startUploadAnalysis();
}

function attachVideo(file) {
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(file);
  const video = $('stageVideo');
  video.src = videoUrl;
  video.poster = '';
  video.muted = !soundOn;
  video.hidden = false;
  video.load();
  bindVideoEvents(video);
  video.addEventListener('loadeddata', () => {
    drawStageOverlay();
    drawSlices();
  }, { once: true });
  $('stageScene').hidden = true;
}

async function startUploadAnalysis() {
  if (!currentFile) {
    openFilePicker();
    return;
  }
  clearInterval(analysisTimer);
  pause();
  currentTime = 0;
  selected = { type: null, id: null };
  analyzing = true;
  abortController = new AbortController();
  lastError = null;
  $('stagePanel').classList.add('is-scanning');
  setView('analyzing');
  updateProgress(0, 0, '本地真实管线 · 不上传音视频');
  [...$('analyzingSteps').children].forEach((li, i) => {
    li.className = `analyzing-step${i === 0 ? ' is-active' : ''}`;
  });

  try {
    const runId = `an-up-${Date.now().toString(36)}-${Math.floor(Math.random() * 4096).toString(36)}`;
    const { analysis: result, features } = await analyzeVideoFile(currentFile, {
      settings,
      sessionId: runId,
      signal: abortController.signal,
      onProgress: ({ percent, stageIndex, detail, stage }) => updateProgress(percent, stageIndex, detail || stage),
      onStatus: (detail) => { $('analyzingSub').textContent = detail; },
      onCheckpoint: (stage, payload) => addCheckpoint(runId, stage, payload),
    });
    analysis = result;
    await saveAnalysis(analysis, features);
    $('stagePanel').classList.remove('is-scanning');
    analyzing = false;
    abortController = null;
    setView('result');
    renderResult();
    replaceUrl('result', analysis.id);
    const mockFace = analysis.compute.face === 'mock';
    showToast(
      mockFace
        ? '分析完成 · 面部通道为模拟数据，已在页面明确标注'
        : '分析完成 · 浏览器本地计算',
      mockFace ? 'warning' : 'success',
    );
  } catch (error) {
    analyzing = false;
    abortController = null;
    $('stagePanel').classList.remove('is-scanning');
    if (error?.name === 'AbortError') {
      setView('empty');
      showToast('已取消本次分析。', 'info');
      return;
    }
    lastError = error;
    $('errorDesc').textContent = error.message || '分析未能完成，请检查文件后重试。';
    $('errorCode').textContent = `${error.code || 'ANALYSIS_FAILED'} · 本地管线`;
    setView('error');
    showToast('分析中断，可重试或更换素材。', 'error');
  }
}

/* ==========================================================================
   Result rendering
   ========================================================================== */

function renderResult() {
  const a = analysis;
  if (!a) return;
  clip.duration = a.duration;

  const circumference = 2 * Math.PI * 56;
  $('scoreRing').dataset.band = a.band.key;
  $('scoreValue').textContent = String(a.overall);
  $('secondaryScore').textContent = `${a.overall} · ${a.band.label}`;
  $('scoreBand').textContent = a.band.label;
  $('scoreBandNote').textContent = a.band.note;
  $('statMean').textContent = String(a.stats.mean);
  $('statPeak').textContent = `${a.stats.peak} @ ${formatTime(a.stats.peakAt)}`;
  $('statHigh').textContent = `${formatTime(a.stats.highDuration)} · ${a.stats.highRatio}%`;

  const fill = $('scoreRingFill');
  fill.setAttribute('stroke-dasharray', String(circumference));
  fill.setAttribute('stroke-dashoffset', String(circumference));
  window.requestAnimationFrame(() => {
    fill.style.strokeDashoffset = String(circumference * (1 - a.overall / 100));
  });

  $('dimFaceValue').textContent = String(a.dimensions.face.value);
  $('dimVoiceValue').textContent = String(a.dimensions.voice.value);
  $('dimRhythmValue').textContent = String(a.dimensions.rhythm.value);
  window.requestAnimationFrame(() => {
    $('dimFace').style.width = `${a.dimensions.face.value}%`;
    $('dimVoice').style.width = `${a.dimensions.voice.value}%`;
    $('dimRhythm').style.width = `${a.dimensions.rhythm.value}%`;
  });
  $('integrity').textContent = `${a.signalIntegrity}%`;

  $('readingSummary').textContent = a.summary;
  loadNarration(a);
  $('observationList').innerHTML = (a.observations || []).slice(0, 4).map((item) => `
    <div class="observation">
      <time>${formatTimeCs(item.t)}</time>
      <span>${escapeHtml(item.text)}</span>
    </div>`).join('');

  $('stageSource').textContent = a.synthetic
    ? '合成样片 · 真实视频 + MediaPipe 真实推理'
    : (a.compute?.face === 'mock' ? '本地音频 · 面部模拟' : '本地真实计算');
  renderProvenance(a);
  renderFaceAlert(a);
  renderMoments();
  renderTimeline();

  const channelsAvailable = settings.face || settings.voice;
  setTrackVisibility('face', channelsAvailable ? settings.face : true, { silent: true });
  setTrackVisibility('voice', channelsAvailable ? settings.voice : true, { silent: true });
  setTrackVisibility('tension', true, { silent: true });

  const hiddenChannels = [];
  if (!settings.face) hiddenChannels.push('面部动作');
  if (!settings.voice) hiddenChannels.push('语音特征');
  $('landmarkToggle').setAttribute('aria-pressed', String(overlayEnabled));
  $('channelHint').hidden = hiddenChannels.length === 0;
  $('channelHint').textContent = hiddenChannels.length
    ? `已隐藏${hiddenChannels.join('与')}轨道；对应数值为缺失（null），报告会保留该限制说明。`
    : '';

  applyZoom();
  $('tlScroll').scrollLeft = 0;
  currentTime = 0;
  pause();
  updatePlayhead();
  updateEvidence();
  drawStageOverlay();
  drawSlices();
  if (a.highlights?.length) selectHighlight(a.highlights[0], { seek: false });
}

function renderProvenance(a) {
  const compute = a.compute || {};
  const items = [];
  if (a.synthetic) {
    items.push(['video', '合成素材 · AI 生成人物 + 合成音轨']);
    items.push(['wave', '音频 · 离线 YIN / RMS 预计算']);
    items.push(['scan', `面部 · MediaPipe 本地推理（${a.faceStats?.landmarkCount || 0} 点 / ${a.faceStats?.blendshapeCount || 0} blendshape）`]);
    items.push(['sparkles', '解读 · 本地规则生成']);
    items.push(['gauge', `${compute.gridStep ? `${Math.round(compute.gridStep * 1000)}ms` : '100ms'} 网格 · ${a.events.length} 个事件`]);
  } else {
    const audioLabel = compute.audio === 'web-audio-yin' ? '音频 · Web Audio + YIN（真实）' : '音频 · 不可用';
    items.push(['mic', audioLabel]);
    const faceLabel = FACE_SOURCE_LABELS[compute.face] || compute.face || '未知';
    const faceDetail = compute.landmarkCount ? ` · ${compute.landmarkCount}/${compute.blendshapeCount}` : '';
    items.push(['scan', `面部 · ${faceLabel}${faceDetail}`]);
    items.push(['sparkles', '解读 · Mock provider（本地）']);
    items.push(['database', `${compute.gridStep ? `${Math.round(compute.gridStep * 1000)}ms` : '100ms'} 网格 · ${compute.fps || 0} fps · ${compute.frameCount || 0} 帧`]);
    items.push(['shield', `10s 窗口 × ${compute.usedWindows || 0} · ${((compute.payloadBytes || 0) / 1024).toFixed(1)} KB`]);
  }
  $('provenance').innerHTML = items.map(([name, text]) => `
    <span class="prov-chip">${icon(name)}${escapeHtml(text)}</span>`).join('');
}

function renderFaceAlert(a) {
  const box = $('faceAlert');
  const text = $('faceAlertText');
  const compute = a.compute || {};
  const messages = [];
  if (a.synthetic) {
    messages.push(`这是一个<strong>合成样片</strong>：人物、语音为合成内容，原话来自<strong>合成脚本</strong>；音频特征取自真实音轨，面部特征由 MediaPipe 在本地真实推理（${a.faceStats?.samples || 0} 帧 / 检出率 ${Math.round((a.faceStats?.detectionRate || 0) * 100)}%）。`);
  }
  if (compute.face === 'mock') {
    messages.push(`面部通道当前为<strong>模拟数据</strong>${compute.faceMockReason ? `（${escapeHtml(compute.faceMockReason)}）` : ''}。面部曲线与标记并不来自真实画面，仅用于验证界面与数据链路。`);
  }
  if (compute.face === 'disabled') {
    messages.push('面部通道未启用，本次仅展示语音特征与节奏。');
  }
  if ((a.warnings || []).some((w) => w.includes('音轨不可用'))) {
    messages.push('音轨不可用，本次分析已降级为仅面部通道。');
  }
  if (!messages.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  text.innerHTML = messages.join(' ');
}

function renderMoments() {
  const a = analysis;
  $('momentCount').textContent = `${a.highlights.length} 个`;
  if (!a.highlights.length) {
    $('momentList').innerHTML = `
      <div class="detail-empty"><p>本次未定位到明显的波动片段，可拖动时间轴逐段回看。</p></div>`;
    return;
  }
  $('momentList').innerHTML = a.highlights.map((h, i) => `
    <button class="moment-item" type="button" data-highlight="${h.id}">
      <span class="moment-index">${String(i + 1).padStart(2, '0')}</span>
      <span class="moment-copy">
        <strong>${escapeHtml(h.title)}</strong>
        <span class="moment-tags">${h.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</span>
      </span>
      <span class="moment-time">${formatTimeCs(h.start)}–${formatTimeCs(h.end)}<b>局部 ${h.localTension}</b></span>
      <span class="moment-meter" aria-hidden="true"><i style="width:${h.localTension}%"></i></span>
    </button>`).join('');
}

/* ==========================================================================
   Timeline
   ========================================================================== */

const pct = (t) => `${(t / clip.duration) * 100}%`;

function renderTimeline() {
  const a = analysis;

  $('laneSpeech').innerHTML = a.segments.map((seg) => {
    const width = ((seg.end - seg.start) / clip.duration) * 100;
    const label = width > 12 ? `<span class="seg-label">${escapeHtml(seg.label)}</span>` : '';
    return `<div class="tl-seg ${seg.role}" style="left:${pct(seg.start)};width:${width}%"
      title="${escapeHtml(seg.speaker)} · ${formatTimeCs(seg.start)}–${formatTimeCs(seg.end)}">
      <span class="seg-name">${escapeHtml(seg.speaker)}</span>${label}
    </div>`;
  }).join('');

  const sortedEvents = [...a.events].sort((x, y) => x.t - y.t);
  $('laneFace').innerHTML = sortedEvents.map((ev, i) => `
    <button class="ev-marker" type="button" data-event="${ev.id}"
      data-intensity="${ev.intensity >= 0.65 ? 'high' : 'normal'}"
      data-type="${ev.type}"
      style="left:${pct(ev.t)};top:${i % 2 === 0 ? 5 : 43}px"
      aria-label="${escapeHtml(ev.label)} · ${formatTimeCs(ev.t)}"
      title="${escapeHtml(ev.label)} · ${formatTimeCs(ev.t)}">
      <span class="ev-icon">${icon(EVENT_TYPES[ev.type]?.icon || 'activity')}</span>
      <span class="ev-label">${escapeHtml(ev.label)}</span>
    </button>`).join('');
  if (!sortedEvents.length) {
    $('laneFace').innerHTML = '<span class="lane-empty">本次未检测到面部动作标记（面部通道不可用或画面无稳定面部）</span>';
  }
  $('faceCount').textContent = a.compute?.face === 'disabled' ? '未启用' : `${a.events.length}`;

  renderTensionLane();
  renderVoiceLane('pitch', METRICS.pitch.color, false);
  renderVoiceLane('speed', METRICS.speed.color, false);
  renderVoiceLane('energy', METRICS.energy.color, true);
  renderPauseLane();
  renderRuler();
  renderCloseups();
  renderSilences();

  markerEls = [...document.querySelectorAll('.ev-marker')];
  closeupEls = [...document.querySelectorAll('.tl-closeup')];
  const gridMs = Math.round((a.compute?.gridStep || 0.1) * 1000);
  $('tlFootNote').textContent = `${gridMs}ms 网格 · 显示步长 ${a.voice.step}s · ${a.events.length} 个事件 · ${a.highlights.length} 个特写${a.synthetic ? ' · 合成样片' : ''}`;
  window.requestAnimationFrame(drawWaveform);
}

function renderRuler() {
  const interval = clip.duration <= 20 || zoom >= 4 ? 2 : zoom >= 2 ? 5 : clip.duration <= 90 ? 10 : 30;
  const ticks = [];
  for (let t = 0; t <= clip.duration; t += interval) {
    ticks.push(`<span class="tl-tick" style="left:${pct(t)}">${formatTime(t)}</span>`);
  }
  $('tlRuler').innerHTML = ticks.join('');
}

function renderCloseups() {
  const list = analysis?.highlights || [];
  $('tlCloseups').innerHTML = list.map((h, i) => `
    <button class="tl-closeup" type="button" data-closeup="${h.id}"
      style="left:${pct(h.center)}"
      title="特写 ${String(i + 1).padStart(2, '0')} · ${escapeHtml(h.title)} · ${formatTimeCs(h.center)}"
      aria-label="特写 ${String(i + 1).padStart(2, '0')}：${escapeHtml(h.title)}">
      ${String(i + 1).padStart(2, '0')}
    </button>`).join('');
}

function renderSilences() {
  const list = analysis?.silences || [];
  $('tlSilences').innerHTML = list.map((item) => {
    const width = Math.max(((item.end - item.start) / clip.duration) * 100, 0.35);
    return `<span class="tl-silence" style="left:${pct(item.start)};width:${width}%"
      title="静音段 ${formatTimeCs(item.start)}–${formatTimeCs(item.end)}"></span>`;
  }).join('');
}

function renderTensionLane() {
  const a = analysis;
  const mapper = yMapper(a.tension, true);
  const d = linePath(a.tension, a.voice.step, mapper);
  const peakX = ((a.stats.peakAt / clip.duration) * 1000).toFixed(2);
  $('laneTension').innerHTML = `
    <svg class="tl-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="tensionArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(123,227,180,0.24)"/>
          <stop offset="100%" stop-color="rgba(123,227,180,0)"/>
        </linearGradient>
      </defs>
      <path class="curve-area" d="${d} L1000 100 L0 100 Z" fill="url(#tensionArea)"/>
      <line class="curve-baseline" x1="0" y1="70" x2="1000" y2="70"/>
      <path class="curve-line" d="${d}" stroke="var(--sig-tension)"/>
      <line class="curve-peak" x1="${peakX}" y1="0" x2="${peakX}" y2="100"/>
    </svg>
    <span class="tl-peak-label" style="left:${pct(a.stats.peakAt)}">峰值 ${a.stats.peak}</span>`;
}

function yMapper(values, fixed) {
  if (fixed) return (v) => 100 - v;
  const finite = values.filter((v) => Number.isFinite(v));
  if (!finite.length) return () => 50;
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const range = max - min || 1;
  const pad = range * 0.18;
  return (v) => 100 - ((v - (min - pad)) / (range + pad * 2)) * 100;
}

function linePath(values, step, mapper) {
  let path = '';
  let open = false;
  values.forEach((v, i) => {
    if (!Number.isFinite(v)) {
      open = false;
      return;
    }
    const x = ((i * step) / clip.duration) * 1000;
    const y = mapper(v);
    path += `${open ? 'L' : 'M'}${x.toFixed(2)} ${Math.max(2, Math.min(98, y)).toFixed(2)} `;
    open = true;
  });
  return path.trim();
}

function renderVoiceLane(metric, color, area) {
  const a = analysis;
  const values = a.voice[metric];
  const step = a.voice.step;
  const mapper = yMapper(values, false);
  const d = linePath(values, step, mapper);
  const areaPath = area && d ? `<path class="curve-area" d="${d} L1000 100 L0 100 Z" fill="${color}" opacity="0.10"/>` : '';
  $(`lane${metric.charAt(0).toUpperCase() + metric.slice(1)}`).innerHTML = `
    <svg class="tl-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <line class="curve-baseline" x1="0" y1="50" x2="1000" y2="50"/>
      ${areaPath}
      <path class="curve-line" d="${d}" stroke="${color}"/>
    </svg>`;
}

function renderPauseLane() {
  const a = analysis;
  const values = a.voice.pause;
  const step = a.voice.pauseStep;
  const max = Math.max(...values.filter((v) => Number.isFinite(v)), 1);
  const barWidth = Math.max(((step / clip.duration) * 1000) * 0.55, 2);
  const bars = values.map((v, i) => {
    if (!Number.isFinite(v)) return '';
    const x = ((i * step) / clip.duration) * 1000;
    const h = (v / max) * 92;
    return `<rect x="${x.toFixed(2)}" y="${(98 - h).toFixed(2)}" width="${barWidth.toFixed(2)}" height="${h.toFixed(2)}" rx="1" fill="var(--sig-pause)" opacity="0.5"/>`;
  }).join('');
  $('lanePause').innerHTML = `
    <svg class="tl-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <line class="curve-baseline" x1="0" y1="98" x2="1000" y2="98"/>
      ${bars}
    </svg>`;
}

/* 全片波形：按像素列降采样，不做时长截断 */
function drawWaveform() {
  const canvas = $('waveCanvas');
  const lane = $('laneWave');
  if (!canvas || !lane || !analysis) return;
  const width = Math.max(320, lane.clientWidth);
  const height = lane.clientHeight || 66;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const wave = analysis.waveform;
  if (!wave?.values?.length) {
    ctx.strokeStyle = 'rgba(123,227,180,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    return;
  }

  const mid = height / 2;
  ctx.fillStyle = 'rgba(126, 227, 208, 0.42)';
  const columns = Math.min(Math.floor(width), wave.values.length);
  const bucket = wave.values.length / columns;
  for (let x = 0; x < columns; x += 1) {
    let peak = 0;
    const from = Math.floor(x * bucket);
    const to = Math.max(from + 1, Math.floor((x + 1) * bucket));
    for (let i = from; i < to && i < wave.values.length; i += 1) {
      const v = wave.values[i];
      if (Number.isFinite(v) && v > peak) peak = v;
    }
    const amp = Math.max(1.2, peak * (height / 2 - 4));
    ctx.fillRect(x, mid - amp, 1, amp * 2);
  }

  ctx.strokeStyle = 'rgba(123,227,180,0.4)';
  ctx.beginPath();
  ctx.moveTo(0, mid);
  ctx.lineTo(width, mid);
  ctx.stroke();
}

function applyZoom() {
  const visible = $('tlScroll').clientWidth || 900;
  const width = Math.max(visible * zoom, clip.duration * 2);
  $('tlCanvas').style.width = `${width}px`;
  $('zoomValue').textContent = `${zoom}×`;
  renderRuler();
  updatePlayhead();
  window.requestAnimationFrame(drawWaveform);
}

/* ==========================================================================
   Playback & playhead
   ========================================================================== */

const videoEl = () => $('stageVideo');

function hasVideo() {
  return Boolean(videoEl().src) && !videoEl().hidden;
}

function play() {
  if (!analysis || currentView !== 'result' || playing) return;
  if (currentTime >= clip.duration - 0.15) currentTime = 0;
  playing = true;
  lastFrame = performance.now();
  const btn = $('playBtn');
  btn.classList.add('is-playing');
  btn.innerHTML = PAUSE_ICON;
  btn.setAttribute('aria-label', '暂停');
  if (hasVideo()) {
    videoEl().muted = !soundOn;
    try { videoEl().currentTime = currentTime; } catch { /* ignore */ }
    videoEl().play().catch(() => { /* 自动播放限制时仍使用时钟 */ });
  }
  rafId = window.requestAnimationFrame(tick);
}

function pause() {
  playing = false;
  if (rafId) window.cancelAnimationFrame(rafId);
  rafId = null;
  if (hasVideo()) {
    try { videoEl().pause(); } catch { /* ignore */ }
  }
  const btn = $('playBtn');
  if (!btn) return;
  btn.classList.remove('is-playing');
  btn.innerHTML = PLAY_ICON;
  btn.setAttribute('aria-label', '播放');
}

function togglePlay() {
  if (playing) pause();
  else play();
}

function tick(ts) {
  if (!playing) return;
  if (hasVideo() && !videoEl().paused && !videoEl().ended) {
    currentTime = videoEl().currentTime;
  } else {
    const delta = (ts - lastFrame) / 1000;
    lastFrame = ts;
    currentTime += delta;
  }
  if (currentTime >= clip.duration) {
    currentTime = clip.duration;
    updatePlayhead(true);
    pause();
    return;
  }
  lastFrame = ts;
  updatePlayhead(true);
  rafId = window.requestAnimationFrame(tick);
}

function seekTo(t, { center = false } = {}) {
  currentTime = Math.max(0, Math.min(clip.duration, t));
  if (hasVideo()) {
    try { videoEl().currentTime = currentTime; } catch { /* ignore */ }
  }
  if (center) {
    const scroll = $('tlScroll');
    const x = (currentTime / clip.duration) * scroll.scrollWidth;
    scroll.scrollLeft = Math.max(0, x - scroll.clientWidth / 2);
  }
  updatePlayhead(center);
  lastFrame = performance.now();
}

function findSegment(t) {
  if (!analysis) return null;
  return analysis.segments.find((seg) => t >= seg.start && t < seg.end) || analysis.segments[analysis.segments.length - 1];
}

function findHighlight(t) {
  if (!analysis) return null;
  const hits = analysis.highlights.filter((h) => t >= h.start && t <= h.end);
  if (!hits.length) return null;
  return hits.reduce((a, b) => (a.start > b.start ? a : b));
}

function metricValue(values, step, t) {
  if (!values?.length) return null;
  const idx = Math.max(0, Math.min(values.length - 1, Math.floor(t / step)));
  return values[idx];
}

function formatMetric(metric, value) {
  if (!Number.isFinite(value)) return '—';
  if (metric === 'pitch') return `${Math.round(value)}Hz`;
  if (metric === 'speed') return `${value.toFixed(1)}/s`;
  if (metric === 'energy') return value.toFixed(2);
  return `${value.toFixed(1)}s`;
}

function currentBox() {
  const track = analysis?.faceTrack;
  if (!track?.box?.length) return null;
  const index = Math.min(track.box.length - 1, Math.round(currentTime / track.step));
  return track.box[index] || null;
}

function currentConfidence() {
  const track = analysis?.faceTrack;
  if (!track?.confidence?.length) return null;
  const index = Math.min(track.confidence.length - 1, Math.round(currentTime / track.step));
  const value = track.confidence[index];
  return Number.isFinite(value) ? value : null;
}

function currentRoll() {
  const track = analysis?.faceTrack;
  if (!track?.roll?.length) return 0;
  const index = Math.min(track.roll.length - 1, Math.round(currentTime / track.step));
  const value = track.roll[index];
  return Number.isFinite(value) ? value : 0;
}

function currentLipMotion() {
  const track = analysis?.faceTrack;
  if (!track?.lip?.length) return null;
  const step = track.step || 0.1;
  const index = Math.min(track.lip.length - 1, Math.round(currentTime / step));
  const prev = track.lip[Math.max(0, index - 1)];
  const now = track.lip[index];
  if (!Number.isFinite(prev) || !Number.isFinite(now)) return null;
  const box = currentBox();
  const video = videoEl();
  const faceWidthPx = box && video.videoWidth ? box.w * video.videoWidth : 480;
  return Math.abs(now - prev) * faceWidthPx * 0.42;
}

function updatePlayhead(autoScroll = false) {
  if (!analysis) return;
  const ratio = currentTime / clip.duration;
  const scroll = $('tlScroll');
  $('tlPlayhead').style.left = `${ratio * 100}%`;
  $('tlPlayheadLabel').textContent = formatTimeCs(currentTime);
  $('currentTime').textContent = formatTime(currentTime);
  $('tlTimeReadout').textContent = formatTimeCs(currentTime);
  $('stageTimecode').textContent = `${formatTimeCs(currentTime)} / ${formatTimeCs(clip.duration)}`;
  $('stageProgressFill').style.width = `${ratio * 100}%`;
  $('stageProgress').setAttribute('aria-valuenow', String(Math.round(ratio * 100)));

  const segment = findSegment(currentTime);
  const highlight = findHighlight(currentTime);
  if (segment) {
    $('stageSegment').textContent = `${segment.speaker} · ${formatTimeCs(segment.start)}–${formatTimeCs(segment.end)}`;
    const shortRole = segment.role === 'host' ? '主持人' : '受访者';
    $('stageSpeaker').textContent = `${highlight ? `${shortRole} · 特写` : shortRole}${analysis.script ? ' · 合成脚本' : ''}`;
    $('stageCaption').innerHTML = highlightCaption(segment.caption, segment.emphasis?.word);
  }
  renderNarrationLine();

  const tensionIndex = Math.min(analysis.tension.length - 1, Math.round(currentTime / analysis.voice.step));
  const liveTension = analysis.tension[tensionIndex];
  $('liveTension').textContent = Number.isFinite(liveTension) ? `${liveTension} / 100` : '—';
  $('scoreRing').dataset.live = String(liveTension ?? '');
  const confidence = currentConfidence();
  const mockFace = analysis.compute?.face === 'mock';
  const disabledFace = analysis.compute?.face === 'disabled';
  $('faceConfidence').textContent = mockFace
    ? '模拟'
    : disabledFace
      ? '未启用'
      : (Number.isFinite(confidence) ? `${Math.round(confidence * 100)}%` : '—');

  ['pitch', 'speed', 'energy'].forEach((metric) => {
    const value = metricValue(analysis.voice[metric], analysis.voice.step, currentTime);
    const el = document.querySelector(`[data-metric="${metric}"]`);
    if (el) el.textContent = formatMetric(metric, value);
  });
  const pauseEl = document.querySelector('[data-metric="pause"]');
  if (pauseEl) {
    const value = metricValue(analysis.voice.pause, analysis.voice.pauseStep, currentTime);
    pauseEl.textContent = formatMetric('pause', value);
  }

  markerEls.forEach((el) => {
    const ev = analysis.events.find((item) => item.id === el.dataset.event);
    if (!ev) return;
    el.classList.toggle('is-current', currentTime >= ev.t - 0.5 && currentTime <= ev.end + 0.5);
    el.classList.toggle('is-selected', selected.type === 'event' && selected.id === ev.id);
  });

  closeupEls.forEach((el) => {
    const h = analysis.highlights.find((item) => item.id === el.dataset.closeup);
    if (!h) return;
    const current = findHighlight(currentTime);
    const isSelected = selected.type === 'highlight' && selected.id === h.id;
    el.classList.toggle('is-active', isSelected || (current?.id === h.id && !selected.type));
    el.classList.toggle('is-selected', isSelected);
  });

  updateEvidence();
  drawStageOverlay();
  drawSlices();

  if (playing && autoScroll && scroll.scrollWidth > scroll.clientWidth) {
    const x = ratio * scroll.scrollWidth;
    if (x > scroll.scrollLeft + scroll.clientWidth - 80) {
      scroll.scrollLeft = x - scroll.clientWidth + 180;
    }
  }
}

function highlightCaption(caption, word) {
  const safe = escapeHtml(caption || '');
  if (!word) return safe.replace(/[{}]/g, '');
  const escapedWord = escapeHtml(word);
  return safe.replace(/\{([^}]*)\}/g, (_, inner) => `<mark>${inner}</mark>`).replace(
    escapedWord,
    `<mark>${escapedWord}</mark>`,
  );
}

/* ==========================================================================
   解说字幕（Mock provider 逐段解说，与导出成片共用）
   ========================================================================== */

async function loadNarration(target) {
  try {
    narration = await buildNarration(target);
  } catch {
    narration = null;
  }
  renderNarrationLine();
}

function renderNarrationLine() {
  const el = $('stageNarration');
  if (!el) return;
  const line = narrationOn ? narrationAt(narration, currentTime) : null;
  const subtitle = $('stageSubtitle');
  if (!line) {
    el.hidden = true;
    subtitle?.classList.remove('has-narration');
    return;
  }
  el.hidden = false;
  subtitle?.classList.add('has-narration');
  const tokens = narrationTokens(line)
    .map((token) => (token.em ? `<em>${escapeHtml(token.text)}</em>` : escapeHtml(token.text)))
    .join('');
  el.innerHTML = `<span class="narration-tag">解说</span>${tokens}`;
}

/* ==========================================================================
   Stage overlay（Canvas 与视频坐标对齐）
   ========================================================================== */

function videoContentRect() {
  const frame = $('stageFrame');
  const fw = frame.clientWidth;
  const fh = frame.clientHeight;
  const video = videoEl();
  if (!video?.videoWidth || !video?.videoHeight || !hasVideo()) {
    return { x: 0, y: 0, w: fw, h: fh };
  }
  const videoRatio = video.videoWidth / video.videoHeight;
  const frameRatio = fw / fh;
  if (videoRatio > frameRatio) {
    const h = fw / videoRatio;
    return { x: 0, y: (fh - h) / 2, w: fw, h };
  }
  const w = fh * videoRatio;
  return { x: (fw - w) / 2, y: 0, w, h: fh };
}

function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStageOverlay() {
  const canvas = $('stageOverlay');
  if (!canvas) return;
  const frame = $('stageFrame');
  if (!frame) return;
  const rect = videoContentRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.style.left = `${rect.x}px`;
  canvas.style.top = `${rect.y}px`;
  canvas.style.width = `${rect.w}px`;
  canvas.style.height = `${rect.h}px`;

  if (!analysis || !overlayEnabled || !analysis.faceTrack) {
    canvas.style.opacity = '0';
    return;
  }
  canvas.style.opacity = '1';
  canvas.width = Math.max(1, Math.round(rect.w * dpr));
  canvas.height = Math.max(1, Math.round(rect.h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.w, rect.h);

  const box = currentBox();
  if (!box) return;

  // 模拟 / 未启用面部通道时，不在真实画面上绘制假想的人脸框
  const faceKind = analysis.compute?.face;
  if (faceKind === 'mock' || faceKind === 'disabled') {
    ctx.font = '600 9px "Geist Mono", ui-monospace, monospace';
    const text = faceKind === 'mock' ? 'FACE · SIMULATED（无真实跟踪）' : 'FACE · DISABLED';
    const width = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(7, 22, 19, 0.8)';
    roundRect(ctx, 10, 36, width, 20, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 176, 74, 0.45)';
    roundRect(ctx, 10, 36, width, 20, 3);
    ctx.stroke();
    ctx.fillStyle = '#f0cd8a';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 17, 46.5);
    return;
  }
  const bx = box.x * rect.w;
  const by = box.y * rect.h;
  const bw = box.w * rect.w;
  const bh = box.h * rect.h;

  const mint = 'rgba(123, 227, 180, 0.92)';
  const mintSoft = 'rgba(123, 227, 180, 0.5)';
  const ink = 'rgba(7, 22, 19, 0.86)';
  const len = Math.max(12, Math.min(22, bw * 0.16));

  ctx.strokeStyle = mint;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'square';
  const corners = [
    [bx, by, 1, 1], [bx + bw, by, -1, 1],
    [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1],
  ];
  corners.forEach(([cx, cy, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + sx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * len);
    ctx.stroke();
  });

  const keypoints = analysis.faceTrack.keypoints || { eyeY: 0.44, mouthY: 0.74 };
  // 中央十字准星（眼部）
  const eyeX = bx + bw * 0.5;
  const eyeY = by + bh * keypoints.eyeY;
  const mouthX = bx + bw * 0.5;
  const mouthY = by + bh * keypoints.mouthY;
  ctx.strokeStyle = mintSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(eyeX - 7, eyeY); ctx.lineTo(eyeX + 7, eyeY);
  ctx.moveTo(eyeX, eyeY - 7); ctx.lineTo(eyeX, eyeY + 7);
  ctx.stroke();

  const roll = currentRoll();
  const lip = currentLipMotion();

  const drawLabel = (text, fromX, fromY, toX, toY, dir = 1) => {
    ctx.font = '600 10px "Geist Mono", ui-monospace, monospace';
    const padX = 6;
    const width = ctx.measureText(text).width + padX * 2;
    const height = 18;
    const lx = dir > 0 ? toX + 5 : toX - 5 - width;
    const ly = toY - height / 2;
    ctx.strokeStyle = mintSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(dir > 0 ? lx : lx + width, toY);
    ctx.stroke();
    ctx.fillStyle = ink;
    roundRect(ctx, lx, ly, width, height, 3);
    ctx.fill();
    ctx.strokeStyle = mintSoft;
    roundRect(ctx, lx, ly, width, height, 3);
    ctx.stroke();
    ctx.fillStyle = mint;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, lx + padX, ly + height / 2 + 0.5);
  };

  if (overlayEnabled) {
    const roomRight = rect.w - (bx + bw);
    const useRight = roomRight > 130;
    const edgeX = useRight ? bx + bw : bx;
    const dir = useRight ? 1 : -1;
    const rollText = `${roll >= 0 ? '+' : ''}${roll.toFixed(1)}°`;
    const mouthText = lip === null ? 'MOUTH — px/fr' : `MOUTH ${lip.toFixed(1)} px/fr`;
    drawLabel(rollText, bx + bw * 0.76, eyeY, edgeX, eyeY, dir);
    drawLabel(mouthText, bx + bw * 0.68, mouthY, edgeX, Math.min(rect.h - 16, mouthY + 22), dir);
  }

  // 左上角跟踪状态
  ctx.font = '700 8px "Geist Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(123,227,180,0.72)';
  ctx.textBaseline = 'alphabetic';
  if (bx + 2 < rect.w - 100) ctx.fillText('TRACK · LOCAL', bx + 2, Math.max(10, by - 6));

  // 当前事件标签（画面内，避开底部字幕条）
  const activeEvent = analysis.events.find((ev) => currentTime >= ev.t && currentTime <= ev.end + 0.2);
  if (activeEvent) {
    ctx.font = '600 9px "Geist Mono", ui-monospace, monospace';
    const text = activeEvent.label;
    const w = ctx.measureText(text).width + 14;
    const x = bx + bw - w;
    const y = by > 34 ? by - 24 : Math.min(rect.h - 60, by + bh + 8);
    ctx.fillStyle = ink;
    roundRect(ctx, x, y, w, 18, 3);
    ctx.fill();
    ctx.strokeStyle = mintSoft;
    roundRect(ctx, x, y, w, 18, 3);
    ctx.stroke();
    ctx.fillStyle = mint;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 7, y + 9.5);
  }
}

/* ==========================================================================
   Evidence column
   ========================================================================== */

function initMeter() {
  const ticks = [];
  for (let i = 0; i <= 20; i += 1) {
    const angle = Math.PI - (i / 20) * Math.PI;
    const outer = 78;
    const inner = i % 5 === 0 ? 66 : 71;
    const x1 = 100 + Math.cos(angle) * inner;
    const y1 = 96 - Math.sin(angle) * inner;
    const x2 = 100 + Math.cos(angle) * outer;
    const y2 = 96 - Math.sin(angle) * outer;
    ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="arc-tick${i % 5 === 0 ? ' major' : ''}"/>`);
  }
  $('pitchTicks').innerHTML = ticks.join('');
  $('levelBars').innerHTML = Array.from({ length: 20 }, (_, i) => `<i data-i="${i}"></i>`).join('');
  const arc = $('pitchArc');
  arc.setAttribute('stroke-dasharray', String(ARC_LENGTH));
  arc.setAttribute('stroke-dashoffset', String(ARC_LENGTH));
}

function currentPitch() {
  if (!analysis) return null;
  const value = metricValue(analysis.voice.pitch, analysis.voice.step, currentTime);
  return Number.isFinite(value) ? value : null;
}

function currentDbfs() {
  if (!analysis?.dbfs?.length) return null;
  const value = metricValue(analysis.dbfs, analysis.voice.step, currentTime);
  return Number.isFinite(value) ? value : null;
}

function updateEvidence() {
  if (!analysis) return;
  const highlight = findHighlight(currentTime);
  const list = analysis.emphasis || [];
  let emphasis = highlight
    ? list.find((item) => item.t >= highlight.start && item.t <= highlight.end)
    : null;
  if (!emphasis) {
    const near = list.filter((item) => Math.abs(item.t - currentTime) <= 1.5);
    if (near.length) {
      emphasis = near.reduce((best, item) => (Math.abs(item.t - currentTime) < Math.abs(best.t - currentTime) ? item : best), near[0]);
    }
  }
  const pitch = currentPitch();
  const median = analysis.pitchStats?.median ?? null;
  const anchor = emphasis ? emphasis.t : (highlight ? highlight.center : currentTime);
  $('evidenceTime').textContent = formatTimeCs(anchor);

  if (emphasis) {
    $('evidenceKicker').textContent = 'EMPHASIS · 音高强调';
    $('evidenceTitle').textContent = emphasis.word ? `强调「${emphasis.word}」` : '音高强调（未转写）';
    const delta = emphasis.deltaPct >= 0 ? `+${emphasis.deltaPct}` : `${emphasis.deltaPct}`;
    $('evidenceLine').innerHTML = `基频约 <b>${Math.round(emphasis.peak)} Hz</b>，比该片段中位数 ${median !== null ? `${Math.round(median)} Hz` : '—'} 高 <b>${delta}%</b>。仅描述声学读数，不解释语气。`;
    $('evidenceSeek').dataset.seek = String(emphasis.t);
    $('evidenceSeek').textContent = `定位到 ${formatTimeCs(emphasis.t)}`;
  } else if (highlight) {
    $('evidenceKicker').textContent = 'CLOSE-UP · 关键片段';
    $('evidenceTitle').textContent = highlight.title;
    $('evidenceLine').innerHTML = `${highlight.tags.map((t) => `<b>${escapeHtml(t)}</b>`).join(' · ')}<br>${escapeHtml(highlight.note || highlight.summary)}`;
    $('evidenceSeek').dataset.seek = String(highlight.center);
    $('evidenceSeek').textContent = `定位到 ${formatTimeCs(highlight.center)}`;
  } else {
    $('evidenceKicker').textContent = 'READOUT · 当前读数';
    $('evidenceTitle').textContent = '当前时间点读数';
    $('evidenceLine').innerHTML = `基频 <b>${pitch === null ? '—' : `${Math.round(pitch)} Hz`}</b>${median ? `，中位数 ${Math.round(median)} Hz` : ''}；该时间点不在任何特写窗口内。`;
    $('evidenceSeek').dataset.seek = String(currentTime);
    $('evidenceSeek').textContent = '定位到当前时间';
  }

  // 音高弧与百分比
  const pctRatio = pitch === null ? 0 : Math.max(0, Math.min(1, (pitch - 80) / (230 - 80)));
  $('pitchArc').style.strokeDashoffset = String(ARC_LENGTH * (1 - pctRatio));
  $('pitchValue').textContent = pitch === null ? '—' : String(Math.round(pitch));
  $('pitchMedian').textContent = median === null ? '—' : String(Math.round(median));
  if (pitch !== null && median) {
    const deltaPct = Math.round(((pitch - median) / median) * 100);
    $('pitchDelta').textContent = `${deltaPct >= 0 ? '+' : ''}${deltaPct}%`;
    $('pitchDelta').dataset.sign = deltaPct >= 0 ? 'up' : 'down';
  } else {
    $('pitchDelta').textContent = '—';
    delete $('pitchDelta').dataset.sign;
  }

  // dBFS 电平条
  const dbfs = currentDbfs();
  $('dbfsValue').textContent = dbfs === null ? '—' : `${dbfs.toFixed(1)} dBFS`;
  const lit = dbfs === null ? 0 : Math.round(((Math.max(-60, dbfs) + 60) / 60) * 20);
  [...$('levelBars').children].forEach((bar, i) => {
    bar.classList.toggle('is-on', i < lit);
    bar.classList.toggle('is-hot', i >= 17 && i < lit);
  });

  // 切片读数
  const faceKind = analysis.compute?.face;
  if (faceKind === 'mock' || faceKind === 'disabled') {
    $('eyeMetric').textContent = '—';
    $('mouthMetric').textContent = '—';
  } else {
    const roll = currentRoll();
    $('eyeMetric').textContent = `${roll >= 0 ? '+' : ''}${roll.toFixed(1)}°`;
    const lip = currentLipMotion();
    $('mouthMetric').textContent = lip === null ? '—' : `${lip.toFixed(1)} px/fr`;
  }
}

/* 抽帧切片：直接从当前视频帧裁剪眼部 / 嘴部 */
function drawCrop(canvas, video, sx, sy, sw, sh) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!video || !video.videoWidth || video.readyState < 2) {
    ctx.fillStyle = 'rgba(10, 26, 22, 0.9)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(123,227,180,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h / 2); ctx.lineTo(w * 0.8, h / 2);
    ctx.moveTo(w / 2, h * 0.2); ctx.lineTo(w / 2, h * 0.8);
    ctx.stroke();
    return;
  }
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cx = Math.max(0, Math.min(vw - 2, sx));
  const cy = Math.max(0, Math.min(vh - 2, sy));
  const cw = Math.max(2, Math.min(vw - cx, sw));
  const ch = Math.max(2, Math.min(vh - cy, sh));
  try {
    ctx.drawImage(video, cx, cy, cw, ch, 0, 0, w, h);
    ctx.strokeStyle = 'rgba(126, 227, 208, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  } catch {
    ctx.fillStyle = 'rgba(10, 26, 22, 0.9)';
    ctx.fillRect(0, 0, w, h);
  }
}

function drawSlicePlaceholder(canvas, text) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = 'rgba(10, 26, 22, 0.92)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(157, 184, 174, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(157, 184, 174, 0.55)';
  ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  ctx.textAlign = 'start';
}

function drawSlices() {
  if (!analysis) return;
  const faceKind = analysis.compute?.face;
  const eye = $('eyeCanvas');
  const mouth = $('mouthCanvas');
  if (faceKind === 'mock' || faceKind === 'disabled') {
    drawSlicePlaceholder(eye, 'NO FACE TRACK');
    drawSlicePlaceholder(mouth, faceKind === 'mock' ? 'SIMULATED' : 'DISABLED');
    return;
  }
  const video = hasVideo() ? videoEl() : null;
  if (video && video.readyState >= 2) {
    if (Math.abs(video.currentTime - lastSliceAt) < 0.012 && !playing) return;
    lastSliceAt = video.currentTime;
  }
  const box = currentBox();
  const vw = video?.videoWidth || 1280;
  const vh = video?.videoHeight || 720;
  const face = box
    ? { x: box.x * vw, y: box.y * vh, w: box.w * vw, h: box.h * vh }
    : { x: vw * 0.26, y: vh * 0.1, w: vw * 0.48, h: vh * 0.72 };

  // 16:9 切片：以关键点为中心裁剪，保证与叠加层读数指向同一位置
  const keypoints = analysis.faceTrack?.keypoints || { eyeY: 0.44, mouthY: 0.74 };
  const eyeW = face.w * 0.8;
  const eyeH = (eyeW * 9) / 16;
  const mouthW = face.w * 0.56;
  const mouthH = (mouthW * 9) / 16;
  const eyeCenterY = face.y + face.h * keypoints.eyeY;
  const mouthCenterY = face.y + face.h * keypoints.mouthY;
  drawCrop(eye, video, face.x + face.w * 0.1, eyeCenterY - eyeH / 2, eyeW, eyeH);
  drawCrop(mouth, video, face.x + face.w * 0.22, mouthCenterY - mouthH / 2, mouthW, mouthH);
}

/* ==========================================================================
   Selection & detail
   ========================================================================== */

function selectEvent(ev, { seek = true } = {}) {
  selected = { type: 'event', id: ev.id };
  updatePlayhead();
  if (seek) seekTo(ev.t, { center: true });
  const confidence = Number.isFinite(ev.confidence) ? `${Math.round(ev.confidence * 100)}%` : '—';
  $('detailBody').innerHTML = `
    <div class="detail-head">
      <div>
        <div class="detail-kicker">${escapeHtml(formatTimeCs(ev.t))} · EVENT</div>
        <h3 class="detail-title">${escapeHtml(ev.label)}</h3>
      </div>
      <span class="tag">强度 ${Math.round(ev.intensity * 100)}</span>
    </div>
    <div class="detail-grid">
      <div class="detail-cell"><span>出现时间</span><strong>${formatTimeCs(ev.t)}</strong></div>
      <div class="detail-cell"><span>持续时间</span><strong>${ev.dur.toFixed(1)}s</strong></div>
      <div class="detail-cell"><span>置信度</span><strong>${confidence}</strong></div>
    </div>
    <p class="detail-text">${escapeHtml(ev.note)}</p>
    <p class="detail-disclaimer">描述性提示：面部动作与语音读数可能与表达节奏、话题内容、镜头角度或个体习惯有关，不能用于推断真实状态或表述真伪。${analysis.synthetic ? '当前为合成样片，面部特征为 MediaPipe 本地真实推理结果。' : (analysis.compute?.face === 'unavailable' ? '本次未检出面部，面部通道为空。' : '')}</p>
    <div class="detail-actions">
      <button class="btn btn-soft btn-sm" type="button" data-seek="${ev.t}">
        ${icon('play')}定位到 ${formatTimeCs(ev.t)}
      </button>
    </div>`;
}

function selectHighlight(highlight, { seek = true } = {}) {
  if (!highlight) return;
  selected = { type: 'highlight', id: highlight.id };
  [...document.querySelectorAll('.moment-item')].forEach((el) => {
    el.classList.toggle('is-selected', el.dataset.highlight === highlight.id);
  });
  updatePlayhead();
  if (seek) seekTo(highlight.start, { center: true });
  $('detailBody').innerHTML = `
    <div class="detail-head">
      <div>
        <div class="detail-kicker">${formatTimeCs(highlight.start)}–${formatTimeCs(highlight.end)} · CLOSE-UP</div>
        <h3 class="detail-title">${escapeHtml(highlight.title)}</h3>
      </div>
      <span class="tag">局部 ${highlight.localTension}</span>
    </div>
    <div class="detail-grid">
      <div class="detail-cell"><span>片段时长</span><strong>${(highlight.end - highlight.start).toFixed(1)}s</strong></div>
      <div class="detail-cell"><span>局部波动</span><strong>${highlight.localTension} / 100</strong></div>
      <div class="detail-cell"><span>信号</span><strong>${highlight.tags.length} 类</strong></div>
    </div>
    <p class="detail-text">${escapeHtml(highlight.summary)}</p>
    <p class="detail-text detail-quote">「${escapeHtml(highlight.quote)}」<span class="muted">· ${analysis.synthetic ? '合成字幕' : '时间定位，未转写'}</span></p>
    <p class="detail-disclaimer">描述性提示：以上为时间对齐后的信号描述，不构成对表述真实性、动机或人格的判断。</p>
    <div class="detail-actions">
      <button class="btn btn-soft btn-sm" type="button" data-seek="${highlight.start}">
        ${icon('play')}定位到 ${formatTimeCs(highlight.start)}
      </button>
    </div>`;
}

/* ==========================================================================
   Static event bindings
   ========================================================================== */

function bindStaticEvents() {
  $('startAnalysisBtn').addEventListener('click', () => {
    if (isUpload) openFilePicker();
    else startSampleAnalysis();
  });
  $('cancelAnalysisBtn').addEventListener('click', cancelAnalysis);
  $('retryAnalysisBtn').addEventListener('click', () => {
    if (isUpload) {
      if (currentFile) startUploadAnalysis();
      else openFilePicker();
      return;
    }
    startSampleAnalysis();
  });
  $('reanalyzeBtn').addEventListener('click', () => {
    if (isUpload) {
      if (currentFile) startUploadAnalysis();
      else openFilePicker();
      return;
    }
    startSampleAnalysis();
  });

  $('playBtn').addEventListener('click', togglePlay);
  $('back5Btn').addEventListener('click', () => seekTo(currentTime - 5, { center: true }));
  $('forward5Btn').addEventListener('click', () => seekTo(currentTime + 5, { center: true }));

  $('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn;
    const btn = $('soundBtn');
    btn.setAttribute('aria-pressed', String(soundOn));
    btn.setAttribute('aria-label', soundOn ? '关闭声音' : '开启声音');
    btn.innerHTML = soundOn ? SOUND_ICON : MUTED_ICON;
    if (hasVideo()) videoEl().muted = !soundOn;
    if (soundOn && !playing) showToast('已开启声音；点击播放可听到合成音轨。', 'info');
  });
  $('soundBtn').innerHTML = MUTED_ICON;

  $('landmarkToggle').addEventListener('click', () => {
    overlayEnabled = !overlayEnabled;
    $('landmarkToggle').setAttribute('aria-pressed', String(overlayEnabled));
    drawStageOverlay();
  });

  $('narrationToggle').addEventListener('click', () => {
    narrationOn = !narrationOn;
    $('narrationToggle').setAttribute('aria-pressed', String(narrationOn));
    renderNarrationLine();
  });

  $('filmBtn').addEventListener('click', () => {
    window.location.href = `export.html?clip=${encodeURIComponent(clip.id)}`;
  });

  const stageProgress = $('stageProgress');
  const seekFromStage = (clientX) => {
    const rect = stageProgress.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekTo(ratio * clip.duration);
  };
  stageProgress.addEventListener('pointerdown', (e) => {
    scrubbingStage = true;
    stageProgress.setPointerCapture(e.pointerId);
    seekFromStage(e.clientX);
  });
  stageProgress.addEventListener('pointermove', (e) => {
    if (scrubbingStage) seekFromStage(e.clientX);
  });
  stageProgress.addEventListener('pointerup', () => { scrubbingStage = false; });
  stageProgress.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(currentTime + 5); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(currentTime - 5); }
    if (e.key === 'Home') { e.preventDefault(); seekTo(0); }
    if (e.key === 'End') { e.preventDefault(); seekTo(clip.duration); }
  });

  const canvas = $('tlCanvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', '表达信号时间轴，使用左右方向键移动，空格播放或暂停');

  const seekFromTimeline = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekTo(ratio * clip.duration);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.ev-marker, .tl-closeup')) return;
    if (!analysis) return;
    scrubbing = true;
    canvas.setPointerCapture(e.pointerId);
    seekFromTimeline(e.clientX);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const tip = $('tlHoverTip');
    tip.style.left = `${ratio * 100}%`;
    tip.textContent = formatTimeCs(ratio * clip.duration);
    tip.classList.add('is-visible');
    if (scrubbing) seekFromTimeline(e.clientX);
  });
  canvas.addEventListener('pointerleave', () => {
    $('tlHoverTip').classList.remove('is-visible');
  });
  canvas.addEventListener('pointerup', () => { scrubbing = false; });
  canvas.addEventListener('pointercancel', () => { scrubbing = false; });

  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(currentTime + 2, { center: true }); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(currentTime - 2, { center: true }); }
    if (e.key === 'PageUp') { e.preventDefault(); seekTo(currentTime + 10, { center: true }); }
    if (e.key === 'PageDown') { e.preventDefault(); seekTo(currentTime - 10, { center: true }); }
    if (e.key === 'Home') { e.preventDefault(); seekTo(0); }
    if (e.key === 'End') { e.preventDefault(); seekTo(clip.duration, { center: true }); }
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  });

  $('laneFace').addEventListener('click', (e) => {
    const btn = e.target.closest('.ev-marker');
    if (!btn) return;
    const ev = analysis?.events.find((item) => item.id === btn.dataset.event);
    if (ev) selectEvent(ev);
  });

  $('tlCloseups').addEventListener('click', (e) => {
    const btn = e.target.closest('.tl-closeup');
    if (!btn) return;
    const highlight = analysis?.highlights.find((item) => item.id === btn.dataset.closeup);
    if (highlight) selectHighlight(highlight);
  });

  $('momentList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-highlight]');
    if (!btn) return;
    const highlight = analysis?.highlights.find((item) => item.id === btn.dataset.highlight);
    if (highlight) selectHighlight(highlight);
  });

  $('detailBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seek]');
    if (!btn) return;
    seekTo(Number(btn.dataset.seek), { center: true });
  });

  $('evidenceSeek').addEventListener('click', () => {
    seekTo(Number($('evidenceSeek').dataset.seek || 0), { center: true });
  });
  $('sliceSeek').addEventListener('click', () => {
    const highlight = findHighlight(currentTime) || analysis?.highlights?.[0];
    if (highlight) seekTo(highlight.center, { center: true });
  });

  bindTrackToggle('face');
  bindTrackToggle('voice');
  bindTrackToggle('tension');

  $('zoomInBtn').addEventListener('click', () => {
    zoom = zoom >= 4 ? 4 : zoom === 1 ? 2 : 4;
    applyZoom();
  });
  $('zoomOutBtn').addEventListener('click', () => {
    zoom = zoom <= 1 ? 1 : zoom === 4 ? 2 : 1;
    applyZoom();
  });

  $('peakBtn').addEventListener('click', jumpToPeak);
  $('peakJumpBtn').addEventListener('click', jumpToPeak);
  $('simulateErrorBtn').addEventListener('click', () => {
    closeMoreMenu();
    simulateError();
  });

  $('moreBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = $('moreMenu');
    const open = menu.classList.toggle('is-open');
    $('moreBtn').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#moreMenu')) closeMoreMenu();
  });

  $('exportBtn').addEventListener('click', () => {
    if (!analysis) {
      showToast('完成分析后才能导出报告。', 'warning');
      return;
    }
    openModal('exportModal');
  });
  $('generateReportBtn').addEventListener('click', generateReport);

  document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' || currentView !== 'result') return;
    if (e.target.closest('#tlCanvas')) return;
    if (e.target.closest('button, a, input, select, textarea, summary, [role="slider"], [contenteditable="true"]')) return;
    e.preventDefault();
    togglePlay();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMoreMenu();
  });

  window.addEventListener('resize', () => {
    if (analysis) {
      applyZoom();
      drawStageOverlay();
      drawSlices();
    }
  });
  window.addEventListener('pagehide', () => {
    pause();
    clearInterval(analysisTimer);
    abortController?.abort();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (sampleObjectUrl) URL.revokeObjectURL(sampleObjectUrl);
  });
}

function simulateError() {
  clearInterval(analysisTimer);
  analysisTimer = null;
  pause();
  $('stagePanel').classList.remove('is-scanning');
  $('errorDesc').textContent = '演示异常：模拟一次本地管线中断。已有结果不会被覆盖，可重试或更换素材。';
  $('errorCode').textContent = 'DEMO_TRACK_DECODE_FAILED · 演示异常';
  setView('error');
  showToast('已进入演示异常状态，可重试或更换素材。', 'warning');
}

function setTrackVisibility(key, visible, { silent = false } = {}) {
  const config = TRACK_CONFIG[key];
  if (!config) return;
  $(config.button).setAttribute('aria-pressed', String(visible));

  config.lanes.forEach((lane) => {
    const laneEl = document.querySelector(`[data-lane="${lane}"]`);
    const labelEl = document.querySelector(`[data-label-lane="${lane}"]`);
    if (laneEl) laneEl.hidden = !visible;
    if (labelEl) labelEl.hidden = !visible;
  });

  if (key === 'face' && analysis) {
    $('faceCount').textContent = visible
      ? (analysis.compute?.face === 'disabled' ? '未启用' : String(analysis.events.length))
      : '隐藏';
  }
  if (key === 'tension' && analysis) {
    $('tlFootNote').textContent = visible
      ? `${Math.round((analysis.compute?.gridStep || 0.1) * 1000)}ms 网格 · 显示步长 ${analysis.voice.step}s · ${analysis.events.length} 个事件 · ${analysis.highlights.length} 个特写`
      : '表达波动轨道已隐藏';
  }

  if (!silent) {
    const anyVisible = Object.values(TRACK_CONFIG)
      .some((item) => $(item.button).getAttribute('aria-pressed') === 'true');
    if (!anyVisible) showToast('所有轨道已隐藏，可再次点击上方按钮恢复。', 'info');
  }
}

function bindTrackToggle(key) {
  const config = TRACK_CONFIG[key];
  $(config.button).addEventListener('click', () => {
    if (!analysis) return;
    const visible = $(config.button).getAttribute('aria-pressed') !== 'true';
    setTrackVisibility(key, visible);
  });
}

function jumpToPeak() {
  closeMoreMenu();
  if (!analysis) {
    showToast('请先完成一次分析。', 'warning');
    return;
  }
  seekTo(analysis.stats.peakAt, { center: true });
  const nearest = analysis.highlights
    .map((h) => ({ h, distance: Math.abs((h.start + h.end) / 2 - analysis.stats.peakAt) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (nearest && nearest.distance < 20) selectHighlight(nearest.h, { seek: false });
  showToast(`已定位到波动峰值 ${formatTimeCs(analysis.stats.peakAt)} · ${analysis.stats.peak}`, 'info');
}

function closeMoreMenu() {
  $('moreMenu').classList.remove('is-open');
  $('moreMenuBtn')?.setAttribute('aria-expanded', 'false');
  $('moreBtn').setAttribute('aria-expanded', 'false');
}

function generateReport() {
  if (!analysis) return;
  const options = {
    curves: $('optCurves').checked,
    markers: $('optMarkers').checked,
    method: $('optMethod').checked,
  };
  const id = `rp-${Date.now().toString(36)}-${Math.floor(Math.random() * 4096).toString(36)}`;
  saveReport({
    id,
    analysisId: analysis.id,
    createdAt: new Date().toISOString(),
    options,
  });
  closeModal('exportModal');
  window.location.href = `report.html?id=${id}`;
}

/* ==========================================================================
   Misc
   ========================================================================== */

if (!CLIPS.some((item) => item.id === clipId) && clipId !== 'upload') {
  showToast('未找到指定样片，已载入默认合成样片。', 'warning');
}
