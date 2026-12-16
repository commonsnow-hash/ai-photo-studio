/* ==========================================================================
   分析工作台
   状态机 / 本地真实管线 / 播放时钟 / 时间轴 / 详情 / 导出
   ========================================================================== */

import {
  CLIPS, EVENT_TYPES, METRICS, getClip, buildAnalysis, formatTime,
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

mountChrome('workspace');

const params = new URLSearchParams(window.location.search);
const clipId = params.get('clip') || 'sample-founder';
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
let scrubbingStage = false;
let currentFile = null;
let videoUrl = null;
let abortController = null;
let analyzing = false;
let lastError = null;

const PLAY_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m7 4 13 8-13 8V4z"/></svg>';
const PAUSE_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 5v14"/><path d="M16 5v14"/></svg>';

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

/* ==========================================================================
   Boot
   ========================================================================== */

$('emptyScene').innerHTML = faceSceneSvg('stage-person', 'empty');
$('stageScene').innerHTML = faceSceneSvg('stage-person', 'stage');

renderClipHeader();
setView('loading');
bindStaticEvents();

window.setTimeout(bootstrap, 380);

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
      clip.duration = cached.duration;
      renderClipHeader();
      setView('result');
      renderResult();
      replaceUrl('result', analysis.id);
      return;
    }
    showToast('未找到该分析结果，可能已被清空。', 'warning');
  }

  if (isUpload) {
    setView('empty');
    return;
  }

  if (requestedView === 'result') {
    analysis = buildAnalysis(clip, { granularity: settings.granularity });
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
  $('clipSub').innerHTML = [
    `<span>${icon('user')}${escapeHtml(clip.guest || '上传素材')}</span>`,
    `<span>${icon('mic')}${escapeHtml(clip.host || '未识别')}</span>`,
    `<span>${icon('clock')}${duration}</span>`,
    `<span>${icon('video')}${escapeHtml(clip.topic || '本地视频')}</span>`,
    `<span class="tag">${isUpload ? '本地上传 · 真实计算' : '虚构演示样片 · Mock'}</span>`,
  ].join('');
  $('emptyTitle').textContent = clip.title || '本地访谈素材';
  $('emptyDesc').textContent = isUpload
    ? '选择本地视频后，抽帧、面部关键点与声学特征将在本机浏览器计算；解读文本由 Mock provider 生成。'
    : '确认分析设置后，按时间轴生成语音活动段、面部标记与声学曲线。';
  $('emptyDuration').textContent = duration;
  $('totalTime').textContent = duration;
  $('stageTimecode').textContent = `00:00 / ${duration}`;
  $('startAnalysisBtn').lastChild.textContent = isUpload ? '选择视频并分析' : '开始分析';
  $('emptyTimelineNote').textContent = isUpload
    ? '尚未载入视频 · 点击「选择视频并分析」运行本地管线'
    : '尚未开始分析 · 点击上方「开始分析」生成时间轴';
  $('scopeHint').textContent = isUpload ? '5 个阶段 · 本地真实计算' : '5 个阶段 · Mock 样片';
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
  $('reanalyzeLabel').textContent = view === 'result' ? '重新分析' : '开始分析';

  if (view !== 'result' && playing) pause();
  if (view !== 'analyzing') $('stagePanel').classList.remove('is-scanning');
}

function replaceUrl(view, id) {
  const next = new URLSearchParams({ clip: clipId, view });
  if (id) next.set('id', id);
  window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
}

/* ==========================================================================
   Sample analysis（虚构样片 · Mock）
   ========================================================================== */

