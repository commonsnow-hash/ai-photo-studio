/* ==========================================================================
   微表情测谎模拟器 · 页面控制器（虚构演示）
   --------------------------------------------------------------------------
   数据全部来自 assets/features/interrogation.{face,audio,segments}.json：
   MediaPipe 52 blendshape + 478 关键点（2 fps）与 100ms 声学网格。
   0–100 指数只是 scoring.js 的确定性规则模拟，不代表真实说谎概率。
   ========================================================================== */

import {
  mountChrome, showToast, downloadFile, escapeHtml, formatBytes,
} from './common.js';
import { formatTimeCs } from './data.js';
import {
  loadInterrogationModel, DEMO_TEXT, CASE_CARD, SUBJECT_CARD, sampleFrame,
} from './interrogation/engine.js';
import { AU_BY_CODE, AU_TABLE_ROWS } from './interrogation/au.js';
import { MICRO_PARAMS, MICRO_LIMITS } from './interrogation/micro.js';
import { ACTION_PARAMS } from './interrogation/actions.js';
import { detectRecordingSupport } from './export/composer.js';
import { recordFilm } from './export/recorder.js';
import { buildZip } from './export/zip.js';
import { createInterrogationComposer, INTERROGATION_FILM } from './export/interrogation-composer.js';

mountChrome('lie');

const $ = (id) => document.getElementById(id);
const fmt = formatTimeCs;
const KIND_LABEL = { micro: '微表情', asymmetry: '左右不对称', suppressed: '抑制型' };
const KIND_CLASS = { micro: 'kind-chip', asymmetry: 'kind-chip is-blue', suppressed: 'kind-chip is-red' };

const video = $('stageVideo');
const thumbVideo = $('thumbSource');
const filmCanvas = $('filmCanvas');

const state = {
  model: null,
  selectedId: 'Q1',
  current: 0,
  rate: 1,
  thumbs: {},
  thumbUrls: {},
  evidenceFilter: 'micro',
  composer: null,
  support: null,
  recording: false,
  abort: null,
  filmUrl: null,
  videoUrl: null,
  previewAt: 0,
  lastTick: 0,
  ready: false,
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const toneClass = (index) => (index >= 60 ? 'is-high' : index >= 35 ? 'is-mid' : '');
const toneColor = (index) => (index >= 60 ? 'var(--lie-red)' : index >= 35 ? 'var(--lie-amber)' : 'var(--lie-blue)');
// 分项条：红只留给接近满分的项，避免把「注意」当「高风险」
const partTone = (value, max) => {
  const ratio = max ? value / max : 0;
  return ratio >= 0.85 ? 'is-high' : ratio >= 0.6 ? 'is-mid' : '';
};
const partColor = (value, max) => {
  const ratio = max ? value / max : 0;
  return ratio >= 0.85 ? 'var(--lie-red)' : ratio >= 0.6 ? 'var(--lie-amber)' : 'var(--lie-blue)';
};
const levelText = (score) => score?.level?.label || '低';

boot().catch((error) => {
  console.error(error);
  showToast(`页面初始化失败：${error.message}`, 'error', 6000);
  $('filmLead').textContent = `初始化失败：${error.message}`;
  $('filmSupport').textContent = '不可用';
  $('evidenceChip').textContent = '特征不可用';
  [$('microList'), $('actionList'), $('voiceList')].forEach((list) => {
    list.hidden = true;
  });
  const empty = $('evidenceEmpty');
  empty.hidden = false;
  empty.textContent = `特征文件加载失败：${error.message}。本页不会用占位数据填充，请检查 assets/features/ 下的三个 JSON。`;
});

async function boot() {
  // python -m http.server 不支持 Range，直接引用 mp4 时 seekable 只有 [0,0]，
  // 无法定位到证据帧。改为 fetch 成 Blob URL 后播放，保证可 seek。
  await attachVideoSource();
  const model = await loadInterrogationModel();
  state.model = model;
  window.__lieModel = model;
  renderCase();
  renderSourceChips();
  renderQuestions();
  renderBaseline();
  renderIndex();
  renderTimeline();
  renderReport();
  renderThresholds();
  renderEvidence('micro');
  bindEvents();

  selectQuestion(model.questions[0].id, { seek: false });
  renderGauge(model.questions[0].score, `${model.questions[0].id} · 基线问题`);

  await waitVideoReady(video);
  $('seekRange').max = String(model.duration);
  $('timeReadout').textContent = `${fmt(0)} / ${fmt(model.duration)}`;
  $('stageFrameChip').textContent = `${model.faceMeta.frames} 帧 / 2 fps · 检出 ${model.faceMeta.detected}`;

  state.composer = createInterrogationComposer({
    canvas: filmCanvas,
    video,
    model,
    thumbs: state.thumbs,
    narration: buildNarration(model),
  });
  state.composer.draw(0);
  updateTime(0);

  setupFilm();
  state.ready = true;

  // 冻结帧：逐事件从视频抽帧（真实画面，非占位图）
  await buildThumbnails();

  requestAnimationFrame(loop);
}

/* ==========================================================================
   视频源：Blob URL（可 seek）
   ========================================================================== */

async function attachVideoSource() {
  try {
    const response = await fetch('assets/interrogation.mp4');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    state.videoUrl = url;
    video.src = url;
    thumbVideo.src = url;
    video.load();
    thumbVideo.load();
  } catch (error) {
    console.warn('视频 Blob 加载失败，回退到直接引用（可能无法 seek）：', error);
  }
}

/* ==========================================================================
   渲染：案件 / 被测者
   ========================================================================== */

function renderCase() {
  const model = state.model;
  $('caseCode').textContent = CASE_CARD.code;
  $('caseAsset').textContent = CASE_CARD.asset;
  $('caseTitle').textContent = CASE_CARD.title;
  $('caseSummary').textContent = CASE_CARD.summary;
  $('caseId').textContent = model.caseId;
  $('caseFile').textContent = CASE_CARD.file;
  $('caseDuration').textContent = fmt(model.duration);
  $('subjectName').textContent = SUBJECT_CARD.name;
  $('subjectRole').textContent = SUBJECT_CARD.role;
  $('subjectTenure').textContent = SUBJECT_CARD.tenure;
  $('subjectNote').textContent = SUBJECT_CARD.note;
}

function renderSourceChips() {
  const { faceMeta, audioMeta } = state.model;
  const chips = [
    `${faceMeta.frames} 帧 @ 2 fps`,
    `检出 ${faceMeta.detected} / ${Math.round(faceMeta.detectionRate * 100)}%`,
    `${faceMeta.landmarkCount} landmarks`,
    `${faceMeta.blendshapeCount} blendshapes`,
    `${audioMeta.samples} × ${Math.round(audioMeta.step * 1000)}ms 音频`,
    `${audioMeta.silences} 段静音`,
  ];
  $('sourceChips').innerHTML = chips.map((text) => `<span>${escapeHtml(text)}</span>`).join('');
}

/* ==========================================================================
   渲染：问题列表
   ========================================================================== */

function renderQuestions() {
  const model = state.model;
  $('questionChip').textContent = `${model.questions.length} 个问题 · Q1–Q2 基线`;
  $('questionList').innerHTML = model.questions.map((q) => {
    const score = q.score;
    return `
      <li>
        <button class="question-row" type="button" data-q="${q.id}" aria-pressed="false"
          aria-label="${q.id} ${q.type === 'key' ? '关键问题' : '基线问题'}：${escapeHtml(q.text)}">
          <span>
            <span class="question-id">${q.id}</span><br>
            <span class="question-type${q.type === 'key' ? ' is-key' : ''}">${q.type === 'key' ? '关键' : '基线'}</span>
          </span>
          <span class="question-text">${escapeHtml(q.text)}</span>
          <span class="question-time">提问 <b>${fmt(q.askStart)}</b>–${fmt(q.askEnd)}<br>回答 <b>${fmt(q.answerStart)}</b>–${fmt(q.answerEnd)}</span>
          <span class="question-score">
            <strong style="color:${toneColor(score.index)}">${score.index}</strong>
            <span>模拟指数 · ${levelText(score)}</span>
          </span>
          <span class="question-state"><span class="review-chip">需复核</span></span>
        </button>
      </li>`;
  }).join('');

  $('questionList').querySelectorAll('[data-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = model.questions.find((item) => item.id === btn.dataset.q);
      selectQuestion(btn.dataset.q, { seek: true });
      showToast(`${btn.dataset.q}：${q.text}`, 'info', 2600);
    });
  });
}

