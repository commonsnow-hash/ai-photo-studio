/* ==========================================================================
   模型解读层
   - Provider 接口 + Mock 实现（默认）
   - 预留可配置适配器注册表；不读取密钥、不发起真实模型请求
   - 只发送 10 秒窗口聚合特征（≤200KB），绝不上传原始音视频
   ========================================================================== */

import { DISCLAIMER_FULL, MAX_PAYLOAD_BYTES, WINDOW_SEC } from './constants.js';
import { mean, median, quantile, round, std } from './grid.js';

/* ==========================================================================
   Provider 接口
   ========================================================================== */

export class InterpretationProvider {
  constructor(id) {
    this.id = id;
  }

  // eslint-disable-next-line no-unused-vars
  async interpret(payload, context) {
    throw new Error('InterpretationProvider.interpret 未实现');
  }
}

/* ==========================================================================
   Mock 实现
   ========================================================================== */

export class MockInterpretationProvider extends InterpretationProvider {
  constructor() {
    super('mock');
  }

  async interpret(payload, { signal } = {}) {
    // 模拟一次本地推理的延迟，便于演示加载状态；不发起任何网络请求。
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 220);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('aborted', 'AbortError'));
      }, { once: true });
    });

    const windows = payload.windows || [];
    if (!windows.length) {
      return {
        provider: 'mock-v1',
        summary: '本次未获得足够的窗口特征，无法生成描述性摘要。请检查素材是否包含可解码的画面与音轨。',
        observations: [],
        limitations: payload.limitations,
      };
    }

    const scored = windows.map((w) => ({
      ...w,
      salience:
        (w.faceActivity || 0) * 42 +
        (w.voiceVariability || 0) * 34 +
        Math.min(1, (w.pauseTotal || 0) / 2.5) * 18 +
        Math.min(1, (w.energyStd || 0) / 0.12) * 6,
    })).sort((a, b) => b.salience - a.salience);

    const top = scored.slice(0, 3).sort((a, b) => a.start - b.start);
    const average = mean(windows.map((w) => w.faceActivity || 0)) ?? 0;
    const pauseTotal = windows.reduce((sum, w) => sum + (w.pauseTotal || 0), 0);
    const speechRate = mean(windows.map((w) => w.speechRate).filter((v) => Number.isFinite(v)));

    const observations = top.map((w) => {
      const parts = [];
      if ((w.faceActivity || 0) > average * 1.15) parts.push('面部动作信号高于全段均值');
      if ((w.pauseTotal || 0) >= 0.6) parts.push(`累计停顿约 ${w.pauseTotal.toFixed(1)} 秒`);
      if ((w.voiceVariability || 0) > 0.35) parts.push('基频或近似语速的波动较明显');
      if (!parts.length) parts.push('多项信号在该窗口内同步变化');
      return {
        t: w.start,
        text: `${formatTime(w.start)}–${formatTime(w.end)}：${parts.join('，')}。该描述仅基于窗口聚合特征，需结合原始语境回看。`,
      };
    });

    const faceMean = Math.round(clamp(average * 160, 0, 100));
    const voiceMean = Math.round(clamp((mean(windows.map((w) => w.voiceVariability || 0)) ?? 0) * 120, 0, 100));
    const rhythmMean = Math.round(clamp((pauseTotal / Math.max(1, payload.duration)) * 140, 0, 100));

    const summary = [
      `本次共分析 ${windows.length} 个 10 秒窗口，素材时长 ${formatTime(payload.duration)}。`,
      top.length
        ? `波动较集中的时段出现在 ${top.map((w) => formatTime(w.start)).join('、')}，主要表现为${describeTop(top[0])}。`
        : '全段信号变化较平缓。',
      Number.isFinite(speechRate) ? `近似语速均值约 ${speechRate.toFixed(1)} 音节/秒，累计停顿约 ${pauseTotal.toFixed(1)} 秒。` : '',
      '以上均由本地 Mock 解读器根据描述性特征生成，不代表任何心理或事实判断。',
    ].filter(Boolean).join('');

    return {
      provider: 'mock-v1',
      summary,
      observations,
      dimensionHints: { face: faceMean, voice: voiceMean, rhythm: rhythmMean },
      limitations: payload.limitations,
      usedWindows: windows.length,
    };
  }
}