function startSampleAnalysis() {
  clearInterval(analysisTimer);
  pause();
  currentTime = 0;
  selected = { type: null, id: null };
  $('stagePanel').classList.add('is-scanning');
  setView('analyzing');
  updateProgress(0, 0, '虚构样片 · Mock 管线');

  const steps = [...$('analyzingSteps').children];
  steps.forEach((li, i) => { li.className = `analyzing-step${i === 0 ? ' is-active' : ''}`; });

  const startedAt = performance.now();
  const durationMs = 3600;
  analysisTimer = window.setInterval(() => {
    const pct = Math.min(100, Math.round(((performance.now() - startedAt) / durationMs) * 100));
    const stepIndex = Math.min(4, Math.floor(pct / 20));
    updateProgress(pct, stepIndex, '虚构样片 · Mock 管线');
    if (pct >= 100) {
      clearInterval(analysisTimer);
      analysisTimer = null;
      finishSampleAnalysis();
    }
  }, 80);
}

async function finishSampleAnalysis() {
  $('stagePanel').classList.remove('is-scanning');
  analysis = buildAnalysis(clip, { granularity: settings.granularity });
  await saveAnalysis(analysis);
  setView('result');
  renderResult();
  replaceUrl('result', analysis.id);
  showToast('示例分析完成 · 虚构 Mock 数据', 'success');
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
  video.hidden = false;
  video.load();
  video.addEventListener('loadedmetadata', updateFaceOverlay, { once: true });
  video.addEventListener('timeupdate', () => {
    if (!playing || !analysis) return;
    currentTime = video.currentTime;
    updatePlayhead(true);
  });
  video.addEventListener('seeked', () => {
    if (playing || !analysis) return;
    currentTime = video.currentTime;
    updatePlayhead();
  });
  video.addEventListener('ended', () => {
    currentTime = clip.duration;
    updatePlayhead();
    pause();
  });
  $('stageScene').style.opacity = '0.18';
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
      onProgress: ({ percent, stage, stageIndex, detail }) => updateProgress(percent, stageIndex, detail || stage),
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
  $('observationList').innerHTML = (a.observations || []).slice(0, 4).map((item) => `
    <div class="observation">
      <time>${formatTime(item.t)}</time>
      <span>${escapeHtml(item.text)}</span>
    </div>`).join('');

  const sourceText = a.demo
    ? '虚构样片 · Mock'
    : (a.compute?.face === 'mock' ? '本地音频 · 面部模拟' : '本地真实计算');
  $('stageSource').textContent = (!a.demo && !hasVideo()) ? `${sourceText} · 预览未载入` : sourceText;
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
  $('faceBox').style.display = settings.face ? '' : 'none';
  $('landmarkToggle').setAttribute('aria-pressed', String(settings.face));
  $('channelHint').hidden = hiddenChannels.length === 0;
  $('channelHint').textContent = hiddenChannels.length
    ? `已隐藏${hiddenChannels.join('与')}轨道；对应数值为缺失（null），报告会保留该限制说明。`
    : '';

  applyZoom();
  $('tlScroll').scrollLeft = 0;
  currentTime = 0;
  pause();
  updatePlayhead();
  if (a.highlights?.length) selectHighlight(a.highlights[0]);
}

function renderProvenance(a) {
  const compute = a.compute || {};
  const items = [];
  if (a.demo) {
    items.push(['sample', '样片数据 · Mock']);
    items.push(['wave', '曲线 · 确定性 Mock']);
    items.push(['sparkles', '解读 · Mock provider']);
  } else {
    const audioLabel = compute.audio === 'web-audio-yin' ? '音频 · Web Audio + YIN（真实）' : '音频 · 不可用';
    items.push(['mic', audioLabel]);
    const faceLabel = FACE_SOURCE_LABELS[compute.face] || compute.face || '未知';
    const faceDetail = compute.landmarkCount ? ` · ${compute.landmarkCount}/${compute.blendshapeCount}` : '';
    items.push(['scan', `面部 · ${faceLabel}${faceDetail}`]);
    items.push(['sparkles', '解读 · Mock provider（本地）']);
    items.push(['database', `${compute.gridStep ? `${Math.round(compute.gridStep * 1000)}ms` : '100ms'} 网格 · ${compute.fps || 0} fps · ${compute.frameCount || 0} 帧`]);
    items.push(['shield', `10s 窗口 × ${compute.usedWindows || 0} · ${(compute.payloadBytes / 1024).toFixed(1)} KB`]);
  }
  $('provenance').innerHTML = items.map(([name, text]) => `
    <span class="prov-chip">${icon(name)}${escapeHtml(text)}</span>`).join('');
}

