/* ==========================================================================
   成片合成器（1920×1080 / 30fps 画布）
   把视频舞台（含人脸框、引线标签、屏内字幕）、右栏证据卡、
   时间轴与编号特写合成到一张画布；片尾 3 秒免责页。
   所有读数都来自当前分析的描述性特征，不做任何判断。
   ========================================================================== */

import { narrationAt, narrationTokens } from './narration.js';
import { cueAt } from '../subtitles.js';

export const FILM = { width: 1920, height: 1080, fps: 30, closing: 3 };

const C = {
  bg: '#081512',
  header: '#0A1A16',
  panel: '#10241F',
  panelSoft: '#132C25',
  line: 'rgba(190, 240, 220, 0.14)',
  lineStrong: 'rgba(190, 240, 220, 0.26)',
  text: '#EAF5F0',
  dim: '#93AFA5',
  faint: '#5E7C72',
  mint: '#6EE7B7',
  cyan: '#4FD1C5',
  amber: '#F5C567',
  coral: '#E8836F',
  ink: '#06110E',
};

const FONT = '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
const MONO = '"Geist Mono", "SFMono-Regular", ui-monospace, Menlo, monospace';

const L = {
  margin: 44,
  headerH: 64,
  stage: { x: 44, y: 84, w: 1172, h: 659 },
  rail: { x: 1236, y: 84, w: 640, h: 659 },
  timeline: { x: 44, y: 772, w: 1832, h: 264 },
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

function fmtCs(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

function sampleAt(series, step, t) {
  if (!series?.length) return null;
  const index = Math.round(t / (step || 0.1));
  const value = series[clamp(index, 0, series.length - 1)];
  return Number.isFinite(value) ? value : null;
}

/* ==========================================================================
   合成器
   ========================================================================== */

export function createComposer({ canvas, video, analysis, clip, narration, options }) {
  const ctx = canvas.getContext('2d');
  canvas.width = FILM.width;
  canvas.height = FILM.height;

  const state = {
    rail: options?.rail !== false,
    subtitles: options?.subtitles !== false,
    transcript: options?.transcript || null,
  };

  const track = analysis?.faceTrack || {};
  const voice = analysis?.voice || {};
  const duration = analysis?.duration || clip?.duration || 1;

  const boxAt = (t) => sampleBox(t);
  const rollAt = (t) => sampleAt(track.roll, track.step, t) ?? 0;
  const lipAt = (t) => sampleAt(track.lip, track.step, t);
  const pitchAt = (t) => sampleAt(voice.pitch, voice.step, t);
  const dbfsAt = (t) => sampleAt(analysis?.dbfs, 0.1, t);
  const waveform = analysis?.waveform || { step: 0.02, values: [] };
  const medianPitch = analysis?.pitchStats?.median ?? null;
  const silences = analysis?.silences || [];
  const closeups = analysis?.highlights || [];

  function sampleBox(t) {
    const list = track.box;
    if (!list?.length) return { x: 0.27, y: 0.09, w: 0.46, h: 0.82 };
    const index = clamp(Math.round(t / (track.step || 0.1)), 0, list.length - 1);
    return list[index] || list[0];
  }

  function emphasisNear(t) {
    const list = analysis?.emphasis || [];
    if (!list.length) return null;
    const hit = list.find((e) => Math.abs(e.t - t) <= 1.3);
    return hit || null;
  }

  /* ---------- 视频映射 ---------- */

  function stageRect() {
    return state.rail
      ? L.stage
      : { x: 0, y: 0, w: FILM.width, h: FILM.height };
  }

  function videoRect() {
    const { x, y, w, h } = stageRect();
    const vw = video?.videoWidth || 1280;
    const vh = video?.videoHeight || 720;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    return { x: x + (w - dw) / 2, y: y + (h - dh) / 2, w: dw, h: dh, scale };
  }

  /* ---------- 基础层 ---------- */

  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, FILM.height);
    g.addColorStop(0, '#0B1B17');
    g.addColorStop(1, '#06100D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FILM.width, FILM.height);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < FILM.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, FILM.height);
      ctx.stroke();
    }
  }

  function drawHeader(t) {
    ctx.fillStyle = C.header;
    ctx.fillRect(0, 0, FILM.width, L.headerH);
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(0, L.headerH + 0.5);
    ctx.lineTo(FILM.width, L.headerH + 0.5);
    ctx.stroke();

    const markX = L.margin;
    const markY = 16;
    ctx.fillStyle = C.mint;
    roundRect(ctx, markX, markY, 32, 32, 8);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(markX + 6, markY + 16);
    ctx.lineTo(markX + 11, markY + 16);
    ctx.lineTo(markX + 14, markY + 9);
    ctx.lineTo(markX + 18, markY + 24);
    ctx.lineTo(markX + 21, markY + 13);
    ctx.lineTo(markX + 24, markY + 18);
    ctx.lineTo(markX + 26, markY + 16);
    ctx.stroke();

    bodyText(ctx, '访谈表达节奏观察', markX + 44, 27, { size: 18, weight: 600 });
    label(ctx, 'INTERVIEW INSIGHT · FILM', markX + 44, 45, { size: 9.5, color: C.faint, spacing: 1.6 });

    ctx.strokeStyle = C.lineStrong;
    ctx.beginPath();
    ctx.moveTo(370.5, 18);
    ctx.lineTo(370.5, 46);
    ctx.stroke();

    bodyText(ctx, clip?.title || analysis?.clipTitle || '', 392, 33, { size: 17, color: C.dim });

    // 右侧：常驻判断胶囊 + 时间码
    const pillText = `${analysis.synthetic ? '合成样片 · ' : ''}本片段不作出判断`;
    font(ctx, 12, 500, true);
    const pillW = ctx.measureText(pillText).width + 30;
    const pillX = FILM.width - L.margin - 190 - pillW;
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.5)';
    roundRect(ctx, pillX, 18, pillW, 28, 14);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.arc(pillX + 13, 32, 3, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, pillText, pillX + 21, 32.5, { size: 11, color: C.mint, spacing: 0.4 });

    label(ctx, `${fmtCs(t)} / ${fmtCs(duration)}`, FILM.width - L.margin, 32.5, {
      size: 15, color: C.text, align: 'right', spacing: 0.6,
    });
  }

  /* ---------- 舞台 ---------- */

  function drawStage(t) {
    const { x, y, w, h } = stageRect();
    const radius = state.rail ? 10 : 0;
    ctx.save();
    roundRect(ctx, x, y, w, h, radius);
    ctx.clip();

    ctx.fillStyle = '#08110F';
    ctx.fillRect(x, y, w, h);

    const rect = videoRect();
    if (video && video.readyState >= 2) {
      try {
        ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
      } catch {
        drawVideoPlaceholder(x, y, w, h);
      }
    } else {
      drawVideoPlaceholder(x, y, w, h);
    }

    // 顶部渐隐，保证角标可读
    const top = ctx.createLinearGradient(0, y, 0, y + 90);
    top.addColorStop(0, 'rgba(5, 14, 12, 0.72)');
    top.addColorStop(1, 'rgba(5, 14, 12, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(x, y, w, 90);

    // 角标
    label(ctx, analysis.synthetic ? '合成样片 · 真实视频 · 预置特征' : '上传素材 · 本地计算', x + 16, y + 22, {
      size: 10, color: C.dim, spacing: 0.9,
    });
    label(ctx, 'TRACK · LOCAL', x + 16, y + 40, { size: 9, color: C.faint, spacing: 1.4 });
    label(ctx, '● LIVE', x + w - 16, y + 22, { size: 10, color: C.cyan, align: 'right', spacing: 1 });

    drawFaceOverlay(rect, t, x, y, w, h);
    drawSubtitle(t, x, y, w, h);

    ctx.restore();

    if (!state.rail) {
      drawStageOnlyChrome(t, w);
      return;
    }

    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
    ctx.stroke();
  }

  function drawStageOnlyChrome(t, w) {
    const pillText = '本片段不作出判断 · 技术演示';
    font(ctx, 13, 500, true);
    const pillW = ctx.measureText(pillText).width + 32;
    const pillX = w - 28 - pillW;
    ctx.fillStyle = 'rgba(6, 17, 14, 0.72)';
    roundRect(ctx, pillX, 24, pillW, 32, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.5)';
    roundRect(ctx, pillX, 24, pillW, 32, 16);
    ctx.stroke();
    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.arc(pillX + 15, 40, 3.5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, pillText, pillX + 24, 40.5, { size: 11.5, color: C.mint, spacing: 0.6 });
    label(ctx, `${fmtCs(t)} / ${fmtCs(duration)}`, w - 28, 76, {
      size: 15, color: C.text, align: 'right', spacing: 0.6,
    });
  }

  function drawVideoPlaceholder(x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#0E241E');
    g.addColorStop(1, '#0A1A16');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    bodyText(ctx, '画面加载中…', x + w / 2, y + h / 2, { size: 18, color: C.faint, align: 'center' });
  }

  function drawFaceOverlay(rect, t, clipX, clipY, clipW, clipH) {
    const box = boxAt(t);
    const bx = rect.x + box.x * rect.w;
    const by = rect.y + box.y * rect.h;
    const bw = box.w * rect.w;
    const bh = box.h * rect.h;

    const arm = clamp(Math.min(bw, bh) * 0.16, 22, 58);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.88)';
    ctx.lineWidth = 2;
    const corners = [
      [bx, by, 1, 1], [bx + bw, by, -1, 1],
      [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1],
    ];
    corners.forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * arm);
      ctx.stroke();
    });

    const eyeX = bx + bw * 0.62;
    const eyeY = by + bh * 0.42;
    const mouthX = bx + bw * 0.5;
    const mouthY = by + bh * 0.76;
    const roll = rollAt(t) ?? 0;
    const lip = lipAt(t);
    const vw = video?.videoWidth || 1280;
    const mouthFlow = lip !== null ? Math.abs((lipAt(t) ?? 0) - (lipAt(Math.max(0, t - 0.1)) ?? 0)) * bw * 0.42 : null;

    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mouthX, mouthY, 3, 0, Math.PI * 2);
    ctx.fill();

    const rightRoom = clipX + clipW - (bx + bw);
    const useRight = rightRoom > 150;
    const edgeX = useRight ? bx + bw : bx;
    const dir = useRight ? 1 : -1;

    const drawTag = (text, fromX, fromY, toX, toY) => {
      font(ctx, 13, 600, true);
      const padX = 8;
      const width = ctx.measureText(text).width + padX * 2;
      const height = 24;
      const lx = dir > 0 ? toX + 6 : toX - 6 - width;
      const ly = toY - height / 2;
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(dir > 0 ? lx : lx + width, toY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(6, 17, 14, 0.86)';
      roundRect(ctx, lx, ly, width, height, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.45)';
      roundRect(ctx, lx, ly, width, height, 4);
      ctx.stroke();
      ctx.fillStyle = C.mint;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx + padX, ly + height / 2 + 0.5);
    };

    drawTag(`${roll >= 0 ? '+' : ''}${roll.toFixed(1)}°`, eyeX, eyeY, edgeX, eyeY);
    drawTag(
      mouthFlow === null ? 'MOUTH — px/fr' : `MOUTH ${mouthFlow.toFixed(1)} px/fr`,
      mouthX, mouthY, edgeX, Math.min(clipY + clipH - 70, mouthY + 26),
    );

    if (vw && analysis.compute?.face === 'mock') {
      label(ctx, 'FACE · SIMULATED', bx, by - 14, { size: 9, color: C.amber, spacing: 1.2 });
    }
  }

  function drawSubtitle(t, x, y, w, h) {
    if (!state.subtitles || !narration) return;
    const line = narrationAt(narration, t);
    if (!line) return;

    const maxWidth = w - 200;
    const tokens = narrationTokens(line);
    const size = 24;
    font(ctx, size, 500, false);
    const space = ctx.measureText(' ').width;

    // 逐字换行（中英混排）
    const rows = [];
    let row = { width: 0, tokens: [] };
    tokens.forEach((token) => {
      for (const char of token.text) {
        const cw = ctx.measureText(char).width;
        if (row.width + cw > maxWidth && row.tokens.length) {
          rows.push(row);
          row = { width: 0, tokens: [] };
        }
        const last = row.tokens[row.tokens.length - 1];
        if (last && last.em === token.em) {
          last.text += char;
        } else {
          row.tokens.push({ text: char, em: token.em });
        }
        row.width += cw;
      }
    });
    if (row.tokens.length) rows.push(row);

    const lineH = size * 1.42;
    const labelH = 20;
    const barH = rows.length * lineH + 40 + labelH;
    const barY = y + h - barH - 26;
    const grad = ctx.createLinearGradient(0, barY - 16, 0, y + h);
    grad.addColorStop(0, 'rgba(5, 14, 12, 0)');
    grad.addColorStop(0.4, 'rgba(5, 14, 12, 0.82)');
    grad.addColorStop(1, 'rgba(5, 14, 12, 0.94)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, barY - 16, w, y + h - barY + 16);

    // 解说标记
    label(ctx, '解说 · VOICE-OVER (TEXT)', x + 22, barY + 10, { size: 9, color: C.mint, spacing: 1.2 });

    rows.forEach((r, index) => {
      const totalW = r.tokens.reduce((sum, token) => {
        font(ctx, size, 500, false);
        return sum + ctx.measureText(token.text).width;
      }, 0);
      let cx = x + (w - totalW) / 2;
      const cy = barY + labelH + 30 + index * lineH;
      r.tokens.forEach((token) => {
        font(ctx, size, token.em ? 600 : 500, false);
        ctx.fillStyle = token.em ? C.mint : C.text;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(token.text, cx, cy);
        cx += ctx.measureText(token.text).width;
      });
      void space;
    });

    // 原话轨：真实转写 > 合成脚本 > 未提供转写
    const cue = state.transcript ? cueAt(state.transcript.cues, t) : null;
    const segment = (analysis.segments || []).find((s) => t >= s.start && t < s.end);
    const caption = cue
      ? cue.text
      : (analysis.script && segment ? segment.caption.replace(/[{}]/g, '') : null);
    const prefix = cue
      ? (state.transcript?.source === 'speech' ? '识别转写：' : '导入字幕：')
      : (analysis.script && segment ? '原话（合成脚本）：' : '');
    font(ctx, 15, 400, false);
    ctx.fillStyle = cue ? 'rgba(234, 245, 240, 0.62)' : 'rgba(234, 245, 240, 0.45)';
    ctx.textAlign = 'center';
    ctx.fillText(
      caption ? `${prefix}${caption}` : '未提供转写',
      x + w / 2,
      y + h - (state.rail ? 8 : 24),
    );
  }

  /* ---------- 右栏证据卡 ---------- */

  function drawRail(t) {
    if (!state.rail) return;
    const { x, y, w, h } = L.rail;

    // 胶囊
    const pillText = '本片段不作出判断 · DESCRIPTIVE';
    font(ctx, 11, 500, true);
    const pillW = ctx.measureText(pillText).width + 26;
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.36)';
    roundRect(ctx, x, y, pillW, 26, 13);
    ctx.stroke();
    label(ctx, pillText, x + 13, y + 13.5, { size: 10.5, color: C.mint, spacing: 0.6 });

    drawEventCard(t, x, y + 38, w, 184);
    drawPitchCard(t, x, y + 236, w, 190);
    drawCropCard(t, x, y + 438, w, h - 438);
  }

  function card(x, y, w, h, { accent = false } = {}) {
    ctx.fillStyle = C.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
    ctx.stroke();
    if (accent) {
      ctx.fillStyle = C.mint;
      roundRect(ctx, x + 1, y + 14, 3, h - 28, 1.5);
      ctx.fill();
    }
  }

  function drawEventCard(t, x, y, w, h) {
    card(x, y, w, h, { accent: true });
    const hit = emphasisNear(t);
    const pad = 18;
    label(ctx, 'EVENT · 事件读数', x + pad, y + 20, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, fmtCs(hit ? hit.t : t), x + w - pad, y + 20, { size: 11, color: C.dim, align: 'right', spacing: 0.4 });

    if (hit) {
      label(ctx, `EMPHASIS · ${hit.segment?.speaker?.replace(/（.*?）/g, '') || '强调'}`, x + pad, y + 44, {
        size: 9.5, color: C.mint, spacing: 1.2,
      });
      bodyText(ctx, `强调词「${hit.word}」`, x + pad, y + 76, { size: 26, weight: 600 });

      const peak = Math.round(hit.peak);
      const median = Math.round(hit.median);
      bodyText(ctx, `基频 ${peak} Hz，比全段中位数 ${median} Hz 高约 ${hit.deltaPct}%。`,
        x + pad, y + 112, { size: 14.5, color: C.dim });

      const next = (analysis.events || [])
        .filter((e) => e.type === 'pause_gap' && e.t >= hit.t && e.t <= hit.t + 4)[0];
      bodyText(ctx, next
        ? `其后 ${fmtCs(next.t)} 有 ${next.dur.toFixed(1)} 秒停顿；仅记录节奏，不解释原因。`
        : '仅记录声学读数，不解释成因。', x + pad, y + 138, { size: 14, color: C.faint });

      ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
      roundRect(ctx, x + pad, y + h - 34, 132, 24, 12);
      ctx.stroke();
      label(ctx, `定位 ${fmtCs(hit.t)} →`, x + pad + 12, y + h - 21.5, { size: 10.5, color: C.mint, spacing: 0.4 });
    } else {
      label(ctx, 'READOUT · 当前时间点', x + pad, y + 44, { size: 9.5, color: C.cyan, spacing: 1.2 });
      bodyText(ctx, '当前时间点读数', x + pad, y + 76, { size: 24, weight: 600 });
      const pitch = pitchAt(t);
      bodyText(ctx, `基频 ${pitch ? Math.round(pitch) : '—'} Hz；${medianPitch ? `全段中位数 ${Math.round(medianPitch)} Hz` : ''}。`,
        x + pad, y + 112, { size: 14.5, color: C.dim });
      bodyText(ctx, '该时间点不在任何特写窗口内。', x + pad, y + 138, { size: 14, color: C.faint });
      ctx.strokeStyle = C.line;
      roundRect(ctx, x + pad, y + h - 34, 132, 24, 12);
      ctx.stroke();
      label(ctx, '定位当前时间 →', x + pad + 12, y + h - 21.5, { size: 10.5, color: C.dim, spacing: 0.4 });
    }
  }

  function drawPitchCard(t, x, y, w, h) {
    card(x, y, w, h);
    const pad = 18;
    label(ctx, 'VOICE PITCH · 音高', x + pad, y + 20, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, 'Speaker baseline', x + w - pad, y + 20, { size: 10, color: C.faint, align: 'right', spacing: 0.4 });

    const value = pitchAt(t);
    const pitch = value ?? medianPitch ?? 0;
    const deltaPct = medianPitch ? Math.round(((pitch - medianPitch) / medianPitch) * 100) : 0;

    const cx = x + 128;
    const cy = y + 128;
    const radius = 78;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(190, 240, 220, 0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
    ctx.stroke();

    const ratio = clamp((pitch - 80) / 150, 0.02, 1);
    ctx.strokeStyle = C.mint;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI + Math.PI * ratio);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 刻度
    for (let i = 0; i <= 10; i += 1) {
      const angle = Math.PI + (Math.PI * i) / 10;
      const inner = radius - 18;
      const outer = radius - 12;
      ctx.strokeStyle = i % 5 === 0 ? 'rgba(234, 245, 240, 0.4)' : 'rgba(234, 245, 240, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }

    font(ctx, 40, 600, false);
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pitch ? String(Math.round(pitch)) : '—', cx, cy - 10);
    label(ctx, 'Hz', cx, cy + 18, { size: 11, color: C.faint, align: 'center', spacing: 1 });
    label(ctx, '80', cx - radius, cy + 14, { size: 9, color: C.faint, align: 'center' });
    label(ctx, '230', cx + radius, cy + 14, { size: 9, color: C.faint, align: 'center' });

    const rx = x + w - pad;
    font(ctx, 40, 600, false);
    ctx.fillStyle = deltaPct === 0 ? C.dim : C.mint;
    ctx.textAlign = 'right';
    ctx.fillText(`${deltaPct > 0 ? '+' : ''}${deltaPct}%`, rx, y + 88);
    label(ctx, `vs. ${Math.round(medianPitch || 0)} Hz median`, rx, y + 112, { size: 10, color: C.faint, align: 'right', spacing: 0.4 });

    // dBFS 电平
    const dbfs = dbfsAt(t);
    label(ctx, 'LEVEL', x + pad, y + h - 30, { size: 9.5, color: C.faint, spacing: 1.2 });
    bodyText(ctx, dbfs === null ? '— dBFS' : `${dbfs.toFixed(1)} dBFS`, x + pad + 44, y + h - 30, {
      size: 13, color: C.dim, weight: 500,
    });
    const barX = x + 176;
    const barW = w - 176 - pad;
    const cells = 20;
    const cellW = (barW - (cells - 1) * 3) / cells;
    const filled = dbfs === null ? 0 : Math.round(clamp((dbfs + 60) / 60, 0, 1) * cells);
    for (let i = 0; i < cells; i += 1) {
      ctx.fillStyle = i < filled ? (i > cells - 4 ? C.mint : C.cyan) : 'rgba(190, 240, 220, 0.12)';
      roundRect(ctx, barX + i * (cellW + 3), y + h - 36, cellW, 12, 2);
      ctx.fill();
    }
  }

  function drawCropCard(t, x, y, w, h) {
    card(x, y, w, h);
    const pad = 18;
    label(ctx, 'FACE TRACKING · 面部切片', x + pad, y + 20, { size: 10, color: C.faint, spacing: 1.1 });
    label(ctx, `LIVE CROP · ${analysis.compute?.face === 'mock' ? '预置' : '本地'}`, x + w - pad, y + 20, {
      size: 9.5, color: C.faint, align: 'right', spacing: 0.8,
    });

    const box = boxAt(t);
    const vw = video?.videoWidth || 1280;
    const vh = video?.videoHeight || 720;
    const vbx = box.x * vw;
    const vby = box.y * vh;
    const vbw = box.w * vw;
    const vbh = box.h * vh;

    const thumbW = (w - pad * 2 - 12) / 2;
    const thumbH = (thumbW * 9) / 16;
    // 与工作台切片同一套取景：以面部关键点为中心，16:9 裁剪
    const keypoints = analysis.faceTrack?.keypoints || { eyeY: 0.5, mouthY: 0.91 };
    const eyeW = vbw * 0.8;
    const eyeH = (eyeW * 9) / 16;
    const mouthW = vbw * 0.56;
    const mouthH = (mouthW * 9) / 16;
    const eyeCy = vby + vbh * keypoints.eyeY;
    const mouthCy = vby + vbh * keypoints.mouthY;
    const clampRect = ([sx, sy, sw, sh]) => {
      const cw = Math.min(sw, vw);
      const ch = Math.min(sh, vh);
      return [clamp(sx, 0, vw - cw), clamp(sy, 0, vh - ch), cw, ch];
    };
    const thumbs = [
      {
        key: 'eye',
        label: 'EYE',
        crop: clampRect([vbx + vbw * 0.1, eyeCy - eyeH / 2, eyeW, eyeH]),
      },
      {
        key: 'mouth',
        label: 'MOUTH',
        crop: clampRect([vbx + vbw * 0.22, mouthCy - mouthH / 2, mouthW, mouthH]),
      },
    ];

    const roll = rollAt(t) ?? 0;
    const lip = lipAt(t);
    const flow = lip === null ? null : Math.abs(lip - (lipAt(Math.max(0, t - 0.1)) ?? 0)) * vbw * 0.42;

    thumbs.forEach((thumb, index) => {
      const tx = x + pad + index * (thumbW + 12);
      const ty = y + 38;
      ctx.fillStyle = '#0A1A16';
      ctx.fillRect(tx, ty, thumbW, thumbH);
      if (video && video.readyState >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx, ty, thumbW, thumbH);
        ctx.clip();
        const [sx, sy, sw, sh] = thumb.crop;
        try {
          ctx.drawImage(video, sx, sy, Math.max(1, sw), Math.max(1, sh), tx, ty, thumbW, thumbH);
        } catch { /* 视频尚未就绪 */ }
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(79, 209, 197, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, thumbW - 1, thumbH - 1);
      label(ctx, thumb.label, tx + 6, ty + thumbH - 10, { size: 8.5, color: C.cyan, spacing: 1 });

      const metricY = ty + thumbH + 20;
      bodyText(ctx, thumb.key === 'eye' ? 'Lens tilt' : 'Mouth flow', tx, metricY, { size: 13, color: C.dim });
      bodyText(ctx,
        thumb.key === 'eye'
          ? `${roll >= 0 ? '+' : ''}${roll.toFixed(1)}°`
          : (flow === null ? '— px/fr' : `${flow.toFixed(1)} px/fr`),
        tx, metricY + 22, { size: 16, weight: 500, color: thumb.key === 'eye' ? C.cyan : C.coral });
    });

    label(ctx, '抽帧对齐：2 fps · 100ms 网格', x + pad, y + h - 16, { size: 9, color: C.faint, spacing: 0.6 });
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
    label(ctx, 'ANSWER AUDIO', x + pad, y + 18, { size: 10, color: C.dim, spacing: 1.2 });
    const legend = [
      { color: C.cyan, text: '波形' },
      { color: 'rgba(232, 131, 111, 0.45)', text: '静音区间' },
    ];
    let lx = x + 140;
    legend.forEach((item) => {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, y + 13, 12, 9);
      label(ctx, item.text, lx + 17, y + 18, { size: 9.5, color: C.faint, spacing: 0.4 });
      lx += 17 + item.text.length * 11 + 14;
    });
    label(ctx, '低于 −38 dBFS 且 ≥ 0.25 s', x + lx, y + 18, { size: 9, color: 'rgba(232, 131, 111, 0.8)', spacing: 0.2 });

    label(ctx, `${fmtCs(t)} / ${fmtCs(duration)}`, x + w - pad, y + 18, {
      size: 13, color: C.text, align: 'right', spacing: 0.5,
    });

    // 波形
    const waveY = y + 42;
    const waveH = 108;
    const waveX = x + pad;
    const waveW = w - pad * 2;
    ctx.strokeStyle = 'rgba(190, 240, 220, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(waveX, waveY + waveH);
    ctx.lineTo(waveX + waveW, waveY + waveH);
    ctx.stroke();

    const values = waveform.values || [];
    const step = waveform.step || 0.02;
    const columns = Math.floor(waveW);
    ctx.fillStyle = 'rgba(79, 209, 197, 0.62)';
    for (let i = 0; i < columns; i += 1) {
      const start = Math.floor((i / columns) * values.length);
      const end = Math.max(start + 1, Math.floor(((i + 1) / columns) * values.length));
      let peak = 0;
      for (let k = start; k < end && k < values.length; k += 1) {
        peak = Math.max(peak, Number(values[k]) || 0);
      }
      const barH = Math.max(1, peak * waveH);
      ctx.fillRect(waveX + i, waveY + waveH - barH, 1, barH);
    }

    // 静音区间
    silences.forEach((range) => {
      const sx = waveX + (range.start / duration) * waveW;
      const sw = Math.max(2, ((range.end - range.start) / duration) * waveW);
      ctx.fillStyle = 'rgba(232, 131, 111, 0.4)';
      ctx.fillRect(sx, waveY, sw, waveH);
      ctx.strokeStyle = 'rgba(232, 131, 111, 0.72)';
      ctx.strokeRect(sx + 0.5, waveY + 0.5, sw - 1, waveH - 1);
    });

    // 特写编号
    const closeY = waveY + waveH + 6;
    closeups.forEach((item, index) => {
      const cx = waveX + ((item.center ?? item.start) / duration) * waveW;
      const active = t >= item.start && t <= item.end + 0.4;
      ctx.strokeStyle = active ? C.amber : 'rgba(190, 240, 220, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 0.5, waveY);
      ctx.lineTo(cx + 0.5, closeY + 30);
      ctx.stroke();

      const numW = 34;
      const numH = 24;
      const nx = clamp(cx - numW / 2, waveX, waveX + waveW - numW);
      if (active) {
        ctx.fillStyle = C.amber;
        roundRect(ctx, nx, closeY, numW, numH, 4);
        ctx.fill();
        font(ctx, 13, 600, true);
        ctx.fillStyle = C.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(index + 1).padStart(2, '0'), nx + numW / 2, closeY + numH / 2 + 0.5);
      } else {
        ctx.strokeStyle = 'rgba(190, 240, 220, 0.22)';
        roundRect(ctx, nx, closeY, numW, numH, 4);
        ctx.stroke();
        label(ctx, String(index + 1).padStart(2, '0'), nx + numW / 2, closeY + numH / 2 + 0.5, {
          size: 12, color: C.dim, align: 'center', spacing: 0.4,
        });
      }
    });
    label(ctx, 'CLOSE-UPS · 编号特写', x + w - pad, closeY + 12, { size: 9.5, color: C.faint, align: 'right', spacing: 1.1 });

    // 播放头
    const px = waveX + (t / duration) * waveW;
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, waveY - 4);
    ctx.lineTo(px, closeY + 32);
    ctx.stroke();
    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.arc(px, waveY - 6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(6, 17, 14, 0.9)';
    roundRect(ctx, clamp(px - 34, waveX, waveX + waveW - 68), waveY - 30, 68, 18, 3);
    ctx.fill();
    label(ctx, fmtCs(t), clamp(px - 34, waveX, waveX + waveW - 68) + 34, waveY - 20.5, {
      size: 10, color: C.mint, align: 'center', spacing: 0.4,
    });

    // 刻度
    const tickY = y + h - 30;
    const tickCount = 8;
    for (let i = 0; i <= tickCount; i += 1) {
      const tx = waveX + (i / tickCount) * waveW;
      ctx.strokeStyle = 'rgba(190, 240, 220, 0.14)';
      ctx.beginPath();
      ctx.moveTo(tx, tickY - 4);
      ctx.lineTo(tx, tickY);
      ctx.stroke();
      label(ctx, `${Math.round((i / tickCount) * duration)}s`, tx, tickY + 12, {
        size: 9, color: C.faint, align: i === 0 ? 'left' : (i === tickCount ? 'right' : 'center'), spacing: 0.2,
      });
    }
  }

  /* ---------- 片尾 ---------- */

  function drawClosing() {
    ctx.fillStyle = '#07120F';
    ctx.fillRect(0, 0, FILM.width, FILM.height);

    const g = ctx.createRadialGradient(FILM.width / 2, 430, 80, FILM.width / 2, 430, 760);
    g.addColorStop(0, 'rgba(110, 231, 183, 0.09)');
    g.addColorStop(1, 'rgba(7, 18, 15, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FILM.width, FILM.height);

    label(ctx, 'INTERVIEW INSIGHT · 技术演示', FILM.width / 2, 210, {
      size: 12, color: C.mint, align: 'center', spacing: 2.4,
    });

    ctx.strokeStyle = 'rgba(110, 231, 183, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(FILM.width / 2 - 40, 268);
    ctx.lineTo(FILM.width / 2 + 40, 268);
    ctx.stroke();

    bodyText(ctx, narration?.closing?.title || '技术演示，不构成事实判断', FILM.width / 2, 372, {
      size: 62, weight: 600, align: 'center',
    });

    font(ctx, 28, 400, false);
    ctx.fillStyle = C.mint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(narration?.closing?.subtitle || '本片段不作出判断', FILM.width / 2, 452);

    bodyText(ctx, narration?.closing?.note || '合成样片 · 虚构人物与合成语音', FILM.width / 2, 520, {
      size: 17, color: C.dim, align: 'center',
    });

    const facts = [
      ['素材', analysis.synthetic ? '合成样片（虚构人物）' : '上传素材'],
      ['读数', `${Math.round(duration * 10)} 个 100ms 网格点`],
      ['特写', `${closeups.length} 个编号片段`],
      ['解读', '本地 Mock provider'],
    ];
    const boxW = 1080;
    const bx = (FILM.width - boxW) / 2;
    const by = 596;
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + boxW, by);
    ctx.stroke();
    facts.forEach(([key, value], index) => {
      const cellW = boxW / facts.length;
      const cx = bx + cellW * index + cellW / 2;
      label(ctx, key, cx, by + 34, { size: 9.5, color: C.faint, align: 'center', spacing: 1.4 });
      bodyText(ctx, value, cx, by + 62, { size: 16, color: C.text, align: 'center' });
      if (index > 0) {
        ctx.strokeStyle = C.line;
        ctx.beginPath();
        ctx.moveTo(bx + cellW * index, by + 20);
        ctx.lineTo(bx + cellW * index, by + 76);
        ctx.stroke();
      }
    });
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    ctx.moveTo(bx, by + 96);
    ctx.lineTo(bx + boxW, by + 96);
    ctx.stroke();

    bodyText(ctx, '所有读数仅描述音高、停顿与画面动作，不用于判定真伪或可信度。', FILM.width / 2, 760, {
      size: 18, color: C.dim, align: 'center',
    });
    bodyText(ctx, '未上传原始音视频；成片在本机合成，不上传任何素材。', FILM.width / 2, 792, {
      size: 15, color: C.faint, align: 'center',
    });

    label(ctx, '本地导出 · 无外部依赖 · 解说以字幕呈现', FILM.width / 2, 1012, {
      size: 10, color: C.faint, align: 'center', spacing: 1.6,
    });
  }

  /* ---------- 对外 ---------- */

  function draw(t, { closing = false } = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, FILM.width, FILM.height);
    if (closing) {
      drawClosing();
      return;
    }
    if (state.rail) {
      drawBackdrop();
      drawStage(clamp(t, 0, duration));
      drawRail(clamp(t, 0, duration));
      drawTimeline(clamp(t, 0, duration));
      drawHeader(clamp(t, 0, duration));
    } else {
      drawStage(clamp(t, 0, duration));
    }
  }

  return {
    draw,
    duration,
    setOptions(patch) {
      Object.assign(state, patch || {});
    },
    getOptions: () => ({ ...state }),
    film: FILM,
  };
}