/* ==========================================================================
   Mock 解说稿：逐段字幕文案（本地模板，不调用任何模型）
   ========================================================================== */

MockInterpretationProvider.prototype.narrate = async function narrate(context = {}) {
  const duration = Math.max(1, context.duration || 0);
  const highlights = (context.highlights || []).slice(0, 5);
  const emphasis = context.emphasis || [];
  const pauses = context.pauses || [];
  const longest = pauses.slice().sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  const lines = [];
  const secondLabel = (value) => (duration >= 60 ? formatCs(value) : `${Number(value.toFixed(1))}`);

  const anchors = highlights.map((h) => Math.min(duration - 1.2, Math.max(1.4, h.center ?? h.start)));
  const cuts = [0, ...anchors, duration];

  const introLead = context.synthetic
    ? '合成样片：虚构人物与合成语音。'
    : '上传素材：以下读数由本机算法计算。';
  lines.push({
    start: 0,
    end: Math.max(1.6, cuts[1] ?? Math.min(2.8, duration)),
    kind: 'intro',
    text: `${introLead}下面观察「${context.clipTitle || '这段回答'}」的表达节奏。`,
    emphasis: [context.synthetic ? '合成样片' : '上传素材'],
  });

  const usedEmphasis = new Set();
  for (let i = 0; i < highlights.length; i += 1) {
    const h = highlights[i];
    const start = Math.max(lines[lines.length - 1].end, anchors[i]);
    const end = i + 1 < highlights.length ? anchors[i + 1] : duration;
    const hit = emphasis
      .filter((e) => e.t >= h.start - 0.2 && e.t <= h.end + 0.2 && !usedEmphasis.has(e.t))
      .sort((a, b) => Math.abs(a.t - h.center) - Math.abs(b.t - h.center))[0];
    if (hit) usedEmphasis.add(hit.t);
    const text = hit
      ? `第 ${secondLabel(hit.t)} 秒，${h.title}：强调词「${hit.word}」基频约 ${Math.round(hit.peak)} Hz，比全段中位数 ${Math.round(hit.median)} Hz 高约 ${hit.deltaPct}%。`
      : `第 ${secondLabel(h.center ?? h.start)} 秒，${h.title}：该时段波动读数 ${h.localTension}，停顿累计 ${Number(h.pauseTotal || 0).toFixed(1)} 秒。`;
    lines.push({
      start,
      end: Math.max(start + 1.2, end),
      kind: 'evidence',
      text,
      emphasis: hit ? [hit.word, `${Math.round(hit.peak)} Hz`] : [],
    });
  }

  const tail = lines[lines.length - 1];
  const tailText = longest
    ? `全片检测到 ${pauses.length} 段静音，最长 ${(longest.end - longest.start).toFixed(1)} 秒。以上只描述节奏，不构成任何判断。`
    : '以上只描述音高、停顿与画面动作，不构成任何判断。';
  if (tail.end >= duration - 0.4) {
    tail.end = duration;
    tail.text = `${tail.text}${tailText}`;
  } else {
    lines.push({ start: Math.max(tail.end, duration - 2.6), end: duration, kind: 'caveat', text: tailText, emphasis: ['不构成任何判断'] });
  }

  return {
    provider: 'mock-narration-v1',
    title: '解说稿（字幕）',
    tts: false,
    lines: lines.map((line, index) => ({
      index,
      start: round(line.start, 2),
      end: round(Math.max(line.start + 0.8, line.end), 2),
      kind: line.kind,
      text: line.text,
      emphasis: line.emphasis || [],
    })),
    closing: {
      duration: 3,
      title: '技术演示，不构成事实判断',
      subtitle: '本片段不作出判断',
      note: '合成样片 · 虚构人物与合成语音 · 均由本地算法生成',
    },
  };
};