function selectQuestion(id, { seek = false } = {}) {
  const model = state.model;
  if (!model) return;
  const q = model.questions.find((item) => item.id === id);
  if (!q) return;
  state.selectedId = id;
  $('questionList').querySelectorAll('[data-q]').forEach((btn) => {
    const active = btn.dataset.q === id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  renderDeviation(q);
  renderGauge(q.score, `${q.id} · ${q.type === 'key' ? '关键问题' : '基线问题'}`);
  if (seek) seekTo(q.askStart);
}

/* ==========================================================================
   渲染：仪表 / 分项
   ========================================================================== */

function renderGauge(score, badge) {
  const index = score?.index ?? 0;
  const level = score?.level?.label || '低';
  $('gaugeFill').style.strokeDashoffset = String(100 - clamp(index, 0, 100));
  $('gaugeFill').style.stroke = toneColor(index);
  $('gaugeValue').textContent = String(index);
  $('currentQBadge').textContent = badge;
  const levelEl = $('gaugeLevel');
  levelEl.textContent = level;
  levelEl.className = `level-chip ${toneClass(index)}`;
  $('gaugeNote').textContent = score?.parts?.length
    ? `模拟指数，不代表真实说谎概率。构成：${score.parts.map((p) => `${p.label} ${p.value.toFixed(1)}`).join(' · ')}。`
    : '模拟指数，不代表真实说谎概率。';

  $('subBars').innerHTML = (score?.parts || []).map((part) => {
    const ratio = clamp(part.value / part.max, 0, 1);
    return `
      <div class="sub-bar">
        <span class="sub-bar-label">${part.label}</span>
        <span class="sub-bar-track"><span class="sub-bar-fill ${partTone(part.value, part.max)}" style="width:${(ratio * 100).toFixed(1)}%"></span></span>
        <span class="sub-bar-value">${part.value.toFixed(1)}/${part.max}</span>
      </div>`;
  }).join('');
}

/* ==========================================================================
   渲染：基线
   ========================================================================== */

function renderBaseline() {
  const b = state.model.baseline;
  $('baselineChip').textContent = `${b.frames} 帧 / 检出 ${b.frames}`;
  const cells = [
    ['笑容均值', b.smile.toFixed(3), 'AU12 · 0–1', '嘴角上扬左右均值'],
    ['眉部活动', b.browRaise.toFixed(3), 'AU1/AU2', '内/外眉抬升均值'],
    ['皱眉均值', b.browFurrow.toFixed(3), 'AU4', '眉下降左右均值'],
    ['嘴部紧张', b.mouthTension.toFixed(3), '0–1', '唇压紧 + 收拢 + 颊部'],
    ['视线侧向偏移', b.gazeLateral.toFixed(3), '0–1', 'eyeLook 四通道均值'],
    ['眨眼频率', `${b.blinkRate.toFixed(1)}`, '次/分', `检出 ${b.blinkCount} 次；2 fps 采样下限`],
    ['头部稳定度', b.rollStd.toFixed(2), '° SD', `roll 均值 ${b.rollMean}°`],
    ['音高中位数', b.pitch.median.toFixed(1), 'Hz', `${b.pitch.samples} 个发声帧`],
    ['音量中位数', b.dbfs.median.toFixed(1), 'dBFS', '仅统计发声帧'],
    ['语速中位数', b.rate.median.toFixed(2), '音节/秒', '近似语速'],
    ['外框高宽比', b.boxRatio.toFixed(3), 'h/w', '低头检测的参照'],
    ['发声占比', `${Math.round(b.speechRatio * 100)}`, '%', 'energy > 0.02 的帧'],
  ];
  $('baselineMetrics').innerHTML = cells.map(([label, value, unit, note]) => `
    <dl class="metric-cell">
      <dt>${label}</dt>
      <dd>${value}<small>${unit}</small></dd>
      <p>${note}</p>
    </dl>`).join('');
}

function renderDeviation(q) {
  const b = state.model.baseline;
  const m = q.metrics;
  $('deviationHint').textContent = `${q.id} · ${q.type === 'key' ? '关键问题' : '基线问题'}`;
  const rows = [
    { label: '音高中位数', value: `${m.pitch} Hz`, delta: m.pitchDeltaPct, unit: '%', max: 25, base: `${b.pitch.median} Hz` },
    { label: '音量中位数', value: `${m.volume} dBFS`, delta: m.volumeDeltaDb, unit: ' dB', max: 5, base: `${b.dbfs.median} dBFS`, invert: true },
    { label: '语速中位数', value: `${m.rate} 音节/秒`, delta: m.rateDeltaPct, unit: '%', max: 25, base: `${b.rate.median}` },
    { label: '笑容均值', value: m.smile.toFixed(3), delta: m.smileDelta, unit: '', max: 0.2, base: b.smile.toFixed(3), digits: 3 },
    { label: '皱眉均值', value: m.browFurrow.toFixed(3), delta: m.browFurrowDelta, unit: '', max: 0.05, base: b.browFurrow.toFixed(3), digits: 3 },
    { label: '嘴部紧张', value: m.mouthTension.toFixed(3), delta: m.mouthTensionDelta, unit: '', max: 0.1, base: b.mouthTension.toFixed(3), digits: 3 },
    { label: '视线偏移', value: m.gazeLateral.toFixed(3), delta: m.gazeDelta, unit: '', max: 0.1, base: b.gazeLateral.toFixed(3), digits: 3 },
    { label: '头部 roll SD', value: `${m.rollStd}°`, delta: m.rollStdDelta, unit: '°', max: 1.2, base: `${b.rollStd}°`, digits: 2 },
    { label: '眨眼频率', value: `${m.blinkRate} 次/分`, delta: m.blinkRateDelta, unit: ' 次/分', max: 12, base: `${b.blinkRate}` , digits: 1 },
    { label: '回答前停顿', value: m.pause ? `${m.pause.dur} s` : '未检出', delta: null, unit: '', max: 1.2, base: '—', barValue: m.pause ? m.pause.dur : 0 },
  ];

  $('deviationList').innerHTML = rows.map((row) => {
    const hasDelta = Number.isFinite(row.delta);
    const magnitude = hasDelta
      ? clamp(Math.abs(row.delta) / row.max, 0, 1)
      : clamp((row.barValue || 0) / row.max, 0, 1);
    const positive = hasDelta && row.delta > 0;
    const text = hasDelta
      ? `${row.delta > 0 ? '+' : ''}${row.digits ? Number(row.delta).toFixed(row.digits) : row.delta}${row.unit}`
      : row.value;
    return `
      <div class="deviation-row">
        <span class="deviation-label">${row.label}</span>
        <span class="deviation-track"><span class="deviation-fill ${positive ? 'is-up' : ''}" style="width:${(magnitude * 100).toFixed(1)}%"></span></span>
        <span class="deviation-value">${text}${hasDelta ? `<small>（${row.value}）</small>` : ''}</span>
      </div>`;
  }).join('');
}

/* ==========================================================================
   渲染：指数区
   ========================================================================== */

function renderIndex() {
  const { overall, questions } = state.model;
  $('overallValue').textContent = String(overall.index);
  $('overallValue').style.color = toneColor(overall.index);
  const levelEl = $('overallLevel');
  levelEl.textContent = overall.level.label;
  levelEl.className = `level-chip ${toneClass(overall.index)}`;

  $('overallParts').innerHTML = overall.parts.map((part) => {
    const ratio = clamp(part.value / part.max, 0, 1);
    return `
      <div class="sub-bar">
        <span class="sub-bar-label">${part.label}</span>
        <span class="sub-bar-track"><span class="sub-bar-fill ${partTone(part.value, part.max)}" style="width:${(ratio * 100).toFixed(1)}%"></span></span>
        <span class="sub-bar-value">${part.value.toFixed(1)}/${part.max}</span>
      </div>`;
  }).join('');

  $('questionScores').innerHTML = questions.map((q) => `
    <article class="q-score-card">
      <div class="q-score-head">
        <span class="q-id">${q.id}</span>
        <span class="q-title">${q.type === 'key' ? '关键问题' : '基线问题'} · ${escapeHtml(q.text)}</span>
        <span class="level-chip ${toneClass(q.score.index)}">${q.score.level.label}</span>
        <span class="q-index" style="color:${toneColor(q.score.index)}">${q.score.index}</span>
      </div>
      <div class="q-score-body">
        <div class="q-parts">
          ${q.score.parts.map((part) => `
            <div class="q-part">
              <span>${part.label}</span>
              <i><b style="width:${(clamp(part.value / part.max, 0, 1) * 100).toFixed(1)}%;background:${partColor(part.value, part.max)}"></b></i>
              <em>${part.value.toFixed(1)} / ${part.max}</em>
            </div>`).join('')}
        </div>
        <ul class="q-explain">
          ${q.score.explanation.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
        </ul>
        <details class="q-detail">
          <summary>由哪些读数构成</summary>
          <div class="q-detail-box">
            ${q.score.detailParts.map((group) => group.items.map((item) => `
              <div class="detail-row">
                <span>${escapeHtml(group.key === 'expr' ? item.label : `${item.label}`)}</span>
                <b>${escapeHtml(String(item.count))} → ${item.points}</b>
              </div>`).join('')).join('')}
          </div>
        </details>
      </div>
    </article>`).join('');
}

/* ==========================================================================
   渲染：时间轴
   ========================================================================== */

function renderTimeline() {
  const model = state.model;
  const duration = model.duration;
  const baselineEnd = model.features.segments.baseline.end;

  const bands = [];
  bands.push(`
    <div class="tl-band is-baseline" style="left:0%;width:${((baselineEnd / duration) * 100).toFixed(2)}%">
      <span class="tl-band-label">BASE</span>
    </div>`);
  model.questions.forEach((q) => {
    const left = (q.start / duration) * 100;
    const width = ((q.end - q.start) / duration) * 100;
    const askWidth = ((q.askEnd - q.askStart) / (q.end - q.start)) * 100;
    bands.push(`
      <div class="tl-band is-${q.score.index >= 60 ? 'high' : q.score.index >= 35 ? 'mid' : 'low'}"
        style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%"
        title="${q.id} 模拟指数 ${q.score.index}（${q.score.level.label}）">
        <span class="tl-band-label">${q.id} ${q.score.index}</span>
        <span class="tl-band is-ask" style="left:0;width:${askWidth.toFixed(1)}%;top:0;height:34px;position:absolute"></span>
      </div>`);
  });
  $('tlBands').innerHTML = bands.join('');

  const markers = [];
  model.events.forEach((event) => {
    markers.push(`
      <button class="tl-micro${event.kind === 'asymmetry' ? ' is-asymmetry' : event.kind === 'suppressed' ? ' is-suppressed' : ''}"
        type="button" style="left:${((event.t / duration) * 100).toFixed(2)}%"
        data-event="${event.id}" data-t="${event.t}"
        aria-label="${event.kindLabel} ${event.au} ${fmt(event.t)}，强度 ${event.intensity}"
        title="${event.kindLabel} · ${event.au} · ${fmt(event.t)}"></button>`);
  });
  model.voiceStress.forEach((point, index) => {
    markers.push(`
      <button class="tl-voice" type="button" style="left:${((point.t / duration) * 100).toFixed(2)}%"
        data-seek="${point.t}" data-voice="${index}"
        aria-label="${point.label} ${fmt(point.t)}：${escapeHtml(point.detail)}"
        title="${point.label} · ${fmt(point.t)} · ${escapeHtml(point.detail)}"></button>`);
  });
  $('tlMarks').innerHTML = markers.join('');

  $('tlBands').querySelectorAll('.tl-band-label').forEach((el) => {
    el.style.pointerEvents = 'none';
  });
}

/* ==========================================================================
   渲染：证据
   ========================================================================== */

function eventQuestionId(event) {
  return event.questionId || null;
}

function renderEvidence(filter) {
  const model = state.model;
  state.evidenceFilter = filter;
  document.querySelectorAll('#evidenceFilter button').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.filter === filter);
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter));
  });
  $('microList').hidden = filter !== 'micro';
  $('actionList').hidden = filter !== 'action';
  $('voiceList').hidden = filter !== 'voice';
  const empty = $('evidenceEmpty');
  empty.hidden = true;

  if (filter === 'micro') {
    const counts = model.microCounts;
    $('evidenceChip').textContent = `微表情 ${counts.micro} · 不对称 ${counts.asymmetry} · 抑制型 ${counts.suppressed}`;
    $('evidenceFilterHint').textContent = `${model.events.length} 条事件 · 按时间排序`;
    if (!model.events.length) {
      empty.hidden = false;
      empty.textContent = '本段素材没有检出满足阈值的微表情 / 不对称 / 抑制型组合。这属于正常的空结果，页面不会用占位事件填充。';
      return;
    }
    $('microList').innerHTML = model.events.map((event) => {
      const url = state.thumbUrls[event.id];
      const qid = eventQuestionId(event);
      return `
        <li>
          <button class="evidence-item" type="button" data-event="${event.id}" data-t="${event.t}" data-q="${qid || ''}"
            aria-label="定位到 ${fmt(event.t)} 的${event.kindLabel}，${event.au} 强度 ${event.intensity}">
            <span class="ev-time">${fmt(event.t)}</span>
            <span class="ev-au">${event.au}<br><small style="color:var(--lie-faint);font-size:9px">${escapeHtml(event.auName)}</small></span>
            <span class="ev-detail">
              <span class="${KIND_CLASS[event.kind]}">${KIND_LABEL[event.kind]}</span>
              ${qid ? `<span class="lie-chip" style="padding:1px 6px;font-size:9px;margin-left:6px">${qid}</span>` : ''}
              <small>${escapeHtml(event.note)}</small>
            </span>
            ${url
    ? `<img class="ev-thumb" src="${url}" alt="${fmt(event.t)} 冻结帧" width="128" height="72" loading="lazy">`
    : '<span class="ev-thumb-ph">抽帧中…</span>'}
            <span class="ev-intensity"><strong>${event.intensity.toFixed(2)}</strong><span>强度 0–1</span></span>
          </button>
        </li>`;
    }).join('');
    bindEvidenceItems($('microList'));
    return;
  }

  if (filter === 'action') {
    const items = model.actions;
    $('evidenceChip').textContent = `微动作 ${items.length} 条（含未越阈值读数）`;
    $('evidenceFilterHint').textContent = 'roll / 视线 / 眨眼 / 嘴部 / 回答前停顿';
    if (!items.length) {
      empty.hidden = false;
      empty.textContent = '没有可用的微动作读数。';
      return;
    }
    $('actionList').innerHTML = items.map((item) => `
      <li>
        <button class="evidence-item" type="button" data-event="" data-t="${item.t}" data-q="${item.questionId}"
          aria-label="定位到 ${fmt(item.t)}，${escapeHtml(item.label)}">
          <span class="ev-time">${fmt(item.t)}</span>
          <span class="ev-au">${item.questionId}<br><small style="color:var(--lie-faint);font-size:9px">${item.kind}</small></span>
          <span class="ev-detail">
            <span class="${item.flagged ? 'kind-chip is-red' : 'kind-chip is-blue'}">${item.flagged ? '越阈值' : '读数'}</span>
            <span style="margin-left:6px">${escapeHtml(item.label)}</span>
            <small>${escapeHtml(item.detail)}</small>
          </span>
          <span class="ev-thumb-ph">${Number.isFinite(item.value) ? item.value : '—'} ${item.unit}</span>
          <span class="ev-intensity"><strong>${Number.isFinite(item.value) ? item.value : '—'}</strong><span>${item.unit}</span></span>
        </button>
      </li>`).join('');
    bindEvidenceItems($('actionList'));
    return;
  }

  const points = model.voiceStress;
  $('evidenceChip').textContent = `声音压力点 ${points.length} 个`;
  $('evidenceFilterHint').textContent = '音高 / 音量 / 语速 / 停顿（100ms 网格）';
  if (!points.length) {
    empty.hidden = false;
    empty.textContent = '没有满足阈值的声音压力点。';
    return;
  }
  $('voiceList').innerHTML = points.map((point) => `
    <li>
      <button class="evidence-item" type="button" data-event="" data-t="${point.t}" data-q="${point.questionId}"
        aria-label="定位到 ${fmt(point.t)}，${escapeHtml(point.label)}">
        <span class="ev-time">${fmt(point.t)}</span>
        <span class="ev-au">${point.questionId}<br><small style="color:var(--lie-faint);font-size:9px">${point.kind}</small></span>
        <span class="ev-detail">
          <span class="kind-chip">${escapeHtml(point.label)}</span>
          <small>${escapeHtml(point.detail)}</small>
        </span>
        <span class="ev-thumb-ph">${point.value} ${point.unit}</span>
        <span class="ev-intensity"><strong>${point.value}</strong><span>${point.unit}</span></span>
      </button>
    </li>`).join('');
  bindEvidenceItems($('voiceList'));
}

