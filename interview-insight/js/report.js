/* ==========================================================================
   分析报告
   报告渲染 / 时间轴快照 / 打印 / 自包含 HTML / JSON / CSV 导出
   ========================================================================== */

import {
  METRICS, CAVEATS, PIPELINE, DEMO_DISCLAIMER, formatTime,
} from './data.js';
import {
  mountChrome, icon, escapeHtml, fmtDateTime, downloadFile, showToast,
} from './common.js';
import { getReport, getAnalysis, latestSummary } from './store.js';
import { getFeatures } from './db.js';
import { DISCLAIMER_FULL, DISCLAIMER_SHORT, FACE_SOURCE_LABELS } from './pipeline/constants.js';

mountChrome('report');

const params = new URLSearchParams(window.location.search);
const reportId = params.get('id');
const report = reportId ? getReport(reportId) : null;

const reportDoc = document.getElementById('reportDoc');
const reportEmpty = document.getElementById('reportEmpty');
const reportMeta = document.getElementById('reportMeta');
const printBtn = document.getElementById('printBtn');
const downloadHtmlBtn = document.getElementById('downloadHtmlBtn');
const downloadJsonBtn = document.getElementById('downloadJsonBtn');
const downloadCsvBtn = document.getElementById('downloadCsvBtn');
const backToAnalysis = document.getElementById('backToAnalysis');

let analysis = null;
let features = null;
const now = new Date().toISOString();
const generatedAt = report?.createdAt || now;
const options = report?.options || { curves: true, markers: true, method: true };

boot();

async function boot() {
  if (reportId) {
    analysis = await getAnalysis(report?.analysisId);
  } else {
    const latest = latestSummary();
    analysis = latest ? await getAnalysis(latest.id) : null;
  }
  if (!analysis) {
    reportDoc.hidden = true;
    reportEmpty.hidden = false;
    reportMeta.textContent = '未找到报告数据';
    [printBtn, downloadHtmlBtn, downloadJsonBtn, downloadCsvBtn].forEach((btn) => {
      btn.disabled = true;
    });
    return;
  }
  if (analysis.mode === 'upload') {
    features = await getFeatures(analysis.id);
  }
  renderReport();
  bindActions();
}

/* ==========================================================================
   Render
   ========================================================================== */

