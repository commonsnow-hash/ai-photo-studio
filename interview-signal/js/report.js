/* ==========================================================================
   表达信号台 · 分析报告
   报告渲染 / 时间轴快照 / 打印 / 自包含 HTML / JSON 导出
   ========================================================================== */

import {
  METRICS, CAVEATS, PIPELINE, DEMO_DISCLAIMER, formatTime,
} from './data.js';
import {
  mountChrome, icon, escapeHtml, fmtDateTime, downloadFile, showToast,
} from './common.js';
import { getReport, getAnalysis, latestAnalysis } from './store.js';

mountChrome('report');

const params = new URLSearchParams(window.location.search);
const reportId = params.get('id');
const report = reportId ? getReport(reportId) : null;
const analysis = report ? getAnalysis(report.analysisId) : latestAnalysis();

const reportDoc = document.getElementById('reportDoc');
const reportEmpty = document.getElementById('reportEmpty');
const reportMeta = document.getElementById('reportMeta');
const printBtn = document.getElementById('printBtn');
const downloadHtmlBtn = document.getElementById('downloadHtmlBtn');
const downloadJsonBtn = document.getElementById('downloadJsonBtn');
const backToAnalysis = document.getElementById('backToAnalysis');

const now = new Date().toISOString();
const generatedAt = report?.createdAt || now;
const options = report?.options || { curves: true, markers: true, method: true };