function bindEvidenceItems(list) {
  list.querySelectorAll('[data-t]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = Number(btn.dataset.t);
      const qid = btn.dataset.q;
      if (qid) selectQuestion(qid, { seek: false });
      seekTo(t).then(() => {
        updateFrozen(t, true);
        if (btn.dataset.event) {
          const event = state.model.events.find((item) => item.id === btn.dataset.event);
          if (event) showToast(`${fmt(event.t)} ${event.kindLabel}：${event.au} ${event.auName}（强度 ${event.intensity}）`, 'info', 3000);
        }
      });
    });
  });
}

/* ==========================================================================
   渲染：阈值 / 映射 / 报告
   ========================================================================== */

function renderThresholds() {
  const p = MICRO_PARAMS;
  const a = ACTION_PARAMS;
  $('thresholdNote').textContent = [
    `微表情：峰值 ≥ max(${p.peakFloor}, 该 AU 中位数 + ${p.peakOverMedian})，前后各一帧回落到峰值 ${Math.round(p.returnRatio * 100)}% 以下；采样 2 fps，时长按 0.5 秒下限报告。`,
    `不对称：|左−右| ≥ max(${p.asymDiff}, 该 AU 左右差中位数 + ${p.asymOverMedian})，较强一侧 ≥ ${p.asymStrong}。`,
    `抑制型：主动 AU ≥ ${p.suppressedAgonist}，拮抗 AU ≥ ${p.suppressedAntagonist}，且两者都高于各自中位数。`,
    `头部：roll 偏离与基线标准差；低头用外框高/宽比 +${Math.round(a.headDownFlag * 100)}% 近似。视线偏移 +${a.gazeFlagDelta}；嘴部紧张 +${a.mouthFlagDelta}；音高 +${a.pitchFlagPct}%；音量 ${a.volumeFlagDb} dB；语速 ±${a.rateFlagPct}%。`,
    '阈值均为本素材上的工程标定，不是临床或司法标准；出处见 js/interrogation/micro.js 与 actions.js 的文件头注释。',
  ].join(' ');

  $('auTableBody').innerHTML = AU_TABLE_ROWS.map((row) => `
    <tr>
      <td>${row.code}</td>
      <td>${row.name}<br><span style="color:var(--lie-faint);font-size:9px">${row.en}</span></td>
      <td>${row.mode === 'max' ? 'max' : '加权和'}</td>
      <td>${escapeHtml(row.formula)}</td>
    </tr>`).join('');

  $('limitList').innerHTML = [
    ...MICRO_LIMITS,
    '咬颊（cheekSuck）不在 52 个 blendshape 内，嘴部紧张用唇压紧 + 唇收拢 + 颊部鼓起代替。',
    '迟疑词统计不可用：interrogation.segments.json 没有逐字回答脚本或转写，本页不编造台词。',
    '所有 0–100 指数都是规则模拟，不代表真实说谎概率；页面固定显示「需复核」。',
  ].map((text) => `<li>${escapeHtml(text)}</li>`).join('');
}