function renderFaceAlert(a) {
  const box = $('faceAlert');
  const text = $('faceAlertText');
  if (a.demo) {
    box.hidden = true;
    return;
  }
  const compute = a.compute || {};
  const messages = [];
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
      <div class="detail-empty"><p>本次未定位到明显的高波动片段，可拖动时间轴逐段回看。</p></div>`;
    return;
  }
  $('momentList').innerHTML = a.highlights.map((h, i) => `
    <button class="moment-item" type="button" data-highlight="${h.id}">
      <span class="moment-index">${String(i + 1).padStart(2, '0')}</span>
      <span class="moment-copy">
        <strong>${escapeHtml(h.title)}</strong>
        <span class="moment-tags">${h.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</span>
      </span>
      <span class="moment-time">${formatTime(h.start)}–${formatTime(h.end)}<b>局部 ${h.localTension}</b></span>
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
    const label = width > 9 ? `<span class="seg-label">${escapeHtml(seg.label)}</span>` : '';
    return `<div class="tl-seg ${seg.role}" style="left:${pct(seg.start)};width:${width}%"
      title="${escapeHtml(seg.speaker)} · ${formatTime(seg.start)}–${formatTime(seg.end)}">
      <span class="seg-name">${escapeHtml(seg.speaker)}</span>${label}
    </div>`;
  }).join('');

  const sortedEvents = [...a.events].sort((x, y) => x.t - y.t);
  $('laneFace').innerHTML = sortedEvents.map((ev, i) => `
    <button class="ev-marker" type="button" data-event="${ev.id}"
      data-intensity="${ev.intensity >= 0.65 ? 'high' : 'normal'}"
      style="left:${pct(ev.t)};top:${i % 2 === 0 ? 5 : 43}px"
      title="${escapeHtml(ev.label)} · ${formatTime(ev.t)}">
      <span class="ev-icon">${icon(EVENT_TYPES[ev.type]?.icon || 'activity')}</span>
      <span class="ev-label">${escapeHtml(ev.label)}</span>
    </button>`).join('');
  $('faceCount').textContent = a.compute?.face === 'disabled' ? '未启用' : `${a.events.length}`;

  renderTensionLane();
  renderVoiceLane('pitch', METRICS.pitch.color, false);
  renderVoiceLane('speed', METRICS.speed.color, false);
  renderVoiceLane('energy', METRICS.energy.color, true);
  renderPauseLane();
  renderRuler();

  markerEls = [...document.querySelectorAll('.ev-marker')];
  $('tlFootNote').textContent = `${a.voice.step}s 采样 · 100ms 网格 · ${a.events.length} 个面部标记 · ${a.highlights.length} 个关键片段${a.demo ? ' · 虚构样片' : ''}`;
}