if (!analysis) {
  reportDoc.hidden = true;
  reportEmpty.hidden = false;
  reportMeta.textContent = '未找到报告数据';
  [printBtn, downloadHtmlBtn, downloadJsonBtn].forEach((btn) => {
    btn.disabled = true;
  });
} else {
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
  if (a.clipId === 'upload') prev.set('name', a.clipTitle);
  backToAnalysis.href = `analysis.html?${prev.toString()}`;

  document.title = `${a.clipTitle} · 分析报告`;
  reportMeta.innerHTML = `${icon('file-text')}报告 ${escapeHtml(id)} · 生成于 ${fmtDateTime(generatedAt)}`;
  reportDoc.setAttribute('aria-busy', 'false');

  const circumference = 2 * Math.PI * 56;
  const offset = circumference * (1 - a.overall / 100);

  reportDoc.innerHTML = `
    <header class="report-cover">
      <div class="cover-eyebrow">Interview signal report · ${escapeHtml(a.mode === 'upload' ? '本地上传 · 模拟分析' : '虚构演示样片')}</div>
      <h1>${escapeHtml(a.clipTitle)}</h1>
      <p class="cover-lead">${escapeHtml(DEMO_DISCLAIMER)}</p>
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
          <p class="report-dim-note">三项构成仅用于解释指数来源，不参与真伪判断。信号完整度 ${a.signalIntegrity}%（采样质量，不代表真实性）。</p>
        </div>
      </div>
      <p class="report-summary-text">${escapeHtml(a.summary)}</p>
    </section>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">02</span>
        <h2>时间轴快照</h2>
        <span class="head-note">说话人分段 · 表达波动 · 面部标记</span>
      </div>
      <div class="report-snapshot">
        ${snapshotSvg(a)}
        <div class="snapshot-legend">
          <span class="l-face"><i></i>面部标记（琥珀色为强度 ≥ 65）</span>
          <span class="l-voice"><i></i>说话人分段</span>
          <span class="l-tension"><i></i>表达波动曲线</span>
          <span>虚线：波动峰值 ${a.stats.peak} @ ${formatTime(a.stats.peakAt)}</span>
          <span class="snapshot-hint">窄屏可左右滑动查看完整时间轴</span>
        </div>
      </div>
    </section>

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">03</span>
        <h2>关键片段</h2>
        <span class="head-note">${a.highlights.length} 个 · 按时间排序</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>时间</th><th>片段</th><th>信号</th><th>局部波动</th><th>描述性观察</th></tr>
          </thead>
          <tbody>
            ${a.highlights.map((h) => `
              <tr>
                <td class="num">${formatTime(h.start)}–${formatTime(h.end)}</td>
                <td class="title">${escapeHtml(h.title)}</td>
                <td><div class="row-tags">${h.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div></td>
                <td class="num">${h.localTension}</td>
                <td>${escapeHtml(h.summary)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>

    ${options.markers !== false ? `
    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">04</span>
        <h2>面部微表情标记</h2>
        <span class="head-note">${a.events.length} 条 · 仅描述可观察动作</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>时间</th><th>标记</th><th>持续</th><th>强度</th><th>观察</th></tr>
          </thead>
          <tbody>
            ${a.events.map((ev) => `
              <tr>
                <td class="num">${formatTime(ev.t)}</td>
                <td class="title">${escapeHtml(ev.label)}</td>
                <td class="num">${ev.dur.toFixed(1)}s</td>
                <td class="num">${Math.round(ev.intensity * 100)}</td>
                <td>${escapeHtml(ev.note)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>` : ''}

    ${options.curves !== false ? `
    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">05</span>
        <h2>语音特征摘要</h2>
        <span class="head-note">音高 · 语速 · 能量 · 停顿</span>
      </div>
      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr><th>指标</th><th>最小</th><th>平均</th><th>最大</th><th>说明</th></tr>
          </thead>
          <tbody>
            ${voiceRow('pitch', a.voice.pitch, '基频 F0，单位为 Hz；数值受音色与录音设备影响。')}
            ${voiceRow('speed', a.voice.speed, '按演示转写字数估算，单位为字/秒。')}
            ${voiceRow('energy', a.voice.energy, '归一化 RMS 能量，取值 0–1。')}
            ${pauseRow(a.voice.pause)}
          </tbody>
        </table>
      </div>
      <p class="report-dim-note" style="margin-top: 9px;">全部曲线按 ${a.voice.step} 秒窗口采样；数值由本地 Mock 数据集生成，不代表真实人物。</p>
    </section>` : ''}

    <section class="report-section">
      <div class="report-section-head">
        <span class="report-section-num">06</span>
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
          <h3>演示管线</h3>
          <ol class="method-list numbered">
            ${PIPELINE.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
          </ol>
        </div>
        <div class="method-block">
          <h3>术语与指标</h3>
          <ul class="method-list">
            <li>表达波动指数：0–100 的描述性聚合值，由时间序列均值与 P90 加权得到，不测量心理状态。</li>
            <li>信号完整度：仅表示演示管线的采样完整程度，与表述真实性无关。</li>
            <li>面部标记：记录动作出现时刻、持续时间与强度，不映射为情绪或真伪标签。</li>
            <li>语音特征：基频、语速、能量与停顿，为声学层面的描述性统计。</li>
            <li>转写文本：样片字幕为演示内容，非真实访谈记录。</li>
          </ul>
        </div>
      </div>` : ''}

      <div class="report-disclaimer">
        <h3>${icon('alert')}边界声明与使用限制</h3>
        <p>${escapeHtml(DEMO_DISCLAIMER)}</p>
        <ul>
          ${CAVEATS.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </div>
    </section>

    <footer class="report-foot">
      <span>${icon('wave')}表达信号台 · Signal Room · ${escapeHtml(id)}</span>
      <span>生成于 ${fmtDateTime(generatedAt)} · 数据版本 mock-v1</span>
      <span>${icon('shield')}技术演示 · 不构成事实判断</span>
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

function statsOf(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avgValue = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { min, max, avg: avgValue };
}

function voiceRow(key, values, note) {
  const s = statsOf(values);
  const digits = key === 'pitch' ? 0 : key === 'speed' ? 1 : 2;
  return `
    <tr>
      <td class="title">${METRICS[key].label}</td>
      <td class="num">${s.min.toFixed(digits)} ${METRICS[key].unit}</td>
      <td class="num">${s.avg.toFixed(digits)} ${METRICS[key].unit}</td>
      <td class="num">${s.max.toFixed(digits)} ${METRICS[key].unit}</td>
      <td>${escapeHtml(note)}</td>
    </tr>`;
}

function pauseRow(values) {
  const s = statsOf(values);
  return `
    <tr>
      <td class="title">停顿</td>
      <td class="num">${s.min.toFixed(1)} 秒</td>
      <td class="num">${s.avg.toFixed(1)} 秒</td>
      <td class="num">${s.max.toFixed(1)} 秒</td>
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

  const tensionPoints = a.tension.map((v, i) => {
    const px = x(i * a.voice.step);
    const py = y(v);
    return `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');
  const area = `${tensionPoints} L${W} 120 L0 120 Z`;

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
    <svg viewBox="0 0 ${W} 170" role="img" aria-label="表达信号时间轴快照：说话人分段、表达波动曲线与面部标记">
      ${ticks.join('')}
      <rect class="snap-lane-bg" x="0" y="28" width="${W}" height="20" rx="3"/>
      ${segments}
      <rect class="snap-lane-bg" x="0" y="56" width="${W}" height="66" rx="3"/>
      <path class="snap-tension-area" d="${area}"/>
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
      downloadFile(`表达信号台-${safeFileName(analysis.clipTitle)}-分析报告.html`, html, 'text/html;charset=utf-8');
      showToast('报告 HTML 已开始下载，可离线打开。', 'success');
    } finally {
      downloadHtmlBtn.disabled = false;
    }
  });

  downloadJsonBtn.addEventListener('click', () => {
    const payload = {
      meta: {
        reportId: report?.id || `rp-demo-${analysis.id}`,
        app: '表达信号台 · Signal Room',
        version: '0.1-demo',
        generatedAt,
        disclaimer: DEMO_DISCLAIMER,
      },
      sample: {
        id: analysis.clipId,
        title: analysis.clipTitle,
        guest: analysis.guest,
        host: analysis.host,
        duration: analysis.duration,
        topic: analysis.topic,
        mode: analysis.mode,
        demo: true,
      },
      reportOptions: options,
      analysis,
    };
    downloadFile(
      `表达信号台-${safeFileName(analysis.clipTitle)}-分析数据.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    showToast('分析数据 JSON 已开始下载。', 'success');
  });
}

async function buildStandaloneHtml() {
  const cssFiles = ['../colors_and_type.css', '../css/components.css', 'css/base.css', 'css/report.css'];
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
    body { background: #0a0a0a; color: #fafafa; }
    .standalone-wrap { max-width: 1000px; margin: 0 auto; padding: 32px 24px 48px; }
    .report-actions, .app-header, .skip-link { display: none !important; }
    .report-doc { box-shadow: none; }
  `;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(analysis.clipTitle)} · 表达信号分析报告</title>
  <style>${style}\n${extra}</style>
</head>
<body>
  <main class="standalone-wrap">
    ${reportDoc.outerHTML}
  </main>
</body>
</html>`;
}

function safeFileName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '-').slice(0, 48);
}