function buildReportData() {
  const model = state.model;
  return {
    generatedAt: new Date().toISOString(),
    demo: true,
    disclaimer: DEMO_TEXT.banner,
    usage: DEMO_TEXT.usage,
    scoreNote: DEMO_TEXT.scoreNote,
    case: { ...CASE_CARD, caseId: model.caseId },
    subject: { ...SUBJECT_CARD },
    source: {
      face: model.faceMeta,
      audio: model.audioMeta,
      segments: 'assets/features/interrogation.segments.json',
      video: 'assets/interrogation.mp4',
    },
    baseline: model.baseline,
    index: { overall: model.overall.index, level: model.overall.level.label, needsReview: true, parts: model.overall.parts },
    microCounts: model.microCounts,
    questions: model.questions.map((q) => ({
      id: q.id,
      type: q.type,
      text: q.text,
      truth: q.truth,
      ask: { start: q.askStart, end: q.askEnd },
      answer: { start: q.answerStart, end: q.answerEnd },
      metrics: q.metrics,
      score: {
        index: q.score.index,
        level: q.score.level.label,
        needsReview: true,
        parts: q.score.parts,
        detailParts: q.score.detailParts,
        explanation: q.score.explanation,
      },
      counts: q.counts,
      events: q.events,
      actions: q.actions,
      voiceStress: q.voiceStress,
    })),
    events: model.events,
    voiceStress: model.voiceStress,
    hesitation: model.hesitation,
    params: model.params,
    limits: model.limits,
  };
}