function describeTop(window) {
  const parts = [];
  if ((window.faceActivity || 0) > 0.35) parts.push('面部动作频率上升');
  if ((window.pauseTotal || 0) >= 0.6) parts.push('停顿增多');
  if ((window.voiceVariability || 0) > 0.35) parts.push('音高与语速波动');
  if (!parts.length) parts.push('多通道同步变化');
  return parts.join('、');
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ==========================================================================
   Provider 注册表（预留适配器接口）
   ========================================================================== */

const registry = new Map();
registry.set('mock', () => new MockInterpretationProvider());

/**
 * 注册未来的解读适配器：调用方需自行保证输入仅为窗口聚合特征。
 * 当前版本不会实例化除 mock 以外的 provider，也不会发起网络请求。
 */
export function registerProvider(id, factory) {
  if (typeof factory !== 'function') throw new Error('provider factory 必须是函数');
  registry.set(id, factory);
}

export function listProviders() {
  return [...registry.keys()];
}

export function createInterpreter(id = 'mock') {
  const factory = registry.get(id);
  if (!factory) throw new Error(`未注册的解读 provider：${id}`);
  return factory();
}

/* ==========================================================================
   10 秒窗口聚合 + 200KB 限制
   ========================================================================== */

export function buildInterpretationPayload({
  duration, mode, audioGrid, faceGrid, faceSource,
}) {
  const windows = [];
  const step = 0.1;
  const count = Math.max(1, Math.ceil(duration / WINDOW_SEC));
  for (let i = 0; i < count; i += 1) {
    const start = i * WINDOW_SEC;
    const end = Math.min(duration, start + WINDOW_SEC);
    const from = Math.floor(start / step);
    const to = Math.max(from + 1, Math.min(
      audioGrid?.length || faceGrid?.length || 1,
      Math.ceil(end / step),
    ));

    const faceSlice = faceGrid
      ? faceGrid.signals.browRaise.slice(from, to).map((_, index) => {
          const s = faceGrid.signals;
          const k = from + index;
          return (
            (s.browRaise[k] ?? 0) * 0.24 + (s.smile[k] ?? 0) * 0.16 +
            (s.gazeShift[k] ?? 0) * 0.2 + (s.browFurrow[k] ?? 0) * 0.2 +
            (s.lipPress[k] ?? 0) * 0.14 + (s.headTilt[k] ?? 0) * 0.06
          );
        })
      : [];
    const pitchSlice = (audioGrid?.pitch || []).slice(from, to).filter((v) => Number.isFinite(v));
    const energySlice = (audioGrid?.energy || []).slice(from, to).filter((v) => Number.isFinite(v));
    const rateSlice = (audioGrid?.rate || []).slice(from, to).filter((v) => Number.isFinite(v));
    const vadSlice = (audioGrid?.vad || []).slice(from, to).filter((v) => Number.isFinite(v));
    const pauseSlice = (audioGrid?.pause || []).slice(from, to).filter((v) => Number.isFinite(v));
    const confSlice = (faceGrid?.confidence || []).slice(from, to).filter((v) => Number.isFinite(v));

    const pitchMedian = pitchSlice.length ? median(pitchSlice) : null;
    const pitchRange = pitchSlice.length >= 3 ? Math.max(...pitchSlice) - Math.min(...pitchSlice) : null;
    const pitchStd = pitchSlice.length >= 3 ? std(pitchSlice) : null;
    const rateStd = rateSlice.length >= 3 ? std(rateSlice) : null;
    const energyStd = energySlice.length >= 3 ? std(energySlice) : null;

    windows.push({
      index: i,
      start: round(start, 2),
      end: round(end, 2),
      faceActivity: faceSlice.length ? round(mean(faceSlice), 3) : null,
      faceConfidence: confSlice.length ? round(mean(confSlice), 3) : null,
      pitchMedianHz: round(pitchMedian, 1),
      pitchRangeHz: round(pitchRange, 1),
      pitchStdHz: round(pitchStd, 1),
      speechRate: rateSlice.length ? round(mean(rateSlice), 2) : null,
      speechRateStd: round(rateStd, 2),
      energyMean: energySlice.length ? round(mean(energySlice), 3) : null,
      energyStd: round(energyStd, 3),
      vadRatio: vadSlice.length ? round(mean(vadSlice), 3) : null,
      pauseTotal: round(pauseSlice.reduce((a, b) => a + (b || 0), 0), 2),
      voiceVariability: round(
        clamp((pitchStd || 0) / 30, 0, 1) * 0.6 + clamp((rateStd || 0) / 1.5, 0, 1) * 0.4,
        3,
      ),
      eventCount: 0,
    });
  }

  const payload = {
    schema: 'interview-rhythm-window-v1',
    createdAt: new Date().toISOString(),
    duration: round(duration, 1),
    mode,
    faceSource,
    windowSec: WINDOW_SEC,
    windows,
    limitations: [
      '仅包含 10 秒窗口的聚合特征，不包含原始音视频、逐帧图像或逐字稿。',
      '面部与语音特征受镜头、光线、遮挡、设备、语言与个体差异影响。',
      '解读由本地 Mock 生成，不构成事实判断。',
    ],
  };
  return enforcePayloadLimit(payload);
}

function payloadBytes(payload) {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

export function enforcePayloadLimit(payload, maxBytes = MAX_PAYLOAD_BYTES) {
  let result = payload;
  if (payloadBytes(result) <= maxBytes) {
    return { payload: result, bytes: payloadBytes(result), trimmed: false };
  }
  // 1) 降低数值精度
  result = {
    ...result,
    windows: result.windows.map((w) => Object.fromEntries(
      Object.entries(w).map(([key, value]) => [key, Number.isFinite(value) ? Math.round(value * 10) / 10 : value]),
    )),
  };
  if (payloadBytes(result) <= maxBytes) {
    return { payload: result, bytes: payloadBytes(result), trimmed: true };
  }
  // 2) 合并相邻窗口，仍保持聚合特征
  const merged = [];
  for (let i = 0; i < result.windows.length; i += 2) {
    const a = result.windows[i];
    const b = result.windows[i + 1] || a;
    merged.push({
      index: merged.length,
      start: a.start,
      end: b.end,
      faceActivity: averageOf(a.faceActivity, b.faceActivity),
      faceConfidence: averageOf(a.faceConfidence, b.faceConfidence),
      pitchMedianHz: averageOf(a.pitchMedianHz, b.pitchMedianHz),
      pitchRangeHz: Math.max(a.pitchRangeHz || 0, b.pitchRangeHz || 0),
      speechRate: averageOf(a.speechRate, b.speechRate),
      energyMean: averageOf(a.energyMean, b.energyMean),
      vadRatio: averageOf(a.vadRatio, b.vadRatio),
      pauseTotal: round((a.pauseTotal || 0) + (b.pauseTotal || 0), 1),
      voiceVariability: Math.max(a.voiceVariability || 0, b.voiceVariability || 0),
    });
  }
  result = { ...result, windows: merged, windowSec: WINDOW_SEC * 2, merged: true };
  return { payload: result, bytes: payloadBytes(result), trimmed: true, oversize: payloadBytes(result) > maxBytes };
}

function averageOf(a, b) {
  const values = [a, b].filter((v) => Number.isFinite(v));
  return values.length ? round(values.reduce((x, y) => x + y, 0) / values.length, 2) : null;
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCs(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

export { quantifyStatistics };

function quantifyStatistics(values) {
  const list = values.filter((v) => Number.isFinite(v));
  if (!list.length) return { min: null, max: null, median: null };
  return { min: Math.min(...list), max: Math.max(...list), median: quantile(list, 0.5) };
}

export const INTERPRETATION_DISCLAIMER = DISCLAIMER_FULL;
