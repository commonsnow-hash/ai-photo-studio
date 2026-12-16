/* ==========================================================================
   表达信号台 · 分析工作台
   状态机 / 播放时钟 / 时间轴 / 详情 / 导出
   ========================================================================== */

import {
  CLIPS, EVENT_TYPES, METRICS, getClip, buildAnalysis, formatTime,
} from './data.js';
import {
  mountChrome, icon, faceSceneSvg, escapeHtml, showToast, openModal, closeModal,
} from './common.js';
import {
  getAnalysis, saveAnalysis, loadSettings, saveReport,
} from './store.js';

mountChrome('workspace');

const params = new URLSearchParams(window.location.search);
const clipId = params.get('clip') || 'sample-founder';
const uploadName = params.get('name') || '';
const requestedView = params.get('view') || 'empty';
const requestedId = params.get('id');
const settings = loadSettings();
const clip = getClip(clipId, uploadName);

const $ = (id) => document.getElementById(id);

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

const PLAY_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m7 4 13 8-13 8V4z"/></svg>';
const PAUSE_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 5v14"/><path d="M16 5v14"/></svg>';

const STEPS = [
  '解码视频与音轨',
  '检测说话人分段',
  '提取面部动作标记',
  '计算语音特征曲线',
  '聚合表达波动与解读',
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

window.setTimeout(() => {
  if (requestedView === 'result') {
    const cached = requestedId ? getAnalysis(requestedId) : null;
    const usable = cached && cached.clipId === clipId && Array.isArray(cached.voice?.pitch);
    analysis = usable ? cached : buildAnalysis(clip, { granularity: settings.granularity });
    saveAnalysis(analysis);
    setView('result');
    renderResult();
    replaceUrl('result', analysis.id);
  } else {
    setView('empty');
  }
}, 420);

/* ==========================================================================
   Header & view state
   ========================================================================== */

function renderClipHeader() {
  $('clipTitle').textContent = clip.title;
  $('clipSub').innerHTML = [
    `<span>${icon('user')}${escapeHtml(clip.guest)}</span>`,
    `<span>${icon('mic')}${escapeHtml(clip.host)}</span>`,
    `<span>${icon('clock')}${formatTime(clip.duration)}</span>`,
    `<span>${icon('video')}${escapeHtml(clip.topic)}</span>`,
    `<span class="tag">${clip.mode === 'upload' ? '本地上传 · 模拟分析' : '虚构演示样片'}</span>`,
  ].join('');
  $('emptyTitle').textContent = clip.title;
  $('emptyDesc').textContent = clip.mode === 'upload'
    ? '本地素材仅用于预览，分析结果来自固定 Mock 数据集，不代表真实画面内容。'
    : '确认分析设置后，按时间轴生成说话人分段、面部标记与语音曲线。';
  $('emptyDuration').textContent = formatTime(clip.duration);
  $('totalTime').textContent = formatTime(clip.duration);
  $('stageTimecode').textContent = `00:00 / ${formatTime(clip.duration)}`;
  $('stageProgress').setAttribute('aria-valuemax', '100');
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

  $('reanalyzeBtn').disabled = !['empty', 'result', 'error'].includes(view);
  $('exportBtn').disabled = view !== 'result';
  $('reanalyzeLabel').textContent = view === 'empty' ? '开始分析' : '重新分析';

  if (view !== 'result' && playing) pause();
  if (view !== 'analyzing') $('stagePanel').classList.remove('is-scanning');
}

function replaceUrl(view, id) {
  const next = new URLSearchParams({ clip: clipId, view });
  if (clipId === 'upload') next.set('name', clip.title);
  if (id) next.set('id', id);
  window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
}

/* ==========================================================================
   Analyze flow
   ========================================================================== */

function startAnalysis() {
  clearInterval(analysisTimer);
  analysisTimer = null;
  pause();
  currentTime = 0;
  selected = { type: null, id: null };
  $('stagePanel').classList.add('is-scanning');
  setView('analyzing');
  updateProgress(0, 0);

  const steps = [...$('analyzingSteps').children];
  steps.forEach((li, i) => {
    li.className = `analyzing-step${i === 0 ? ' is-active' : ''}`;
  });

  const startedAt = performance.now();
  const durationMs = 5200;

  analysisTimer = window.setInterval(() => {
    const pct = Math.min(100, Math.round(((performance.now() - startedAt) / durationMs) * 100));
    const stepIndex = Math.min(4, Math.floor(pct / 20));
    updateProgress(pct, stepIndex);
    if (pct >= 100) {
      clearInterval(analysisTimer);
      analysisTimer = null;
      finishAnalysis();
    }
  }, 80);
}

function updateProgress(pct, stepIndex) {
  $('progressFill').style.width = `${pct}%`;
  $('analyzingPercent').textContent = `${pct}%`;
  $('analyzingProgress').setAttribute('aria-valuenow', String(pct));
  $('analyzingStage').textContent = STEPS[stepIndex] || STEPS[4];
  [...$('analyzingSteps').children].forEach((li, i) => {
    li.classList.toggle('is-done', i < stepIndex);
    li.classList.toggle('is-active', i === stepIndex);
  });
}

function finishAnalysis() {
  $('stagePanel').classList.remove('is-scanning');
  analysis = buildAnalysis(clip, { granularity: settings.granularity });
  saveAnalysis(analysis);
  setView('result');
  renderResult();
  replaceUrl('result', analysis.id);
  showToast('分析完成 · 演示数据已生成', 'success');
}

function cancelAnalysis() {
  clearInterval(analysisTimer);
  analysisTimer = null;
  $('stagePanel').classList.remove('is-scanning');
  setView('empty');
  showToast('已取消本次分析。', 'info');
}

function simulateError() {
  clearInterval(analysisTimer);
  analysisTimer = null;
  pause();
  $('stagePanel').classList.remove('is-scanning');
  setView('error');
  showToast('已进入演示异常状态，可重试或更换素材。', 'warning');
}

/* ==========================================================================
   Result rendering
   ========================================================================== */

function renderResult() {
  const a = analysis;
  if (!a) return;

  // Score ring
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
  $('observationList').innerHTML = a.observations.slice(0, 4).map((item) => `
    <div class="observation">
      <time>${formatTime(item.t)}</time>
      <span>${escapeHtml(item.text)}</span>
    </div>`).join('');

  renderMoments();
  renderTimeline();

  const channelsAvailable = settings.face || settings.voice;
  setTrackVisibility('face', channelsAvailable ? settings.face : true, { silent: true });
  setTrackVisibility('voice', channelsAvailable ? settings.voice : true, { silent: true });
  setTrackVisibility('tension', true, { silent: true });

  const hiddenChannels = [];
  if (!settings.face) hiddenChannels.push('面部微表情');
  if (!settings.voice) hiddenChannels.push('语音特征');
  $('channelHint').hidden = hiddenChannels.length === 0;
  $('channelHint').textContent = hiddenChannels.length
    ? `已按素材库设置默认隐藏${hiddenChannels.join('与')}轨道；表达波动指数与报告仍使用完整演示数据。`
    : '';

  applyZoom();
  $('tlScroll').scrollLeft = 0;

  currentTime = 0;
  pause();
  updatePlayhead();
  // 结果默认定位到第一个关键片段，让舞台、详情与播放头保持一致。
  selectHighlight(a.highlights[0]);
}

function renderMoments() {
  const a = analysis;
  $('momentCount').textContent = `${a.highlights.length} 个`;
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
      <span class="ev-icon">${icon(EVENT_TYPES[ev.type].icon)}</span>
      <span class="ev-label">${escapeHtml(ev.label)}</span>
    </button>`).join('');
  $('faceCount').textContent = `${a.events.length}`;

  renderTensionLane();
  renderVoiceLane('pitch', METRICS.pitch.color, false);
  renderVoiceLane('speed', METRICS.speed.color, false);
  renderVoiceLane('energy', METRICS.energy.color, true);
  renderPauseLane();
  renderRuler();

  markerEls = [...document.querySelectorAll('.ev-marker')];
  $('tlFootNote').textContent = `${a.voice.step}s 采样 · ${a.events.length} 个面部标记 · ${a.highlights.length} 个关键片段 · ${clip.mode === 'upload' ? '本地素材 · 模拟结果' : '虚构样片'}`;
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
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = range * 0.18;
  return (v) => 100 - ((v - (min - pad)) / (range + pad * 2)) * 100;
}

function linePath(values, step, mapper) {
  return values.map((v, i) => {
    const x = ((i * step) / clip.duration) * 1000;
    const y = mapper(v);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${Math.max(2, Math.min(98, y)).toFixed(2)}`;
  }).join(' ');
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
  const areaPath = area ? `<path class="curve-area" d="${d} L1000 100 L0 100 Z" fill="${color}" opacity="0.10"/>` : '';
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
  const max = Math.max(...values, 1);
  const barWidth = Math.max(((step / clip.duration) * 1000) * 0.55, 2);
  const bars = values.map((v, i) => {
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
  const width = Math.max(clip.duration * 3.0 * zoom, visible);
  $('tlCanvas').style.width = `${width}px`;
  $('zoomValue').textContent = `${zoom}×`;
  renderRuler();
  updatePlayhead();
}

/* ==========================================================================
   Playback & playhead
   ========================================================================== */

function play() {
  if (!analysis || currentView !== 'result' || playing) return;
  if (currentTime >= clip.duration - 0.15) currentTime = 0;
  playing = true;
  lastFrame = performance.now();
  const btn = $('playBtn');
  btn.classList.add('is-playing');
  btn.innerHTML = PAUSE_ICON;
  btn.setAttribute('aria-label', '暂停');
  rafId = window.requestAnimationFrame(tick);
}

function pause() {
  playing = false;
  if (rafId) window.cancelAnimationFrame(rafId);
  rafId = null;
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
  const delta = (ts - lastFrame) / 1000;
  lastFrame = ts;
  currentTime = Math.min(clip.duration, currentTime + delta);
  updatePlayhead(true);
  if (currentTime >= clip.duration) {
    pause();
    return;
  }
  rafId = window.requestAnimationFrame(tick);
}

function seekTo(t, { center = false } = {}) {
  currentTime = Math.max(0, Math.min(clip.duration, t));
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
  const idx = Math.max(0, Math.min(values.length - 1, Math.floor(t / step)));
  return values[idx];
}

function formatMetric(metric, value) {
  if (metric === 'pitch') return `${Math.round(value)}Hz`;
  if (metric === 'speed') return `${value.toFixed(1)}`;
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
    $('stageSegment').textContent = `${segment.label} · ${formatTime(segment.start)}–${formatTime(segment.end)}`;
    $('stageSpeakerMeta').textContent = segment.speaker;
    $('stageSpeaker').textContent = highlight ? `${segment.speaker} · 关键片段` : segment.speaker;
    $('stageCaption').textContent = highlight ? highlight.quote : segment.caption;
  }

  const tensionIndex = Math.min(analysis.tension.length - 1, Math.round(currentTime / analysis.voice.step));
  const liveTension = analysis.tension[tensionIndex];
  $('liveTension').textContent = `${liveTension} / 100`;
  $('scoreRing').dataset.live = String(liveTension);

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

/* ==========================================================================
   Selection & detail
   ========================================================================== */

function selectEvent(ev, { seek = true } = {}) {
  selected = { type: 'event', id: ev.id };
  updatePlayhead();
  if (seek) seekTo(ev.t, { center: true });
  $('detailBody').innerHTML = `
    <div class="detail-head">
      <div>
        <div class="detail-kicker">${escapeHtml(formatTime(ev.t))} · FACE SIGNAL</div>
        <h3 class="detail-title">${escapeHtml(ev.label)}</h3>
      </div>
      <span class="tag">强度 ${Math.round(ev.intensity * 100)}</span>
    </div>
    <div class="detail-grid">
      <div class="detail-cell"><span>出现时间</span><strong>${formatTime(ev.t)}</strong></div>
      <div class="detail-cell"><span>持续时间</span><strong>${ev.dur.toFixed(1)}s</strong></div>
      <div class="detail-cell"><span>强度</span><strong>${Math.round(ev.intensity * 100)} / 100</strong></div>
    </div>
    <p class="detail-text">${escapeHtml(ev.note)}</p>
    <p class="detail-disclaimer">描述性提示：面部动作可能与表达节奏、话题内容、镜头角度或个体习惯有关，不能用于推断真实情绪或表述真伪。</p>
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
    <p class="detail-text detail-quote">「${escapeHtml(highlight.quote)}」<span class="muted">· 演示字幕</span></p>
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
  $('startAnalysisBtn').addEventListener('click', startAnalysis);
  $('cancelAnalysisBtn').addEventListener('click', cancelAnalysis);
  $('retryAnalysisBtn').addEventListener('click', startAnalysis);
  $('reanalyzeBtn').addEventListener('click', startAnalysis);

  $('playBtn').addEventListener('click', togglePlay);
  $('back5Btn').addEventListener('click', () => seekTo(currentTime - 5, { center: true }));
  $('forward5Btn').addEventListener('click', () => seekTo(currentTime + 5, { center: true }));

  $('landmarkToggle').addEventListener('click', () => {
    const btn = $('landmarkToggle');
    const active = btn.getAttribute('aria-pressed') === 'true';
    btn.setAttribute('aria-pressed', String(!active));
    $('faceBox').style.display = active ? 'none' : '';
  });

  // Stage progress scrubbing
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

  // Timeline scrubbing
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

  // Event markers
  $('laneFace').addEventListener('click', (e) => {
    const btn = e.target.closest('.ev-marker');
    if (!btn) return;
    const ev = analysis?.events.find((item) => item.id === btn.dataset.event);
    if (ev) selectEvent(ev);
  });

  // Highlights
  $('momentList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-highlight]');
    if (!btn) return;
    const highlight = analysis?.highlights.find((item) => item.id === btn.dataset.highlight);
    if (highlight) selectHighlight(highlight);
  });

  // Detail seek button
  $('detailBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seek]');
    if (!btn) return;
    seekTo(Number(btn.dataset.seek), { center: true });
  });

  // Track visibility
  bindTrackToggle('face');
  bindTrackToggle('voice');
  bindTrackToggle('tension');

  // Zoom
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

  // More menu
  $('moreBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = $('moreMenu');
    const open = menu.classList.toggle('is-open');
    $('moreBtn').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#moreMenu')) closeMoreMenu();
  });

  // Export
  $('exportBtn').addEventListener('click', () => {
    if (!analysis) {
      showToast('完成分析后才能导出报告。', 'warning');
      return;
    }
    openModal('exportModal');
  });
  $('generateReportBtn').addEventListener('click', generateReport);

  // Space to play when not interacting with controls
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
    if (analysis) applyZoom();
  });
  window.addEventListener('pagehide', () => {
    pause();
    clearInterval(analysisTimer);
  });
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
    $('faceCount').textContent = visible ? String(analysis.events.length) : '隐藏';
  }
  if (key === 'tension' && analysis) {
    $('tlFootNote').textContent = visible
      ? `${analysis.voice.step}s 采样 · ${analysis.events.length} 个面部标记 · ${analysis.highlights.length} 个关键片段`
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
  saveAnalysis(analysis);
  closeModal('exportModal');
  window.location.href = `report.html?id=${id}`;
}

/* ==========================================================================
   Settings hint (index 中关闭通道时给一次提示)
   ========================================================================== */

if (!settings.face && !settings.voice) {
  showToast('分析设置中未开启任何通道，工作台将展示完整演示数据。', 'info', 5000);
}

if (!CLIPS.some((item) => item.id === clipId) && clipId !== 'upload') {
  showToast('未找到指定样片，已载入默认演示样片。', 'warning');
}