function renderReport() {
  const model = state.model;
  const data = buildReportData();
  const generated = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(new Date());

  const questionRows = model.questions.map((q) => `
    <tr>
      <td class="mono">${q.id}</td>
      <td>${q.type === 'key' ? '关键' : '基线'}</td>
      <td>${escapeHtml(q.text)}</td>
      <td class="mono">${q.score.index}</td>
      <td>${q.score.level.label} · 需复核</td>
      <td class="mono">${q.counts.micro} / ${q.counts.asymmetry} / ${q.counts.suppressed}</td>
      <td class="mono">${q.metrics.pitchDeltaPct >= 0 ? '+' : ''}${q.metrics.pitchDeltaPct}%</td>
      <td class="mono">${q.metrics.volumeDeltaDb >= 0 ? '+' : ''}${q.metrics.volumeDeltaDb} dB</td>
      <td class="mono">${q.metrics.rateDeltaPct >= 0 ? '+' : ''}${q.metrics.rateDeltaPct}%</td>
    </tr>`).join('');

  const evidenceBlocks = model.questions.map((q) => {
    const list = q.events.length
      ? `<ul class="report-events">${q.events.map((e) => `<li>${state.thumbUrls[e.id] ? `<img class="report-thumb" src="${state.thumbUrls[e.id]}" alt="${fmt(e.t)} 证据帧" width="96" height="54">` : ''}<b>${fmt(e.t)}</b> ${e.kindLabel} · ${e.au} ${escapeHtml(e.auName)} · 强度 ${e.intensity}</li>`).join('')}</ul>`
      : '<p style="font-size:10px;color:#52655c">该回答段未检出满足阈值的事件。</p>';
    return `<div class="report-block">
      <h4>${q.id} 证据（${q.counts.micro} 微表情 / ${q.counts.asymmetry} 不对称 / ${q.counts.suppressed} 抑制型）</h4>
      ${list}
    </div>`;
  }).join('');

  $('reportPanel').innerHTML = `
    <div class="report-doc-head">
      <div>
        <h3>微表情测谎模拟报告</h3>
        <p>案件 ${model.caseId} · 被测者 ${escapeHtml(SUBJECT_CARD.name)} · 生成于 ${generated}</p>
      </div>
      <span class="report-badge">虚构演示 · 不构成真实判断</span>
    </div>

    <div class="report-grid">
      <div class="report-block">
        <h4>被测者</h4>
        <dl class="report-kv">
          <dt>姓名</dt><dd>${escapeHtml(SUBJECT_CARD.name)}</dd>
          <dt>角色</dt><dd>${escapeHtml(SUBJECT_CARD.role)}</dd>
          <dt>入职时长</dt><dd>${escapeHtml(SUBJECT_CARD.tenure)}</dd>
          <dt>说明</dt><dd>${escapeHtml(SUBJECT_CARD.note)}</dd>
        </dl>
      </div>
      <div class="report-block">
        <h4>案件与素材</h4>
        <dl class="report-kv">
          <dt>案件编号</dt><dd>${escapeHtml(model.caseId)}（虚拟）</dd>
          <dt>案情</dt><dd>${escapeHtml(CASE_CARD.title)}</dd>
          <dt>素材</dt><dd>interrogation.mp4 · 84s · 1280×720</dd>
          <dt>特征</dt><dd>${model.faceMeta.frames} 帧 / 检出 ${model.faceMeta.detected}（${Math.round(model.faceMeta.detectionRate * 100)}%）；${model.faceMeta.landmarkCount} 关键点 / ${model.faceMeta.blendshapeCount} blendshape</dd>
        </dl>
      </div>
    </div>

    <div class="report-overall">
      <strong style="color:${model.overall.index >= 60 ? '#b3262b' : model.overall.index >= 35 ? '#8a5a05' : '#1c5c46'}">${model.overall.index}</strong>
      <div class="ro-meta">
        <b>综合模拟指数 · ${model.overall.level.label} · 需复核</b>
        <p>${model.overall.parts.map((p) => `${p.label} ${p.value.toFixed(1)}/25`).join(' · ')}</p>
        <p>模拟指数，不代表真实说谎概率。</p>
      </div>
    </div>

    <div class="report-block" style="margin-top:16px">
      <h4>问题表（微 / 不对称 / 抑制 为事件数）</h4>
      <div class="table-scroll">
        <table class="report-table">
          <thead><tr>
            <th scope="col">问题</th><th scope="col">类型</th><th scope="col">提问</th>
            <th scope="col">指数</th><th scope="col">等级</th><th scope="col">微/不对/抑制</th>
            <th scope="col">音高Δ</th><th scope="col">音量Δ</th><th scope="col">语速Δ</th>
          </tr></thead>
          <tbody>${questionRows}</tbody>
        </table>
      </div>
    </div>

    <div class="report-grid">
      <div class="report-block">
        <h4>基线读数</h4>
        <dl class="report-kv">
          <dt>笑容均值</dt><dd>${model.baseline.smile.toFixed(3)}（AU12）</dd>
          <dt>眉部活动</dt><dd>${model.baseline.browRaise.toFixed(3)}（AU1/AU2）</dd>
          <dt>皱眉均值</dt><dd>${model.baseline.browFurrow.toFixed(3)}（AU4）</dd>
          <dt>嘴部紧张</dt><dd>${model.baseline.mouthTension.toFixed(3)}</dd>
          <dt>眨眼频率</dt><dd>${model.baseline.blinkRate.toFixed(1)} 次/分（检出 ${model.baseline.blinkCount} 次）</dd>
          <dt>头部 roll SD</dt><dd>${model.baseline.rollStd}°</dd>
          <dt>音高中位数</dt><dd>${model.baseline.pitch.median} Hz</dd>
          <dt>音量中位数</dt><dd>${model.baseline.dbfs.median} dBFS</dd>
          <dt>语速中位数</dt><dd>${model.baseline.rate.median} 音节/秒</dd>
        </dl>
      </div>
      <div class="report-block">
        <h4>数据与限制</h4>
        <ul class="report-events">
          <li>面部：MediaPipe Face Landmarker，2 fps，${model.faceMeta.frames} 帧，${model.faceMeta.landmarkCount} 关键点 / ${model.faceMeta.blendshapeCount} blendshape。</li>
          <li>声音：16kHz 单声道，100ms 网格（${model.audioMeta.samples} 点），静音段 ${model.audioMeta.silences} 段。</li>
          <li>微表情采样分辨率 0.5 秒，短于 0.5 秒的动作只能以单帧尖峰呈现。</li>
          <li>迟疑词不可用：segments.json 未提供逐字回答脚本或转写，未做统计。</li>
          <li>${escapeHtml(model.hesitation.reason)}</li>
        </ul>
      </div>
    </div>

    <div class="report-grid" style="margin-top:14px">
      ${evidenceBlocks}
    </div>

    <div class="report-disclaimer">
      <strong>免责声明</strong>
      本报告为虚构演示，不构成真实判断：案件、人物与问答均为合成内容；0–100 指数由固定规则从面部 blendshape 与声学特征折算而来，是模拟值，不代表真实说谎概率，也不构成对任何人的评价。面部动作与语音特征会受镜头、光线、遮挡、剪辑、语言与个体差异影响，单一或组合信号都不足以证明内心状态。请勿用于真实审讯、招聘、保险、司法、内容审核等会对个人产生实质影响的场景。
    </div>

    <div class="report-foot">
      <span>数据：assets/features/interrogation.{face,audio,segments}.json</span>
      <span>${escapeHtml(DEMO_TEXT.usage)}</span>
    </div>`;

  window.__lieReport = data;
}

