/* ==========================================================================
   微表情测谎模拟器 · 成片合成器（1920×1080 / 30fps）
   --------------------------------------------------------------------------
   只实现 recorder.js 依赖的字段与方法：
     - duration
     - draw(t, { closing })
   recorder.js 会真实播放 interrogate.mp4，并按 video.currentTime 调用 draw，
   因此成片里的画面、AU 读数、指数与时间轴都与页面同一份模型同步。

   版式：测谎舞台（视频 + AU 事件标 + 冻结帧）、当前问题与指数表、
   证据帧、解说字幕；片尾固定 3.6 秒「虚构演示，不构成真实判断」。
   ========================================================================== */

export const INTERROGATION_FILM = { width: 1920, height: 1080, fps: 30, closing: 3.6 };

const C = {
  bg: '#050e0c',
  header: '#071411',
  panel: '#0c1b18',
  panelSoft: '#10241f',
  line: 'rgba(190, 240, 220, 0.14)',
  lineStrong: 'rgba(190, 240, 220, 0.26)',
  text: '#ecf4f0',
  dim: '#a9c2b8',
  faint: '#86a499',
  blue: '#4da3ff',
  amber: '#f0b429',
  red: '#ff5a5f',
  green: '#5be39b',
  ink: '#04100d',
};

const FONT = '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
const MONO = '"Geist Mono", "SFMono-Regular", ui-monospace, Menlo, monospace';