function renderReport() {
  const a = analysis;
  const id = report?.id || `rp-demo-${a.id}`;
  const prev = new URLSearchParams({ clip: a.clipId, view: 'result', id: a.id });
  backToAnalysis.href = `analysis.html?${prev.toString()}`;

  document.title = `${a.clipTitle} · 分析报告`;
  reportMeta.innerHTML = `${icon('file-text')}报告 ${escapeHtml(id)} · 生成于 ${fmtDateTime(generatedAt)}`;
  reportDoc.setAttribute('aria-busy', 'false');

  const circumference = 2 * Math.PI * 56;
  const offset = circumference * (1 - a.overall / 100);
  const compute = a.compute || {};

  reportDoc.innerHTML = `
    <header class="report-cover">
      <div class="cover-eyebrow">Interview rhythm report · ${escapeHtml(a.mode === 'upload' ? '本地上传 · 真实计算 + Mock 解读' : '合成样片 · 虚构人物 + 合成音轨')}</div>
      <h1>${escapeHtml(a.clipTitle)}</h1>
      <p class="cover-lead">${escapeHtml(a.disclaimer || DEMO_DISCLAIMER)}</p>
      <div class="report-stamp">
        <strong>技术演示</strong>
        描述性分析<br>不构成事实判断
      </div>
      <div class="cover-meta">
        <div class="cover-meta-item"><span>素材时长</span><strong>${formatTime(a.duration)}</strong></div>
        <div class="cover-meta-item"><span>受访者 / 说话人</span><strong>${escapeHtml(a.guest)}</strong></div>
        <div class="cover-meta-item"><span>分析时间</span><strong>${fmtDateTime(a.createdAt)}</strong></div>
        <div class="cover-meta-item"><span>表达波动</span><strong>${a.overall} · ${escapeHtml(a.band.label)}</strong></div>
      </div>
    </header>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">01</span>
        <h2>分析摘要</h2>
        <span class="head-note">描述性统计 · 非结论</span>
      </div>
      <div class="report-summary">
        <div>
          <div class="report-score">
            <div class="report-gauge" data-band="${a.band.key}">
              <svg viewBox="0 0 132 132" role="img" aria-label="表达波动指数 ${a.overall}，${escapeHtml(a.band.label)}">
                <circle class="track" cx="66" cy="66" r="56" fill="none" stroke-width="7"/>
                <circle class="fill" cx="66" cy="66" r="56" fill="none" stroke-width="7"
                  stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
                  transform="rotate(-90 66 66)"/>
              </svg>
              <div class="report-gauge-center"><strong>${a.overall}</strong><span>0–100</span></div>
            </div>
            <div class="report-score-copy">
              <strong>${escapeHtml(a.band.label)}</strong>
              <span>${escapeHtml(a.band.note)}</span>
            </div>
          </div>
          <div class="report-kpis">
            <div class="report-kpi"><span>均值</span><strong>${a.stats.mean}</strong></div>
            <div class="report-kpi"><span>峰值</span><strong>${a.stats.peak} @ ${formatTime(a.stats.peakAt)}</strong></div>
            <div class="report-kpi"><span>高波动时长</span><strong>${formatTime(a.stats.highDuration)} · ${a.stats.highRatio}%</strong></div>
          </div>
        </div>
        <div class="report-dims">
          ${dimensionRow('face', a.dimensions.face)}
          ${dimensionRow('voice', a.dimensions.voice)}
          ${dimensionRow('rhythm', a.dimensions.rhythm)}
          <p class="report-dim-note">三项构成仅用于解释指数来源，不参与真伪判断。信号完整度 ${a.signalIntegrity}%（采样质量，不代表表述真实性）。</p>
        </div>
      </div>
      <p class="report-summary-text">${escapeHtml(a.summary)}</p>
    </section>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">02</span>
        <h2>计算来源与管线</h2>
        <span class="head-note">本地计算 · 不上传原始音视频</span>
      </div>
      <div class="report-dims" style="gap: 8px;">
        ${provenanceRow('音频通道', compute.audio === 'web-audio-yin' ? 'Web Audio 解码 16kHz 单声道 + YIN 基频 / RMS / VAD / 停顿' : (a.synthetic ? '合成音轨 · 离线 YIN / RMS / dBFS 预计算' : '不可用'))}
        ${provenanceRow('面部通道', a.synthetic ? `MediaPipe 本地推理 · ${a.faceStats?.detected || 0}/${a.faceStats?.samples || 0} 帧 · ${a.faceStats?.landmarkCount || 0} 点` : (() => {
          const label = FACE_SOURCE_LABELS[compute.face] || compute.face || '未知';
          return compute.landmarkCount
            ? `${label} · ${compute.landmarkCount} 关键点 / ${compute.blendshapeCount} blendshape`
            : label;
        })())}
        ${provenanceRow('解读层', a.synthetic ? '本地规则生成（基于真实指标，不调用模型）' : 'Mock provider（本地生成，不发起真实模型请求）')}
        ${provenanceRow('抽帧 / 网格', a.synthetic ? `统一 ${Math.round((compute.gridStep || 0.1) * 1000)}ms 网格 · ${a.events?.length || 0} 个事件` : `${compute.fps || 0} fps · 检查点 ${compute.frameCount || 0} / ${compute.frameLimit || 4000} · 统一 ${Math.round((compute.gridStep || 0.1) * 1000)}ms 网格${compute.truncated ? ' · 已触达帧上限' : ''}`)}
        ${provenanceRow('解读请求', a.synthetic ? '无（合成样片 · 本地真实特征）' : `10 秒窗口 × ${compute.usedWindows || 0} · ${((compute.payloadBytes || 0) / 1024).toFixed(1)} KB · 上传 0 次`)}
      </div>
      ${compute.face === 'mock' ? `
      <div class="report-disclaimer" style="margin-top: 14px;">
        <h3>${icon('alert')}面部通道为模拟数据</h3>
        <p>${escapeHtml(compute.faceMockReason || 'MediaPipe 资源不可用')}。面部曲线与标记不代表真实画面，仅用于验证完整链路与界面呈现。</p>
      </div>` : ''}
    </section>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">03</span>
        <h2>时间轴快照</h2>
        <span class="head-note">语音活动段 · 表达波动 · 面部标记</span>
      </div>
      <div class="report-snapshot">
        ${snapshotSvg(a)}
        <div class="snapshot-legend">
          <span class="l-face"><i></i>事件标记（琥珀色为强度 ≥ 65）</span>
          <span class="l-voice"><i></i>语音活动段</span>
          <span class="l-tension"><i></i>表达波动曲线</span>
          <span>虚线：波动峰值 ${a.stats.peak} @ ${formatTime(a.stats.peakAt)}</span>
          <span class="snapshot-hint">窄屏可左右滑动查看完整时间轴</span>
        </div>
      </div>
    </section>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">04</span>
        <h2>关键片段</h2>
        <span class="head-note">${a.highlights.length} 个 · 按时间排序</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>时间</th><th>片段</th><th>信号</th><th>局部波动</th><th>描述性观察</th></tr>
          </thead>
          <tbody>
            ${a.highlights.length ? a.highlights.map((h) => `
              <tr>
                <td class="num">${formatTime(h.start)}–${formatTime(h.end)}</td>
                <td class="title">${escapeHtml(h.title)}</td>
                <td><div class="row-tags">${h.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div></td>
                <td class="num">${h.localTension}</td>
                <td>${escapeHtml(h.summary)}</td>
              </tr>`).join('') : `<tr><td colspan="5" class="muted">本次未定位到明显的高波动片段。</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>

    ${options.markers !== false ? `
    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">05</span>
        <h2>面部动作标记</h2>
        <span class="head-note">${a.events.length} 条 · 仅描述可观察动作</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>时间</th><th>标记</th><th>持续</th><th>强度</th><th>观察</th></tr>
          </thead>
          <tbody>
            ${a.events.length ? a.events.map((ev) => `
              <tr>
                <td class="num">${formatTime(ev.t)}</td>
                <td class="title">${escapeHtml(ev.label)}</td>
                <td class="num">${ev.dur.toFixed(1)}s</td>
                <td class="num">${Math.round(ev.intensity * 100)}</td>
                <td>${escapeHtml(ev.note)}</td>
              </tr>`).join('') : `<tr><td colspan="5" class="muted">本次没有可展示的面部动作标记（通道未启用、未检测到面部或为模拟通道）。</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>` : ''}

    ${options.curves !== false ? `
    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">06</span>
        <h2>声学特征摘要</h2>
        <span class="head-note">音高 · 近似语速 · 能量 · 停顿</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>指标</th><th>最小</th><th>平均</th><th>最大</th><th>说明</th></tr>
          </thead>
          <tbody>
            ${voiceRow('pitch', a.voice.pitch, '基频 F0，单位为 Hz；数值受音色与录音设备影响。')}
            ${voiceRow('speed', a.voice.speed, '按能量包络起音估算，单位为音节/秒（近似语速，不做语音识别）。')}
            ${voiceRow('energy', a.voice.energy, '归一化 RMS 能量，取值 0–1。')}
            ${pauseRow(a.voice.pause)}
          </tbody>
        </table>
      </div>
      <p class="report-dim-note" style="margin-top: 9px;">曲线按 ${a.voice.step} 秒窗口展示；内部统一 100ms 网格，缺失值为 null，面部特征按零阶保持对齐。${a.synthetic ? '样片为合成素材，音频特征由真实音轨离线预计算，面部特征由 MediaPipe 在本地真实推理得到。' : '上传素材数值由浏览器本地算法计算。'}</p>
    </section>` : ''}

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">07</span>
        <h2>解读与观察</h2>
        <span class="head-note">中性表述 · 保留不确定性</span>
      </div>
      <div class="report-observations">
        ${a.observations.map((item) => `
          <div class="report-observation">
            <time>${formatTime(item.t)}</time>
            <span>${escapeHtml(item.text)}</span>
          </div>`).join('')}
      </div>

      ${options.method !== false ? `
      <div class="method-grid" style="margin-top: 20px;">
        <div class="method-block">
          <h3>本地管线</h3>
          <ol class="method-list numbered">
            ${PIPELINE.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
          </ol>
        </div>
        <div class="method-block">
          <h3>术语与指标</h3>
          <ul class="method-list">
            <li>表达波动指数：0–100 的描述性聚合值，由时间序列均值与 P90 加权得到，不测量心理状态。</li>
            <li>信号完整度：仅表示采样与对齐的完整程度，与表述真实性无关。</li>
            <li>面部标记：记录动作出现时刻、持续时间与强度，不映射为心理状态或真伪标签。</li>
            <li>近似语速：按能量包络起音估算的音节/秒，不是转写结果。</li>
            <li>语音活动段：按 VAD 与停顿切分，不代表说话人身份。</li>
            <li>Mock 解读：只接收 10 秒窗口聚合特征，不接收原始音视频。</li>
          </ul>
        </div>
      </div>` : ''}

      <div class="report-disclaimer">
        <h3>${icon('alert')}边界声明与使用限制</h3>
        <p>${escapeHtml(DISCLAIMER_FULL)}</p>
        <ul>
          ${[...new Set([...(a.caveats || CAVEATS), ...(a.limitations || [])])].map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </div>
    </section>

    <footer class="report-foot">
      <span>${icon('wave')}访谈表达节奏观察 · Interview Rhythm Insight · ${escapeHtml(id)}</span>
      <span>生成于 ${fmtDateTime(generatedAt)} · 数据版本 ${a.synthetic ? 'synthetic-sample-real-features-v1' : 'local-features-v1'} · 不含视频截图</span>
      <span>${icon('shield')}技术演示，不构成事实判断</span>
    </footer>`;
}

function dimensionRow(key, dim) {
  return `
    <div>
      <div class="report-dim-head"><span>${escapeHtml(dim.label)}</span><strong>${dim.value}</strong></div>
      <div class="report-dim-bar"><div class="report-dim-fill ${key}" style="width:${dim.value}%"></div></div>
      <p class="report-dim-note">${escapeHtml(dim.note)}</p>
    </div>`;
}

function provenanceRow(label, value) {
  return `
    <div class="prov-row">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>`;
}

function statsOf(values) {
  const finite = (values || []).filter((v) => Number.isFinite(v));
  if (!finite.length) return { min: null, max: null, avg: null };
  return {
    min: Math.min(...finite),
    max: Math.max(...finite),
    avg: finite.reduce((sum, value) => sum + value, 0) / finite.length,
  };
}

function voiceRow(key, values, note) {
  const s = statsOf(values);
  const digits = key === 'pitch' ? 0 : key === 'speed' ? 1 : 2;
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(digits) : '—');
  return `
    <tr>
      <td class="title">${METRICS[key].label}</td>
      <td class="num">${fmt(s.min)} ${METRICS[key].unit}</td>
      <td class="num">${fmt(s.avg)} ${METRICS[key].unit}</td>
      <td class="num">${fmt(s.max)} ${METRICS[key].unit}</td>
      <td>${escapeHtml(note)}</td>
    </tr>`;
}

function pauseRow(values) {
  const s = statsOf(values);
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : '—');
  return `
    <tr>
      <td class="title">停顿</td>
      <td class="num">${fmt(s.min)} 秒</td>
      <td class="num">${fmt(s.avg)} 秒</td>
      <td class="num">${fmt(s.max)} 秒</td>
      <td>每 6 秒窗口内累计停顿时长；仅描述节奏，不解释原因。</td>
    </tr>`;
}

/* ==========================================================================
   Timeline snapshot
   ========================================================================== */

function snapshotSvg(a) {
  const W = 1000;
  const x = (t) => (t / a.duration) * W;
  const y = (v) => 120 - v * 0.6;
  const step = 30;
  const ticks = [];
  for (let t = 0; t <= a.duration; t += step) {
    ticks.push(`<line class="snap-tick" x1="${x(t).toFixed(1)}" y1="16" x2="${x(t).toFixed(1)}" y2="152"/>`);
    ticks.push(`<text class="snap-tick-text" x="${x(t).toFixed(1)}" y="11" text-anchor="middle">${formatTime(t)}</text>`);
  }

  let tensionPoints = '';
  let open = false;
  a.tension.forEach((v, i) => {
    if (!Number.isFinite(v)) { open = false; return; }
    const px = x(i * a.voice.step);
    const py = y(v);
    tensionPoints += `${open ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)} `;
    open = true;
  });
  tensionPoints = tensionPoints.trim();
  const area = tensionPoints ? `${tensionPoints} L${W} 120 L0 120 Z` : '';

  const segments = a.segments.map((seg) => {
    const sx = x(seg.start);
    const sw = Math.max(x(seg.end) - sx, 1);
    const label = sw > 70 ? `<text class="snap-speech-text" x="${(sx + 5).toFixed(1)}" y="43">${escapeHtml(seg.label)}</text>` : '';
    return `<rect class="snap-speech ${seg.role}" x="${sx.toFixed(1)}" y="28" width="${sw.toFixed(1)}" height="20" rx="3"/>${label}`;
  }).join('');

  const events = a.events.map((ev) => `
    <circle class="snap-event${ev.intensity >= 0.65 ? ' high' : ''}" cx="${x(ev.t).toFixed(1)}" cy="140" r="${ev.intensity >= 0.65 ? 3.4 : 2.6}">
      <title>${escapeHtml(ev.label)} · ${formatTime(ev.t)}</title>
    </circle>`).join('');

  return `
    <svg viewBox="0 0 ${W} 170" role="img" aria-label="表达节奏时间轴快照：语音活动段、表达波动曲线与面部标记">
      ${ticks.join('')}
      <rect class="snap-lane-bg" x="0" y="28" width="${W}" height="20" rx="3"/>
      ${segments}
      <rect class="snap-lane-bg" x="0" y="56" width="${W}" height="66" rx="3"/>
      ${area ? `<path class="snap-tension-area" d="${area}"/>` : ''}
      <path class="snap-tension-line" d="${tensionPoints}"/>
      <line x1="${x(a.stats.peakAt).toFixed(1)}" y1="56" x2="${x(a.stats.peakAt).toFixed(1)}" y2="122" stroke="rgba(250,250,250,0.35)" stroke-dasharray="3 3" stroke-width="1"/>
      <line class="snap-tick" x1="0" y1="140" x2="${W}" y2="140"/>
      ${events}
      <text class="snap-label" x="0" y="163">00:00</text>
      <text class="snap-label" x="${W}" y="163" text-anchor="end">${formatTime(a.duration)}</text>
    </svg>`;
}

/* ==========================================================================
   Actions
   ========================================================================== */

function bindActions() {
  printBtn.addEventListener('click', () => {
    window.print();
  });

  downloadHtmlBtn.addEventListener('click', async () => {
    downloadHtmlBtn.disabled = true;
    try {
      const html = await buildStandaloneHtml();
      downloadFile(`表达节奏-${safeFileName(analysis.clipTitle)}-分析报告.html`, html, 'text/html;charset=utf-8');
      showToast('报告 HTML 已开始下载，可离线打开。', 'success');
    } finally {
      downloadHtmlBtn.disabled = false;
    }
  });

  downloadCsvBtn.addEventListener('click', async () => {
    downloadCsvBtn.disabled = true;
    try {
      const csv = await buildCsv();
      downloadFile(`表达节奏-${safeFileName(analysis.clipTitle)}-特征.csv`, csv, 'text/csv;charset=utf-8');
      showToast('特征 CSV 已开始下载。', 'success');
    } finally {
      downloadCsvBtn.disabled = false;
    }
  });

  downloadJsonBtn.addEventListener('click', () => {
    const payload = {
      meta: {
        reportId: report?.id || `rp-demo-${analysis.id}`,
        app: '访谈表达节奏观察 · Interview Rhythm Insight',
        version: '0.2-demo',
        generatedAt,
        disclaimer: `${DISCLAIMER_SHORT} ${analysis.disclaimer || DISCLAIMER_FULL}`,
        boundary: DISCLAIMER_SHORT,
        containsRawMedia: false,
        containsScreenshots: false,
      },
      sample: {
        id: analysis.clipId,
        title: analysis.clipTitle,
        guest: analysis.guest,
        host: analysis.host,
        duration: analysis.duration,
        topic: analysis.topic,
        mode: analysis.mode,
        demo: Boolean(analysis.demo),
        synthetic: Boolean(analysis.synthetic),
      },
      compute: analysis.compute,
      reportOptions: options,
      limitations: analysis.limitations || [],
      windows: analysis.windows || [],
      analysis,
    };
    downloadFile(
      `表达节奏-${safeFileName(analysis.clipTitle)}-分析数据.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    showToast('分析数据 JSON 已开始下载（含 disclaimer）。', 'success');
  });
}

async function buildCsv() {
  const a = analysis;
  const columns = [
    'time_sec', 'timecode', 'pitch_hz', 'energy_rms', 'vad', 'speech_rate_syllables_per_s',
    'pause_sec', 'face_confidence', 'brow_raise', 'smile', 'gaze_shift', 'brow_furrow',
    'lip_press', 'blink', 'head_tilt', 'tension', 'face_source', 'disclaimer',
  ];
  const rows = [columns.join(',')];
  const disclaimer = '"技术演示，不构成事实判断"';
  const faceSource = analysis.synthetic ? (analysis.compute?.face || 'mediapipe') : (analysis.demo ? 'sample-mock' : (analysis.compute?.face || 'unknown'));

  if (features && features.step) {
    const step = features.step;
    const length = features.audio?.pitch?.length || features.tension?.length || features.face?.confidence?.length || 0;
    for (let i = 0; i < length; i += 1) {
      const t = +(i * step).toFixed(1);
      const face = features.face?.signals || {};
      const row = [
        t.toFixed(1),
        formatTime(t, true),
        num(features.audio?.pitch?.[i]),
        num(features.audio?.energy?.[i]),
        num(features.audio?.vad?.[i]),
        num(features.audio?.rate?.[i]),
        num(features.audio?.pause?.[i]),
        num(features.face?.confidence?.[i]),
        num(face.browRaise?.[i]),
        num(face.smile?.[i]),
        num(face.gazeShift?.[i]),
        num(face.browFurrow?.[i]),
        num(face.lipPress?.[i]),
        num(face.blink?.[i]),
        num(face.headTilt?.[i]),
        num(features.tension?.[i]),
        faceSource,
        disclaimer,
      ];
      rows.push(row.join(','));
    }
  } else {
    const step = a.voice.step;
    for (let i = 0; i < a.tension.length; i += 1) {
      const t = +(i * step).toFixed(1);
      rows.push([
        t.toFixed(1), formatTime(t, true), num(a.voice.pitch[i]), num(a.voice.energy[i]),
        '', num(a.voice.speed[i]), num(a.voice.pause[Math.floor(i / Math.max(1, a.voice.pauseStep / step))]),
        '', '', '', '', '', '', '', '', num(a.tension[i]), faceSource, disclaimer,
      ].join(','));
    }
  }
  return `\ufeff${rows.join('\n')}\n`;
}

function num(value) {
  return Number.isFinite(value) ? String(value) : '';
}

async function buildStandaloneHtml() {
  const cssFiles = [
    'colors_and_type.css', 'css/components.css', 'css/a11y.css',
    'css/base.css', 'css/report.css', 'css/instrument.css',
  ];
  const cssTexts = await Promise.all(cssFiles.map(async (href) => {
    try {
      const response = await fetch(href);
      return response.ok ? await response.text() : '';
    } catch {
      return '';
    }
  }));
  const style = cssTexts.join('\n');
  const extra = `
    body { background: #f5f2ea; color: #16241f; }
    .standalone-wrap { max-width: 1000px; margin: 0 auto; padding: 32px 24px 48px; }
    .report-actions, .app-header, .skip-link, .judgment-pill { display: none !important; }
    .report-doc { box-shadow: none; }
    .standalone-note { margin-top: 16px; font-size: 9.5px; color: #6b7b74; line-height: 1.7; }
  `;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(analysis.clipTitle)} · 访谈表达节奏分析报告</title>
  <style>${style}\n${extra}</style>
</head>
<body class="page-report">
  <main class="standalone-wrap">
    ${reportDoc.outerHTML}
    <p class="standalone-note">${escapeHtml(analysis.disclaimer || DISCLAIMER_FULL)} 本文件为自包含报告，不包含视频截图或原始音视频。</p>
  </main>
</body>
</html>`;
}

function safeFileName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '-').slice(0, 48);
}