/* ==========================================================================
   视频 / 播放 / 定位
   ========================================================================== */

function waitVideoReady(el) {
  return new Promise((resolve) => {
    if (el.readyState >= 2 && el.duration) return resolve();
    const done = () => resolve();
    el.addEventListener('loadeddata', done, { once: true });
    el.addEventListener('error', done, { once: true });
    window.setTimeout(done, 8000);
  });
}

function seekMedia(el, t) {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min((el.duration || 84) - 0.04, t));
    if (Math.abs(el.currentTime - target) < 0.03 && el.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      el.removeEventListener('seeked', done);
      resolve();
    };
    el.addEventListener('seeked', done);
    el.currentTime = target;
    window.setTimeout(done, 1400);
  });
}

async function seekTo(t) {
  const target = clamp(t, 0, state.model.duration - 0.05);
  state.current = target;
  await seekMedia(video, target);
  video.pause();
  updatePlayLabel(false);
  updateTime(target, { fromSeek: true });
  state.composer?.draw(target);
  return target;
}

function updateTime(t, { fromSeek = false } = {}) {
  const model = state.model;
  if (!model) return;
  state.current = t;
  $('timeReadout').textContent = `${fmt(t)} / ${fmt(model.duration)}`;
  const range = $('seekRange');
  if (document.activeElement !== range || fromSeek) range.value = String(t);
  range.setAttribute('aria-valuetext', fmt(t));
  $('tlPlayhead').style.left = `${clamp((t / model.duration) * 100, 0, 100)}%`;

  const frame = sampleFrame(model.features.series, t);
  $('stageFrameChip').textContent = frame
    ? `帧 ${frame.index + 1}/${model.faceMeta.frames} · ${fmt(t)} · ${frame.present ? '已检出' : '未检出'}`
    : `${model.faceMeta.frames} 帧 / 2 fps`;

  updateAUOverlay(frame);
  updateFrozen(t);

  const q = model.questions.find((item) => t >= item.start && t <= item.end);
  if (q && !video.paused && q.id !== state.selectedId) {
    selectQuestion(q.id, { seek: false });
  }

  const now = performance.now();
  if (state.composer && now - state.previewAt > 380) {
    state.previewAt = now;
    state.composer.draw(t);
  }
}

function updateAUOverlay(frame) {
  if (!frame) {
    $('auOverlay').innerHTML = '<span class="au-tag is-quiet">无面部读数</span>';
    return;
  }
  const top = Object.entries(frame.values)
    .filter(([code]) => code !== 'AU45')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  $('auOverlay').innerHTML = top.map(([code, value]) => {
    const def = AU_BY_CODE[code];
    return `<span class="au-tag${value >= 0.5 ? ' is-hot' : ''}" title="${code} ${def?.name || ''}">
      <b>${code}</b>${value.toFixed(2)}<span style="color:var(--lie-faint)">${escapeHtml(def?.name || '')}</span>
    </span>`;
  }).join('');
}

function updateFrozen(t, force = false) {
  const model = state.model;
  let hit = null;
  model.events.forEach((event) => {
    if (event.t <= t + 0.05 && (!hit || event.t > hit.t)) hit = event;
  });
  if (!hit || (!force && t - hit.t > 2.2)) {
    $('frozenPanel').hidden = true;
    return;
  }
  const url = state.thumbUrls[hit.id];
  const img = $('frozenImg');
  if (url && img.src !== url) img.src = url;
  $('frozenTime').textContent = fmt(hit.t);
  $('frozenAu').textContent = `${hit.au} ${hit.intensity.toFixed(2)}`;
  $('frozenPanel').hidden = false;
}

function updatePlayLabel(playing) {
  $('playLabel').textContent = playing ? '暂停' : '播放';
  $('playBtn').setAttribute('aria-label', playing ? '暂停视频' : '播放视频');
}

function loop() {
  if (!video.paused && state.ready) {
    const now = performance.now();
    if (now - state.lastTick > 180) {
      state.lastTick = now;
      updateTime(video.currentTime);
    }
  }
  requestAnimationFrame(loop);
}

function setRate(rate) {
  state.rate = rate;
  video.playbackRate = rate;
  $('rateNormal').classList.toggle('is-active', rate === 1);
  $('rateSlow').classList.toggle('is-active', rate === 0.25);
  $('rateNormal').setAttribute('aria-pressed', String(rate === 1));
  $('rateSlow').setAttribute('aria-pressed', String(rate === 0.25));
  $('tlSlowBtn').classList.toggle('is-active', rate === 0.25);
  $('tlSlowBtn').setAttribute('aria-pressed', String(rate === 0.25));
  $('tlSlowBtn').textContent = rate === 0.25 ? '恢复 1×' : '0.25× 慢放';
  $('tlRateReadout').textContent = `播放速度 ${rate}×`;
}

/* ==========================================================================
   抽帧：冻结帧缩略图
   ========================================================================== */

/* 等待一帧真正被呈现（暂停状态下的 seek 有时会先回调 seeked、后解码） */
function waitFrame(el) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    if (typeof el.requestVideoFrameCallback === 'function') {
      const id = el.requestVideoFrameCallback(() => finish());
      window.setTimeout(() => {
        el.cancelVideoFrameCallback?.(id);
        finish();
      }, 260);
    } else {
      requestAnimationFrame(() => requestAnimationFrame(finish));
    }
    window.setTimeout(finish, 420);
  });
}

function canvasIsDark(ctx, w, h) {
  const data = ctx.getImageData(Math.floor(w / 2) - 2, Math.floor(h / 2) - 2, 4, 4).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
  return sum < 60;
}