function renderRuler() {
  const interval = zoom >= 4 ? 10 : zoom >= 2 ? 15 : 30;
  const ticks = [];
  for (let t = 0; t <= clip.duration; t += interval) {
    ticks.push(`<span class="tl-tick" style="left:${pct(t)}">${formatTime(t)}</span>`);
  }
  $('tlRuler').innerHTML = ticks.join('');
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

function renderTensionLane() {
  const a = analysis;
  const mapper = yMapper(a.tension, true);
  const d = linePath(a.tension, a.voice.step, mapper);
  const peakX = ((a.stats.peakAt / clip.duration) * 1000).toFixed(2);
  $('laneTension').innerHTML = `
    <svg class="tl-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="tensionArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(250,250,250,0.20)"/>
          <stop offset="100%" stop-color="rgba(250,250,250,0)"/>
        </linearGradient>
      </defs>
      <path class="curve-area" d="${d} L1000 100 L0 100 Z" fill="url(#tensionArea)"/>
      <line class="curve-baseline" x1="0" y1="70" x2="1000" y2="70"/>
      <path class="curve-line" d="${d}" stroke="var(--sig-tension)"/>
      <line class="curve-peak" x1="${peakX}" y1="0" x2="${peakX}" y2="100"/>
    </svg>
    <span class="tl-peak-label" style="left:${pct(a.stats.peakAt)}">峰值 ${a.stats.peak}</span>`;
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

function applyZoom() {
  const visible = $('tlScroll').clientWidth || 900;
  const width = Math.max(visible * zoom, clip.duration * 2);
  $('tlCanvas').style.width = `${width}px`;
  $('zoomValue').textContent = `${zoom}×`;
  renderRuler();
  updatePlayhead();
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
    videoEl().currentTime = currentTime;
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
  return analysis.highlights.find((h) => t >= h.start && t <= h.end) || null;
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

function updatePlayhead(autoScroll = false) {
  if (!analysis) return;
  const ratio = currentTime / clip.duration;
  const scroll = $('tlScroll');
  $('tlPlayhead').style.left = `${ratio * 100}%`;
  $('tlPlayheadLabel').textContent = formatTime(currentTime);
  $('currentTime').textContent = formatTime(currentTime);
  $('tlTimeReadout').textContent = formatTime(currentTime, true);
  $('stageTimecode').textContent = `${formatTime(currentTime)} / ${formatTime(clip.duration)}`;
  $('stageProgressFill').style.width = `${ratio * 100}%`;
  $('stageProgress').setAttribute('aria-valuenow', String(Math.round(ratio * 100)));

  const segment = findSegment(currentTime);
  const highlight = findHighlight(currentTime);
  if (segment) {
    $('stageSegment').textContent = `${segment.speaker} · ${formatTime(segment.start)}–${formatTime(segment.end)}`;
    $('stageSpeaker').textContent = highlight ? `${segment.speaker} · 关键片段` : segment.speaker;
    $('stageCaption').textContent = highlight
      ? (highlight.quote || segment.caption)
      : segment.caption;
  }

  const tensionIndex = Math.min(analysis.tension.length - 1, Math.round(currentTime / analysis.voice.step));
  const liveTension = analysis.tension[tensionIndex];
  $('liveTension').textContent = Number.isFinite(liveTension) ? `${liveTension} / 100` : '—';
  $('scoreRing').dataset.live = String(liveTension ?? '');

  updateFaceOverlay();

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

  if (playing && autoScroll && scroll.scrollWidth > scroll.clientWidth) {
    const x = ratio * scroll.scrollWidth;
    if (x > scroll.scrollLeft + scroll.clientWidth - 80) {
      scroll.scrollLeft = x - scroll.clientWidth + 180;
    }
  }
}

function updateFaceOverlay() {
  const boxEl = $('faceBox');
  const track = analysis?.faceTrack;
  if (!track?.box?.length || analysis.compute?.face === 'disabled') {
    $('faceConfidence').textContent = '—';
    return;
  }
  const index = Math.min(track.box.length - 1, Math.round(currentTime / track.step));
  const box = track.box[index];
  const confidence = track.confidence?.[index];
  $('faceConfidence').textContent = Number.isFinite(confidence) ? `${Math.round(confidence * 100)}%` : '—';
  if (!box) {
    boxEl.style.opacity = '0';
    return;
  }
  boxEl.style.opacity = '0.85';
  const video = videoEl();
  if (hasVideo() && video.videoWidth && video.videoHeight) {
    const frame = $('stagePanel').querySelector('.stage-frame').getBoundingClientRect();
    const videoRatio = video.videoWidth / video.videoHeight;
    const frameRatio = frame.width / frame.height;
    let drawWidth;
    let drawHeight;
    let offsetX;
    let offsetY;
    if (videoRatio > frameRatio) {
      drawWidth = frame.width;
      drawHeight = drawWidth / videoRatio;
      offsetX = 0;
      offsetY = (frame.height - drawHeight) / 2;
    } else {
      drawHeight = frame.height;
      drawWidth = drawHeight * videoRatio;
      offsetX = (frame.width - drawWidth) / 2;
      offsetY = 0;
    }
    boxEl.style.left = `${offsetX + box.x * drawWidth}px`;
    boxEl.style.top = `${offsetY + box.y * drawHeight}px`;
    boxEl.style.width = `${box.w * drawWidth}px`;
    boxEl.style.height = `${box.h * drawHeight}px`;
    return;
  }
  boxEl.style.left = `${box.x * 100}%`;
  boxEl.style.top = `${box.y * 100}%`;
  boxEl.style.width = `${box.w * 100}%`;
  boxEl.style.height = `${box.h * 100}%`;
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
        <div class="detail-kicker">${escapeHtml(formatTime(ev.t))} · FACE ACTION</div>
        <h3 class="detail-title">${escapeHtml(ev.label)}</h3>
      </div>
      <span class="tag">强度 ${Math.round(ev.intensity * 100)}</span>
    </div>
    <div class="detail-grid">
      <div class="detail-cell"><span>出现时间</span><strong>${formatTime(ev.t)}</strong></div>
      <div class="detail-cell"><span>持续时间</span><strong>${ev.dur.toFixed(1)}s</strong></div>
      <div class="detail-cell"><span>置信度</span><strong>${confidence}</strong></div>
    </div>
    <p class="detail-text">${escapeHtml(ev.note)}</p>
    <p class="detail-disclaimer">描述性提示：面部动作可能与表达节奏、话题内容、镜头角度或个体习惯有关，不能用于推断真实状态或表述真伪。${analysis.compute?.face === 'mock' ? '当前面部通道为模拟数据。' : ''}</p>
    <div class="detail-actions">
      <button class="btn btn-soft btn-sm" type="button" data-seek="${ev.t}">
        ${icon('play')}定位到 ${formatTime(ev.t)}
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
        <div class="detail-kicker">${formatTime(highlight.start)}–${formatTime(highlight.end)} · KEY MOMENT</div>
        <h3 class="detail-title">${escapeHtml(highlight.title)}</h3>
      </div>
      <span class="tag">局部 ${highlight.localTension}</span>
    </div>
    <div class="detail-grid">
      <div class="detail-cell"><span>片段时长</span><strong>${(highlight.end - highlight.start).toFixed(0)}s</strong></div>
      <div class="detail-cell"><span>局部波动</span><strong>${highlight.localTension} / 100</strong></div>
      <div class="detail-cell"><span>信号</span><strong>${highlight.tags.length} 类</strong></div>
    </div>
    <p class="detail-text">${escapeHtml(highlight.summary)}</p>
    <p class="detail-text detail-quote">「${escapeHtml(highlight.quote)}」<span class="muted">· ${analysis.demo ? '演示字幕' : '时间定位，未转写'}</span></p>
    <p class="detail-disclaimer">描述性提示：以上为时间对齐后的信号描述，不构成对表述真实性、动机或人格的判断。</p>
    <div class="detail-actions">
      <button class="btn btn-soft btn-sm" type="button" data-seek="${highlight.start}">
        ${icon('play')}定位到 ${formatTime(highlight.start)}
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

  $('landmarkToggle').addEventListener('click', () => {
    const btn = $('landmarkToggle');
    const active = btn.getAttribute('aria-pressed') === 'true';
    btn.setAttribute('aria-pressed', String(!active));
    $('faceBox').style.display = active ? 'none' : '';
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
    if (e.target.closest('.ev-marker')) return;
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
    tip.textContent = formatTime(ratio * clip.duration, true);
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
      updateFaceOverlay();
    }
  });
  window.addEventListener('pagehide', () => {
    pause();
    clearInterval(analysisTimer);
    abortController?.abort();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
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
      ? `${analysis.voice.step}s 采样 · 100ms 网格 · ${analysis.events.length} 个面部标记 · ${analysis.highlights.length} 个关键片段`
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
  showToast(`已定位到波动峰值 ${formatTime(analysis.stats.peakAt)} · ${analysis.stats.peak}`, 'info');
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
  showToast('未找到指定样片，已载入默认演示样片。', 'warning');
}