const L = {
  margin: 44,
  headerH: 64,
  stage: { x: 44, y: 84, w: 1116, h: 620 },
  rail: { x: 1180, y: 84, w: 696, h: 620 },
  timeline: { x: 44, y: 726, w: 1832, h: 286 },
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function font(ctx, size, weight = 400, mono = false) {
  ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
}

function label(ctx, text, x, y, { size = 12, color = C.faint, mono = true, spacing = 1.2, align = 'left' } = {}) {
  font(ctx, size, 500, mono);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function bodyText(ctx, text, x, y, { size = 16, color = C.text, weight = 400, align = 'left' } = {}) {
  font(ctx, size, weight, false);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function fmtCs(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

/** 按字符宽度折行（中文按字切分） */
function wrapText(ctx, text, maxWidth, size, weight = 400) {
  font(ctx, size, weight, false);
  const lines = [];
  let line = '';
  for (const char of String(text || '')) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function levelTone(index) {
  if (index >= 60) return { key: 'high', color: C.red, label: '高' };
  if (index >= 35) return { key: 'mid', color: C.amber, label: '中' };
  return { key: 'low', color: C.green, label: '低' };
}

/**
 * @param {object} params
 * @param {HTMLCanvasElement} params.canvas
 * @param {HTMLVideoElement} params.video
 * @param {object} params.model buildInterrogationModel() 的返回值
 * @param {Record<string, HTMLImageElement>} [params.thumbs] 事件 id → 冻结帧图片
 * @param {Array<{start:number,text:string}>} [params.narration] 解说字幕
 */
export function createInterrogationComposer({ canvas, video, model, thumbs = {}, narration = [] }) {
  const ctx = canvas.getContext('2d');
  canvas.width = INTERROGATION_FILM.width;
  canvas.height = INTERROGATION_FILM.height;

  const duration = Number(model?.duration) || 84;
  const questions = model?.questions || [];
  const events = model?.events || [];
  const voice = model?.voiceStress || [];
  const series = model?.features?.series;
  const baseline = model?.baseline || {};
  const overall = model?.overall || { index: 0, level: { label: '低' }, parts: [] };

  const questionAt = (t) => questions.find((q) => t >= q.start && t < q.end) || null;
  const frameAt = (t) => {
    if (!series?.frames?.length) return null;
    const index = clamp(Math.round(t / series.step), 0, series.frames.length - 1);
    return series.frames[index];
  };
  const subtitleAt = (t) => {
    let hit = null;
    narration.forEach((line) => {
      if (line.start <= t + 0.001) hit = line;
    });
    return hit;
  };
  const freezeAt = (t) => {
    let hit = null;
    events.forEach((event) => {
      if (event.t <= t + 0.05) {
        if (!hit || event.t > hit.t) hit = event;
      }
    });
    return hit && t - hit.t <= 2.2 ? hit : null;
  };

  /* ---------- 背景 ---------- */

  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, INTERROGATION_FILM.height);
    g.addColorStop(0, '#071613');
    g.addColorStop(0.55, '#050e0c');
    g.addColorStop(1, '#030b09');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, INTERROGATION_FILM.width, INTERROGATION_FILM.height);

    const glow = ctx.createRadialGradient(320, 120, 40, 320, 120, 720);
    glow.addColorStop(0, 'rgba(77, 163, 255, 0.09)');
    glow.addColorStop(1, 'rgba(77, 163, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, INTERROGATION_FILM.width, INTERROGATION_FILM.height);

    ctx.strokeStyle = 'rgba(77, 163, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x < INTERROGATION_FILM.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, INTERROGATION_FILM.height);
      ctx.stroke();
    }
  }

  function drawHeader(t) {
    ctx.fillStyle = C.header;
    ctx.fillRect(0, 0, INTERROGATION_FILM.width, L.headerH);
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(0, L.headerH + 0.5);
    ctx.lineTo(INTERROGATION_FILM.width, L.headerH + 0.5);
    ctx.stroke();

    // 标识
    ctx.fillStyle = C.blue;
    roundRect(ctx, L.margin, 16, 32, 32, 8);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(L.margin + 7, 27);
    ctx.lineTo(L.margin + 13, 27);
    ctx.moveTo(L.margin + 18, 37);
    ctx.lineTo(L.margin + 21, 31);
    ctx.lineTo(L.margin + 24, 37);
    ctx.stroke();

    bodyText(ctx, '微表情测谎模拟器', L.margin + 44, 26, { size: 18, weight: 600 });
    label(ctx, 'MICRO-EXPRESSION SIMULATOR · FICTIONAL DEMO', L.margin + 44, 45, {
      size: 9, color: C.faint, spacing: 1.5,
    });

    ctx.strokeStyle = C.lineStrong;
    ctx.beginPath();
    ctx.moveTo(500.5, 18);
    ctx.lineTo(500.5, 46);
    ctx.stroke();

    bodyText(ctx, `案件 ${model?.caseId || 'case-01'} · 虚构案情`, 520, 32, { size: 15, color: C.dim });

    // 常驻虚构胶囊
    const pillText = '虚构演示 · 不构成真实判断';
    font(ctx, 12, 500, true);
    const pillW = ctx.measureText(pillText).width + 32;
    const pillX = INTERROGATION_FILM.width - L.margin - 210 - pillW;
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.6)';
    roundRect(ctx, pillX, 18, pillW, 28, 14);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.arc(pillX + 13, 32, 3, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, pillText, pillX + 21, 32.5, { size: 11, color: '#ffd77a', spacing: 0.2 });

    label(ctx, `${fmtCs(t)} / ${fmtCs(duration)}`, INTERROGATION_FILM.width - L.margin, 32.5, {
      size: 15, color: C.text, align: 'right', spacing: 0.6,
    });
  }

  /* ---------- 舞台 ---------- */

  function videoRect() {
    const { x, y, w, h } = L.stage;
    const vw = video?.videoWidth || 1280;
    const vh = video?.videoHeight || 720;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    return { x: x + (w - dw) / 2, y: y + (h - dh) / 2, w: dw, h: dh };
  }

  function drawStage(t) {
    const { x, y, w, h } = L.stage;
    ctx.save();
    roundRect(ctx, x, y, w, h, 10);
    ctx.clip();
    ctx.fillStyle = '#030b09';
    ctx.fillRect(x, y, w, h);

    if (video && video.readyState >= 2) {
      const rect = videoRect();
      try {
        ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
      } catch {
        drawPlaceholder(x, y, w, h);
      }
    } else {
      drawPlaceholder(x, y, w, h);
    }

    // 顶部/底部渐隐
    const top = ctx.createLinearGradient(0, y, 0, y + 100);
    top.addColorStop(0, 'rgba(3, 11, 9, 0.82)');
    top.addColorStop(1, 'rgba(3, 11, 9, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(x, y, w, 100);
    const bottom = ctx.createLinearGradient(0, y + h - 190, 0, y + h);
    bottom.addColorStop(0, 'rgba(3, 11, 9, 0)');
    bottom.addColorStop(1, 'rgba(3, 11, 9, 0.94)');
    ctx.fillStyle = bottom;
    ctx.fillRect(x, y + h - 190, w, 190);

    drawFaceOverlay(t);
    drawFrozen(t);
    drawSubtitle(t);

    label(ctx, '01 · 虚构审讯室 · 单机位特写', x + 16, y + 22, { size: 10, color: C.dim, spacing: 0.6 });
    label(ctx, '● AU TRACKING', x + w - 16, y + 22, { size: 10, color: C.blue, align: 'right', spacing: 1 });

    ctx.restore();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
    ctx.stroke();
  }

  function drawPlaceholder(x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#0b1d18');
    g.addColorStop(1, '#06110e');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    bodyText(ctx, '画面加载中…', x + w / 2, y + h / 2, { size: 18, color: C.faint, align: 'center' });
  }

  function drawFaceOverlay(t) {
    const { x, y, w, h } = L.stage;
    const frame = frameAt(t);
    const box = frame?.box;
    const rect = videoRect();

    if (box) {
      const bx = rect.x + box.x * rect.w;
      const by = rect.y + box.y * rect.h;
      const bw = box.w * rect.w;
      const bh = box.h * rect.h;
      const arm = clamp(Math.min(bw, bh) * 0.14, 22, 56);
      ctx.strokeStyle = 'rgba(77, 163, 255, 0.9)';
      ctx.lineWidth = 2;
      [
        [bx, by, 1, 1], [bx + bw, by, -1, 1],
        [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1],
      ].forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + sx * arm, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * arm);
        ctx.stroke();
      });
      label(ctx, `ROLL ${frame.roll >= 0 ? '+' : ''}${frame.roll.toFixed(1)}°`, bx, by - 14, {
        size: 11, color: '#bfe0ff', spacing: 0.6,
      });
    }

    // 当前 AU 读数（取前 4 个非零、非眨眼的 AU）
    const values = frame?.values || {};
    const top = Object.entries(values)
      .filter(([code]) => code !== 'AU45')
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    let ax = x + 16;
    const ay = y + h - 118;
    top.forEach(([code, value]) => {
      const text = `${code} ${value.toFixed(2)}`;
      font(ctx, 11, 500, true);
      const cw = ctx.measureText(text).width + 16;
      ctx.fillStyle = 'rgba(3, 11, 9, 0.8)';
      roundRect(ctx, ax, ay, cw, 22, 4);
      ctx.fill();
      ctx.strokeStyle = value >= 0.5 ? 'rgba(240, 180, 41, 0.55)' : 'rgba(77, 163, 255, 0.4)';
      ctx.lineWidth = 1;
      roundRect(ctx, ax, ay, cw, 22, 4);
      ctx.stroke();
      label(ctx, text, ax + 8, ay + 11.5, {
        size: 11, color: value >= 0.5 ? '#ffd77a' : '#bfe0ff', spacing: 0.2,
      });
      ax += cw + 6;
    });

    // 当前时间附近的事件标记
    const near = events.filter((event) => Math.abs(event.t - t) <= 0.7);
    if (near.length) {
      const event = near[near.length - 1];
      const tag = `${event.au} · ${event.kind === 'micro' ? 'MICRO' : event.kind === 'asymmetry' ? 'ASYM' : 'SUPPRESSED'} ${event.intensity.toFixed(2)}`;
      font(ctx, 12, 600, true);
      const tw = ctx.measureText(tag).width + 20;
      const tx = x + w - 16 - tw;
      const ty = y + 44;
      ctx.fillStyle = 'rgba(3, 11, 9, 0.86)';
      roundRect(ctx, tx, ty, tw, 24, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 180, 41, 0.65)';
      roundRect(ctx, tx, ty, tw, 24, 4);
      ctx.stroke();
      label(ctx, tag, tx + 10, ty + 12.5, { size: 11.5, color: '#ffd77a', spacing: 0.3 });
    }
  }

  function drawFrozen(t) {
    const event = freezeAt(t);
    if (!event) return;
    const img = thumbs[event.id];
    const { x, y, w } = L.stage;
    const pw = 300;
    const ph = 169;
    const px = x + w - pw - 16;
    const py = y + 78;

    ctx.fillStyle = '#030b09';
    roundRect(ctx, px, py, pw, ph + 28, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.65)';
    ctx.lineWidth = 1;
    roundRect(ctx, px, py, pw, ph + 28, 6);
    ctx.stroke();

    if (img && img.complete && img.naturalWidth) {
      ctx.save();
      roundRect(ctx, px, py, pw, ph, 5);
      ctx.clip();
      try {
        ctx.drawImage(img, px, py, pw, ph);
      } catch { /* 图片未就绪 */ }
      ctx.restore();
    } else {
      ctx.fillStyle = '#06110e';
      ctx.fillRect(px, py, pw, ph);
      bodyText(ctx, '冻结帧', px + pw / 2, py + ph / 2, { size: 14, color: C.faint, align: 'center' });
    }

    label(ctx, 'FROZEN', px + 10, py + ph + 14, { size: 9.5, color: '#ffd77a', spacing: 1.2 });
    label(ctx, fmtCs(event.t), px + 62, py + ph + 14, { size: 10, color: C.dim, spacing: 0.4 });
    label(ctx, `${event.au}`, px + pw - 10, py + ph + 14, {
      size: 10, color: '#ffd77a', align: 'right', spacing: 0.4,
    });
  }

  function drawSubtitle(t) {
    const line = subtitleAt(t);
    if (!line) return;
    const { x, y, w, h } = L.stage;
    const rows = wrapText(ctx, line.text, w - 260, 22, 500);
    const lineH = 31;
    const barH = rows.length * lineH + 26;
    const barY = y + h - barH - 12;
    const grad = ctx.createLinearGradient(0, barY - 12, 0, y + h);
    grad.addColorStop(0, 'rgba(3, 11, 9, 0)');
    grad.addColorStop(1, 'rgba(3, 11, 9, 0.9)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, barY - 12, w, y + h - barY + 12);

    label(ctx, '解说字幕 · 规则生成', x + 20, barY + 10, { size: 9, color: C.faint, spacing: 1.1 });
    rows.forEach((row, index) => {
      bodyText(ctx, row, x + w / 2, barY + 30 + index * lineH, {
        size: 22, color: '#f3faf7', align: 'center',
      });
    });
  }

  /* ---------- 右栏 ---------- */

  function card(x, y, w, h, accent) {
    ctx.fillStyle = C.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
    ctx.stroke();
    if (accent) {
      ctx.fillStyle = accent;
      roundRect(ctx, x + 1, y + 14, 3, h - 28, 1.5);
      ctx.fill();
    }
  }

  function drawRail(t) {
    const { x, y, w } = L.rail;
    const q = questionAt(t);
    const isBaseline = t < (model?.features?.segments?.baseline?.end ?? 22);

    // 问题卡
    const qh = 176;
    card(x, y, w, qh, q ? levelTone(q.score.index).color : C.faint);
    label(ctx, 'CURRENT QUESTION · 当前问题', x + 18, y + 22, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, q ? `${q.id} · ${q.type === 'key' ? '关键问题' : '基线问题'}` : (isBaseline ? 'BASELINE · 基线段' : '—'), x + w - 18, y + 22, {
      size: 10, color: q?.type === 'key' ? '#ffd77a' : C.blue, align: 'right', spacing: 0.6,
    });

    if (q) {
      const rows = wrapText(ctx, q.text, w - 40, 19, 500);
      rows.slice(0, 3).forEach((row, index) => {
        bodyText(ctx, row, x + 18, y + 56 + index * 27, { size: 19, weight: 500 });
      });
      label(ctx, `提问 ${fmtCs(q.askStart)}–${fmtCs(q.askEnd)}`, x + 18, y + qh - 48, {
        size: 11, color: C.faint, spacing: 0.3,
      });
      label(ctx, `回答 ${fmtCs(q.answerStart)}–${fmtCs(q.answerEnd)}`, x + 18, y + qh - 26, {
        size: 11, color: C.faint, spacing: 0.3,
      });
      const phase = t < q.answerStart ? '提问中' : '回答段';
      label(ctx, phase, x + w - 18, y + qh - 26, { size: 11, color: C.dim, align: 'right' });
      label(ctx, `已检出 微表情 ${q.counts.micro} · 不对称 ${q.counts.asymmetry}`, x + w - 18, y + qh - 48, {
        size: 10, color: C.faint, align: 'right', spacing: 0.2,
      });
    } else {
      bodyText(ctx, isBaseline ? '基线段：建立个体基线' : '过渡段', x + 18, y + 62, { size: 20, weight: 500 });
      bodyText(ctx, '基线段用于给出音高、音量、语速与表情活动的参照。', x + 18, y + 98, {
        size: 13.5, color: C.dim,
      });
      label(ctx, `基线 ${fmtCs(0)}–${fmtCs(model?.features?.segments?.baseline?.end ?? 22)}`, x + 18, y + qh - 26, {
        size: 11, color: C.faint, spacing: 0.3,
      });
    }

    // 指数卡
    const iy = y + qh + 12;
    const ih = 250;
    const score = q ? q.score : overall;
    const tone = levelTone(score.index);
    card(x, iy, w, ih);
    label(ctx, 'SIMULATED INDEX · 模拟指数', x + 18, iy + 22, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, '不代表真实说谎概率', x + w - 18, iy + 22, {
      size: 10, color: C.faint, align: 'right', spacing: 0.3,
    });

    const cx = x + 132;
    const cy = iy + 148;
    const radius = 76;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(190, 240, 220, 0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = tone.color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI + Math.PI * clamp(score.index / 100, 0, 1));
    ctx.stroke();
    ctx.lineCap = 'butt';

    font(ctx, 52, 600, false);
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(score.index), cx, cy - 22);
    label(ctx, '/ 100', cx, cy + 14, { size: 11, color: C.faint, align: 'center', spacing: 1 });
    label(ctx, '模拟指数', cx, cy + 34, { size: 10, color: C.faint, align: 'center', spacing: 0.6 });
    label(ctx, tone.label, cx, cy + 66, { size: 13, color: tone.color, align: 'center', spacing: 0.4 });

    // 需复核
    ctx.strokeStyle = 'rgba(255, 90, 95, 0.65)';
    roundRect(ctx, cx + 34, iy + 44, 70, 22, 11);
    ctx.lineWidth = 1;
    ctx.stroke();
    label(ctx, '需复核', cx + 69, iy + 55.5, { size: 10.5, color: '#ffb3b5', align: 'center', spacing: 0.3 });

    // 四个分项
    const parts = (score.parts || []).slice(0, 4);
    parts.forEach((part, index) => {
      const py = iy + 56 + index * 38;
      const px = x + 268;
      const pw = w - 268 - 88;
      label(ctx, part.label, px, py + 8, { size: 10.5, color: C.dim, mono: false, spacing: 0 });
      ctx.fillStyle = 'rgba(190, 240, 220, 0.1)';
      roundRect(ctx, px, py + 18, pw, 5, 2.5);
      ctx.fill();
      const ratio = clamp(part.value / 25, 0, 1);
      ctx.fillStyle = ratio >= 0.7 ? C.red : ratio >= 0.45 ? C.amber : C.blue;
      roundRect(ctx, px, py + 18, Math.max(2, pw * ratio), 5, 2.5);
      ctx.fill();
      label(ctx, part.value.toFixed(1), x + w - 18, py + 20, {
        size: 11, color: C.dim, align: 'right', spacing: 0,
      });
    });

    // 指数表
    const ty = iy + ih + 12;
    const th = y + L.rail.h - ty;
    card(x, ty, w, th);
    label(ctx, 'INDEX TABLE · 逐问指数', x + 18, ty + 22, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, '等级 + 需复核', x + w - 18, ty + 22, { size: 10, color: C.faint, align: 'right', spacing: 0.3 });

    questions.forEach((item, index) => {
      const rowY = ty + 52 + index * 30;
      const active = q && q.id === item.id;
      if (active) {
        ctx.fillStyle = 'rgba(77, 163, 255, 0.12)';
        roundRect(ctx, x + 10, rowY - 13, w - 20, 27, 4);
        ctx.fill();
      }
      const itemTone = levelTone(item.score.index);
      label(ctx, item.id, x + 20, rowY, { size: 11, color: active ? '#bfe0ff' : C.dim, spacing: 0.4 });
      label(ctx, item.type === 'key' ? '关键' : '基线', x + 66, rowY, { size: 9.5, color: C.faint, spacing: 0.2 });
      label(ctx, `${item.counts.micro + item.counts.asymmetry + item.counts.suppressed} 条事件`, x + 120, rowY, {
        size: 9.5, color: C.faint, spacing: 0.1,
      });
      label(ctx, itemTone.label, x + w - 92, rowY, { size: 10, color: itemTone.color, align: 'right', spacing: 0.2 });
      label(ctx, String(item.score.index).padStart(3, '0'), x + w - 20, rowY, {
        size: 12, color: C.text, align: 'right', spacing: 0,
      });
    });
  }

  /* ---------- 时间轴 ---------- */

  function drawTimeline(t) {
    const { x, y, w, h } = L.timeline;
    ctx.fillStyle = 'rgba(10, 26, 22, 0.6)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = C.line;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
    ctx.stroke();

    const pad = 20;
    label(ctx, 'TIMELINE · 基线段 / 提问 / 回答 / 微表情 / 声音压力', x + pad, y + 20, {
      size: 10, color: C.dim, spacing: 0.9,
    });
    label(ctx, `${fmtCs(t)} / ${fmtCs(duration)}`, x + w - pad, y + 20, {
      size: 13, color: C.text, align: 'right', spacing: 0.5,
    });

    const bx = x + pad;
    const bw = w - pad * 2;
    const bandY = y + 40;
    const bandH = 34;
    const microY = bandY + bandH + 18;
    const voiceY = microY + 26;

    // 基线段
    const baselineEnd = model?.features?.segments?.baseline?.end ?? 22;
    ctx.fillStyle = 'rgba(169, 194, 184, 0.5)';
    roundRect(ctx, bx, bandY, (baselineEnd / duration) * bw, bandH, 3);
    ctx.fill();
    label(ctx, 'BASELINE', bx + 8, bandY + 11, { size: 9, color: 'rgba(5,14,12,0.85)', spacing: 0.8 });

    questions.forEach((q) => {
      const qx = bx + (q.start / duration) * bw;
      const qw = ((q.end - q.start) / duration) * bw;
      const tone = levelTone(q.score.index);
      const askW = ((q.askEnd - q.askStart) / duration) * bw;
      ctx.fillStyle = tone.color;
      ctx.globalAlpha = 0.62;
      ctx.fillRect(qx, bandY, qw, bandH);
      ctx.globalAlpha = 1;
      // 提问段斜纹
      ctx.save();
      ctx.beginPath();
      ctx.rect(qx, bandY, askW, bandH);
      ctx.clip();
      ctx.strokeStyle = 'rgba(3, 11, 9, 0.28)';
      ctx.lineWidth = 3;
      for (let i = -bandH; i < askW + bandH; i += 8) {
        ctx.beginPath();
        ctx.moveTo(qx + i, bandY + bandH);
        ctx.lineTo(qx + i + bandH, bandY);
        ctx.stroke();
      }
      ctx.restore();
      label(ctx, `${q.id} ${tone.label} ${q.score.index}`, qx + 7, bandY + 11, {
        size: 9, color: 'rgba(4,16,13,0.9)', spacing: 0.2,
      });
      label(ctx, q.type === 'key' ? '关键' : '基线', qx + 7, bandY + 25, {
        size: 8, color: 'rgba(4,16,13,0.72)', spacing: 0.2,
      });
    });

    // 微表情热点
    events.forEach((event) => {
      const ex = bx + (event.t / duration) * bw;
      ctx.save();
      ctx.translate(ex, microY);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = event.kind === 'micro' ? C.amber : event.kind === 'asymmetry' ? '#ffd77a' : C.red;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    });

    // 声音压力点
    voice.filter((point) => point.kind !== 'pause').forEach((point) => {
      const vx = bx + (point.t / duration) * bw;
      ctx.fillStyle = C.blue;
      ctx.beginPath();
      ctx.arc(vx, voiceY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    voice.filter((point) => point.kind === 'pause').forEach((point) => {
      const vx = bx + (point.t / duration) * bw;
      const vw = Math.max(2, (point.value / duration) * bw);
      ctx.fillStyle = 'rgba(77, 163, 255, 0.28)';
      ctx.fillRect(vx, voiceY - 3, vw, 6);
    });

    label(ctx, 'AU 事件', bx, microY - 12, { size: 9, color: C.amber, spacing: 0.6 });
    label(ctx, '声音压力', bx, voiceY + 18, { size: 9, color: C.blue, spacing: 0.6 });

    // 播放头
    const px = bx + (t / duration) * bw;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, bandY - 6);
    ctx.lineTo(px, voiceY + 22);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, bandY - 8, 4, 0, Math.PI * 2);
    ctx.fill();

    // 刻度
    const tickY = y + h - 26;
    for (let i = 0; i <= 6; i += 1) {
      const tx = bx + (i / 6) * bw;
      ctx.strokeStyle = 'rgba(190, 240, 220, 0.16)';
      ctx.beginPath();
      ctx.moveTo(tx, tickY - 4);
      ctx.lineTo(tx, tickY);
      ctx.stroke();
      label(ctx, `${Math.round((i / 6) * duration)}s`, tx, tickY + 12, {
        size: 9, color: C.faint, align: i === 0 ? 'left' : (i === 6 ? 'right' : 'center'), spacing: 0.2,
      });
    }

    label(ctx, '红黄绿仅表示模拟指数等级；事件与读数来自 2 fps blendshape 与 100ms 声学网格', x + w - pad, y + h - 30, {
      size: 9, color: C.faint, align: 'right', spacing: 0.2,
    });
  }

  /* ---------- 片尾 ---------- */

  function drawClosing() {
    ctx.fillStyle = '#030d0a';
    ctx.fillRect(0, 0, INTERROGATION_FILM.width, INTERROGATION_FILM.height);

    const g = ctx.createRadialGradient(INTERROGATION_FILM.width / 2, 420, 90, INTERROGATION_FILM.width / 2, 420, 820);
    g.addColorStop(0, 'rgba(240, 180, 41, 0.1)');
    g.addColorStop(1, 'rgba(3, 13, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, INTERROGATION_FILM.width, INTERROGATION_FILM.height);

    label(ctx, 'MICRO-EXPRESSION SIMULATOR · FICTIONAL DEMO', INTERROGATION_FILM.width / 2, 196, {
      size: 12, color: '#ffd77a', align: 'center', spacing: 2.2,
    });

    ctx.strokeStyle = 'rgba(240, 180, 41, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(INTERROGATION_FILM.width / 2 - 44, 244);
    ctx.lineTo(INTERROGATION_FILM.width / 2 + 44, 244);
    ctx.stroke();

    bodyText(ctx, '虚构演示，不构成真实判断', INTERROGATION_FILM.width / 2, 348, {
      size: 62, weight: 600, align: 'center',
    });

    font(ctx, 27, 400, false);
    ctx.fillStyle = C.amber;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('所有 0–100 指数均为规则模拟，不代表真实说谎概率', INTERROGATION_FILM.width / 2, 424);

    bodyText(ctx, '本片不使用真实人物素材，不用于真实审讯、招聘等场景。', INTERROGATION_FILM.width / 2, 478, {
      size: 18, color: C.dim, align: 'center',
    });

    const facts = [
      ['面部帧', `${model?.faceMeta?.frames || 0} 帧 / 检出 ${model?.faceMeta?.detected || 0}`],
      ['检出率', `${Math.round((model?.faceMeta?.detectionRate || 0) * 100)}%`],
      ['AU 事件', `${events.length} 个（微表情 ${model?.microCounts?.micro || 0}）`],
      ['声音网格', `${model?.audioMeta?.samples || 0} × 100ms`],
    ];
    const boxW = 1080;
    const bx = (INTERROGATION_FILM.width - boxW) / 2;
    const by = 560;
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + boxW, by);
    ctx.stroke();
    facts.forEach(([key, value], index) => {
      const cellW = boxW / facts.length;
      const cx = bx + cellW * index + cellW / 2;
      label(ctx, key, cx, by + 32, { size: 9.5, color: C.faint, align: 'center', spacing: 1.3 });
      bodyText(ctx, value, cx, by + 60, { size: 16, color: C.text, align: 'center' });
      if (index > 0) {
        ctx.strokeStyle = C.line;
        ctx.beginPath();
        ctx.moveTo(bx + cellW * index, by + 18);
        ctx.lineTo(bx + cellW * index, by + 74);
        ctx.stroke();
      }
    });
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(bx, by + 96);
    ctx.lineTo(bx + boxW, by + 96);
    ctx.stroke();

    bodyText(ctx, '读数来源：MediaPipe Face Landmarker（478 关键点 / 52 blendshape）与 16kHz 声学特征。', INTERROGATION_FILM.width / 2, 724, {
      size: 16, color: C.dim, align: 'center',
    });
    bodyText(ctx, '如用于研究，请先完成设备校准、基线采集与伦理审查，并保留人工复核环节。', INTERROGATION_FILM.width / 2, 758, {
      size: 14, color: C.faint, align: 'center',
    });

    label(ctx, '本地导出 · 无外部依赖 · 片尾固定 3.6 秒免责页', INTERROGATION_FILM.width / 2, 1006, {
      size: 10, color: C.faint, align: 'center', spacing: 1.5,
    });
  }

  function draw(t, { closing = false } = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, INTERROGATION_FILM.width, INTERROGATION_FILM.height);
    if (closing) {
      drawClosing();
      return;
    }
    const time = clamp(t, 0, duration);
    drawBackdrop();
    drawStage(time);
    drawRail(time);
    drawTimeline(time);
    drawHeader(time);
  }

  return {
    draw,
    duration,
    film: INTERROGATION_FILM,
    closing: INTERROGATION_FILM.closing,
  };
}