async function buildThumbnails() {
  const model = state.model;
  if (!model.events.length) return;
  await waitVideoReady(thumbVideo);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const paint = (event) => {
    const frame = sampleFrame(model.features.series, event.t);
    const box = frame?.box;
    ctx.fillStyle = '#030b09';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    try {
      if (box) {
        // 以面部框为中心取 16:9 特写
        const vw = thumbVideo.videoWidth || 1280;
        const vh = thumbVideo.videoHeight || 720;
        const cx = (box.x + box.w / 2) * vw;
        const cy = (box.y + box.h / 2) * vh;
        let cw = box.w * vw * 1.55;
        let ch = (cw * 9) / 16;
        if (ch > box.h * vh * 1.35) {
          ch = box.h * vh * 1.35;
          cw = (ch * 16) / 9;
        }
        const sx = clamp(cx - cw / 2, 0, vw - cw);
        const sy = clamp(cy - ch / 2, 0, vh - ch);
        ctx.drawImage(thumbVideo, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);
      } else {
        ctx.drawImage(thumbVideo, 0, 0, canvas.width, canvas.height);
      }
    } catch {
      ctx.fillStyle = '#06110e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.fillStyle = 'rgba(3, 11, 9, 0.72)';
    ctx.fillRect(0, 150, 320, 30);
    ctx.fillStyle = '#ffd77a';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText(`${event.au}  ${fmt(event.t)}  ${event.intensity.toFixed(2)}`, 8, 169);
  };

  for (let i = 0; i < model.events.length; i += 1) {
    const event = model.events[i];
    // eslint-disable-next-line no-await-in-loop
    await seekMedia(thumbVideo, event.t);
    // eslint-disable-next-line no-await-in-loop
    await waitFrame(thumbVideo);
    paint(event);
    // 解码未完成时会抽到黑帧：轻微偏移后重试一次
    if (canvasIsDark(ctx, canvas.width, canvas.height)) {
      // eslint-disable-next-line no-await-in-loop
      await seekMedia(thumbVideo, Math.min(model.duration - 0.1, event.t + 0.12));
      // eslint-disable-next-line no-await-in-loop
      await waitFrame(thumbVideo);
      paint(event);
    }

    const url = canvas.toDataURL('image/jpeg', 0.72);
    state.thumbUrls[event.id] = url;
    const img = new Image();
    img.src = url;
    // eslint-disable-next-line no-await-in-loop
    await img.decode().catch(() => {});
    state.thumbs[event.id] = img;

    if (i === 0) renderEvidence(state.evidenceFilter);
  }
  renderEvidence(state.evidenceFilter);
  updateFrozen(state.current);
  // 缩略图就绪后重绘报告，让报告里的证据帧使用真实抽帧
  renderReport();
}

/* ==========================================================================
   解说字幕（成片用）
   ========================================================================== */

function buildNarration(model) {
  const lines = [];
  const b = model.baseline;
  lines.push({
    start: 0,
    text: `基线段 00:00.00–00:22.00：中位基频 ${b.pitch.median}Hz，音量 ${b.dbfs.median}dBFS，笑容均值 ${b.smile.toFixed(2)}，头部 roll 标准差 ${b.rollStd}°。`,
  });
  model.questions.forEach((q) => {
    lines.push({ start: q.askStart, text: `${q.id} ${q.type === 'key' ? '关键问题' : '基线问题'}：${q.text}` });
    lines.push({
      start: q.answerStart + 0.2,
      text: `回答段检出微表情 ${q.counts.micro} / 不对称 ${q.counts.asymmetry} / 抑制型 ${q.counts.suppressed}；模拟指数 ${q.score.index}（${q.score.level.label}），需复核。`,
    });
    q.events.slice(0, 2).forEach((event) => {
      lines.push({
        start: event.t,
        text: `${fmt(event.t)} ${event.kindLabel}：${event.au} ${event.auName}，强度 ${event.intensity.toFixed(2)}（采样 0.5 秒）。`,
      });
    });
  });
  lines.push({
    start: model.duration - 4,
    text: '以上读数只描述画面与声音，模拟指数不代表真实说谎概率；本片为虚构演示。',
  });
  return lines.sort((a, b2) => a.start - b2.start);
}

/* ==========================================================================
   事件绑定
   ========================================================================== */

function bindEvents() {
  $('playBtn').addEventListener('click', async () => {
    if (video.paused) {
      try {
        await video.play();
        updatePlayLabel(true);
      } catch (error) {
        showToast(`无法播放：${error.message}`, 'warning');
      }
    } else {
      video.pause();
      updatePlayLabel(false);
    }
  });

  video.addEventListener('play', () => updatePlayLabel(true));
  video.addEventListener('pause', () => updatePlayLabel(false));
  video.addEventListener('seeked', () => {
    updateTime(video.currentTime, { fromSeek: true });
    if (video.paused) state.composer?.draw(video.currentTime);
  });
  video.addEventListener('timeupdate', () => {
    if (video.paused) return;
    updateTime(video.currentTime);
  });
  video.addEventListener('ended', () => {
    updatePlayLabel(false);
    setRate(1);
  });

  $('seekRange').addEventListener('input', (event) => {
    video.pause();
    updatePlayLabel(false);
    const t = Number(event.target.value);
    video.currentTime = t;
    updateTime(t, { fromSeek: true });
  });
  $('seekRange').addEventListener('change', () => {
    state.composer?.draw(Number($('seekRange').value) || 0);
  });

  $('rateNormal').addEventListener('click', () => { setRate(1); showToast('已恢复正常速度 1×', 'info', 1800); });
  $('rateSlow').addEventListener('click', () => { setRate(0.25); showToast('已切换 0.25× 慢放', 'info', 1800); });
  $('tlSlowBtn').addEventListener('click', () => {
    const next = state.rate === 0.25 ? 1 : 0.25;
    setRate(next);
    showToast(next === 0.25 ? '已切换 0.25× 慢放' : '已恢复正常速度 1×', 'info', 1800);
  });

  $('tlTrack').addEventListener('click', (event) => {
    if (event.target.closest('[data-event],[data-seek]')) return;
    const rect = $('tlTrack').getBoundingClientRect();
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    seekTo(ratio * state.model.duration);
  });

  $('tlMarks').addEventListener('click', (event) => {
    const hit = event.target.closest('[data-event],[data-seek]');
    if (!hit) return;
    event.stopPropagation();
    const t = hit.dataset.event
      ? (state.model.events.find((item) => item.id === hit.dataset.event)?.t ?? 0)
      : Number(hit.dataset.seek);
    seekTo(t);
  });

  document.querySelectorAll('#evidenceFilter button').forEach((btn) => {
    btn.addEventListener('click', () => renderEvidence(btn.dataset.filter));
  });

  $('downloadJson').addEventListener('click', () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    downloadFile(
      `interrogation-report-${stamp}.json`,
      JSON.stringify(buildReportData(), null, 2),
      'application/json;charset=utf-8',
    );
    showToast('报告 JSON 已开始下载', 'success');
  });
  $('printReport').addEventListener('click', () => {
    window.print();
  });

  window.addEventListener('beforeunload', (event) => {
    if (state.recording) {
      event.preventDefault();
      event.returnValue = '正在导出成片，离开会中断录制。';
    }
    if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
  });
}

/* ==========================================================================
   成片导出
   ========================================================================== */

function setupFilm() {
  const support = detectRecordingSupport();
  state.support = support;
  const tag = $('filmSupport');
  if (support.ok) {
    tag.textContent = support.mp4 ? 'MP4 · H.264' : 'WebM · VP9';
    $('filmLead').textContent = support.mp4
      ? '当前浏览器支持 MP4（H.264 + AAC/Opus）录制，点击开始导出。录制会从 00:00 真实播放一遍素材。'
      : '当前浏览器不支持 MP4，将导出 WebM（VP9 + Opus）；画面与音轨规格不变。';
    $('filmStart').disabled = false;
  } else {
    tag.textContent = '不可录制';
    $('filmStart').disabled = true;
    $('filmStart').hidden = true;
    $('filmFallback').hidden = false;
    $('filmLead').textContent = `${support.reason} 已启用降级路线：导出关键帧 PNG + 报告 JSON（无音轨）。`;
  }

  $('filmStart').addEventListener('click', startFilmExport);
  $('filmCancel').addEventListener('click', () => state.abort?.abort());
  $('filmFallback').addEventListener('click', () => exportFallback());
}

function setFilmLocked(locked) {
  state.recording = locked;
  $('filmStart').disabled = locked;
  $('filmFallback').disabled = locked;
  $('playBtn').disabled = locked;
  $('rateNormal').disabled = locked;
  $('rateSlow').disabled = locked;
  $('tlSlowBtn').disabled = locked;
  $('seekRange').disabled = locked;
}

function setFilmProgress(percent, stage) {
  $('filmProgressFill').style.width = `${percent}%`;
  $('filmProgressBar').setAttribute('aria-valuenow', String(percent));
  $('filmPercent').textContent = `${percent}%`;
  $('filmStage').textContent = stage;
}