/* ==========================================================================
   环境能力检测（MP4 优先，否则 WebM；都不行则降级分镜包）
   ========================================================================== */

const MP4_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
  'video/mp4;codecs=avc1',
  'video/mp4',
];
const WEBM_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function detectRecordingSupport() {
  const hasRecorder = typeof window.MediaRecorder !== 'undefined';
  const hasCapture = typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  const canMp4 = hasRecorder && MP4_CANDIDATES.some((type) => {
    try { return window.MediaRecorder.isTypeSupported(type); } catch { return false; }
  });
  const canWebm = hasRecorder && WEBM_CANDIDATES.some((type) => {
    try { return window.MediaRecorder.isTypeSupported(type); } catch { return false; }
  });
  const mime = !hasRecorder ? null
    : (MP4_CANDIDATES.find((type) => {
        try { return window.MediaRecorder.isTypeSupported(type); } catch { return false; }
      }) || WEBM_CANDIDATES.find((type) => {
        try { return window.MediaRecorder.isTypeSupported(type); } catch { return false; }
      }) || null);

  return {
    recorder: hasRecorder,
    capture: hasCapture,
    mp4: canMp4,
    webm: canWebm,
    mime,
    format: canMp4 ? 'mp4' : (canWebm ? 'webm' : null),
    ok: hasRecorder && hasCapture && Boolean(mime),
    reason: !hasRecorder
      ? '当前浏览器没有 MediaRecorder，无法直接录制视频。'
      : !hasCapture
        ? '当前浏览器不支持 canvas.captureStream，无法录制画布。'
        : !mime
          ? '当前浏览器的 MediaRecorder 不支持 MP4 或 WebM 编码。'
          : '',
  };
}