async function startFilmExport() {
  if (state.recording || !state.support?.ok) return;
  video.pause();
  setRate(1);
  $('filmError').hidden = true;
  $('filmResult').hidden = true;
  $('filmProgress').hidden = false;
  $('filmStart').hidden = true;
  $('filmCancel').hidden = false;
  setFilmProgress(0, '准备录制');
  setFilmLocked(true);

  state.abort = new AbortController();
  const startedAt = Date.now();

  try {
    const result = await recordFilm({
      canvas: filmCanvas,
      video,
      composer: state.composer,
      closingSec: INTERROGATION_FILM.closing,
      signal: state.abort.signal,
      onProgress: ({ percent, stage }) => setFilmProgress(percent, stage),
    });

    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const filename = `interrogation-demo-${stamp}.${result.format}`;
    if (state.filmUrl) URL.revokeObjectURL(state.filmUrl);
    state.filmUrl = URL.createObjectURL(result.blob);

    const download = $('filmDownload');
    download.href = state.filmUrl;
    download.download = filename;
    download.textContent = `下载成片（${result.format.toUpperCase()}）`;

    const mime = result.mime || '';
    const audioCodec = /opus/i.test(mime) ? 'Opus' : (/mp4a/i.test(mime) ? 'AAC' : '未知');
    const videoCodec = /vp9/i.test(mime) ? 'VP9' : (/vp8/i.test(mime) ? 'VP8' : 'H.264');
    $('filmResultMeta').innerHTML = [
      ['文件', escapeHtml(filename)],
      ['格式', `${result.format.toUpperCase()} · ${videoCodec} + ${audioCodec}`],
      ['画面', '1920×1080 · 目标 30fps（浏览器实际采集可能低于此值）'],
      ['时长', `${result.total.toFixed(1)} 秒（片段 ${result.duration.toFixed(1)}s + 免责页 ${INTERROGATION_FILM.closing}s）`],
      ['音轨', result.hasAudio ? `${audioCodec} 128kbps（样片原声）` : '未附加音轨'],
      ['大小', formatBytes(result.blob.size)],
      ['耗时', `${((Date.now() - startedAt) / 1000).toFixed(1)} 秒`],
    ].map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');

    $('filmProgress').hidden = true;
    $('filmResult').hidden = false;
    $('filmStart').hidden = false;
    $('filmStart').disabled = false;
    $('filmCancel').hidden = true;
    // 录制结束画面停在片尾页，这里把预览与播放头复位到开头
    await seekMedia(video, 0).catch(() => {});
    updateTime(0, { fromSeek: true });
    state.composer.draw(0);
    showToast(`成片已生成：${result.format.toUpperCase()}${result.hasAudio ? '（含音轨）' : '（无音轨）'}`, result.hasAudio ? 'success' : 'warning');
    if (!result.hasAudio) {
      $('filmError').hidden = false;
      $('filmError').textContent = '成片未包含音轨：当前浏览器禁止捕获媒体元素音频，可尝试使用 Chrome / Edge 重新导出，或改用降级导出。';
    }
    updatePlayLabel(false);
  } catch (error) {
    if (error?.name === 'AbortError') {
      setFilmProgress(0, '已取消');
      $('filmProgress').hidden = true;
      showToast('已取消导出', 'info');
      $('filmStart').hidden = false;
      $('filmStart').disabled = false;
      $('filmCancel').hidden = true;
      return;
    }
    console.error(error);
    $('filmProgress').hidden = true;
    $('filmError').hidden = false;
    $('filmError').textContent = `导出失败：${error.message} 可重试，或使用下方「导出分镜 PNG + 报告 JSON」。`;
    $('filmStart').hidden = false;
    $('filmStart').disabled = false;
    $('filmCancel').hidden = true;
    $('filmFallback').hidden = false;
    showToast('成片导出失败', 'error', 5000);
  } finally {
    setFilmLocked(false);
    state.abort = null;
    setRate(1);
  }
}

async function exportFallback(reason) {
  if (state.recording) return;
  video.pause();
  setFilmLocked(true);
  $('filmError').hidden = true;
  $('filmProgress').hidden = false;
  setFilmProgress(0, '渲染分镜帧');

  try {
    const model = state.model;
    const times = [...new Set([
      0,
      model.features.segments.baseline.end - 1,
      ...model.questions.map((q) => q.answerStart + 2.5),
      ...model.questions.map((q) => q.answerEnd - 1),
      ...model.evidence.slice(0, 3).map((event) => event.t),
    ].map((t) => Math.round(clamp(t, 0, model.duration - 0.1) * 100) / 100))].sort((a, b) => a - b);

    const frames = [];
    for (let i = 0; i < times.length; i += 1) {
      const t = times[i];
      // eslint-disable-next-line no-await-in-loop
      await seekMedia(video, t);
      state.composer.draw(t);
      // eslint-disable-next-line no-await-in-loop
      const blob = await new Promise((resolve) => filmCanvas.toBlob(resolve, 'image/png'));
      if (blob) {
        frames.push({
          name: `frames/${String(i + 1).padStart(2, '0')}-${fmt(t).replace(/[:.]/g, '')}.png`,
          data: new Uint8Array(await blob.arrayBuffer()),
        });
      }
      setFilmProgress(Math.round(((i + 1) / (times.length + 1)) * 100), `渲染分镜帧 ${i + 1}/${times.length}`);
    }

    state.composer.draw(model.duration, { closing: true });
    const closingBlob = await new Promise((resolve) => filmCanvas.toBlob(resolve, 'image/png'));
    if (closingBlob) {
      frames.push({ name: 'frames/99-closing.png', data: new Uint8Array(await closingBlob.arrayBuffer()) });
    }

    const report = JSON.stringify(buildReportData(), null, 2);
    const readme = [
      '微表情测谎模拟器 · 分镜包（降级导出）',
      '',
      `案件：${model.caseId}（虚构）`,
      `时长：${model.duration.toFixed(1)} 秒 + 会话内片尾免责页`,
      `规格：1920×1080 · ${frames.length} 张 PNG（无音轨）`,
      '',
      `降级原因：${reason || state.support?.reason || '浏览器不支持录制'}`,
      '',
      '说明：本包不含视频与音频，仅含关键帧与报告；如需成片请在支持 MediaRecorder 的',
      'Chromium 浏览器中重新导出，或把 frames/ 序列与 interrogation.mp4 原声导入剪辑软件合成。',
      '',
      '虚构演示，不构成真实判断；模拟指数不代表真实说谎概率。',
    ].join('\n');

    const zip = buildZip([
      ...frames,
      { name: 'report.json', data: new TextEncoder().encode(report) },
      { name: 'README.txt', data: new TextEncoder().encode(readme) },
    ]);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const url = URL.createObjectURL(zip);
    const link = document.createElement('a');
    link.href = url;
    link.download = `interrogation-storyboard-${stamp}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);

    setFilmProgress(100, `分镜包已生成：${frames.length} 张 PNG + 报告 JSON`);
    showToast('分镜包已开始下载', 'success');
    window.setTimeout(() => { $('filmProgress').hidden = true; }, 1800);
  } catch (error) {
    console.error(error);
    $('filmProgress').hidden = true;
    $('filmError').hidden = false;
    $('filmError').textContent = `分镜包生成失败：${error.message}`;
  } finally {
    setFilmLocked(false);
    state.composer?.draw(state.current);
  }
}

/* ==========================================================================
   状态
   ========================================================================== */
