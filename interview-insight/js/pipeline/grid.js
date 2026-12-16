/* ==========================================================================
   统一 100ms 网格对齐
   - 音频特征在 100ms 网格上聚合；缺失写 null
   - 面部特征以 2fps 采样，按零阶保持映射到 100ms 网格，并携带置信度
   ========================================================================== */

import { GRID_STEP } from './constants.js';

export const mean = (values) => {
  const list = values.filter((v) => Number.isFinite(v));
  return list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : null;
};

export const std = (values) => {
  const list = values.filter((v) => Number.isFinite(v));
  if (list.length < 2) return 0;
  const m = mean(list);
  return Math.sqrt(list.reduce((sum, v) => sum + (v - m) ** 2, 0) / list.length);
};

export function quantile(values, q) {
  const list = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!list.length) return 0;
  const pos = (list.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (list[base + 1] !== undefined) return list[base] + rest * (list[base + 1] - list[base]);
  return list[base];
}

export function median(values) {
  return quantile(values, 0.5);
}

export const round = (value, digits = 2) => {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function gridLength(durationSec, step = GRID_STEP) {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 1;
  return Math.max(1, Math.floor(durationSec / step) + 1);
}

export function gridTime(index, step = GRID_STEP) {
  return round(index * step, 3);
}

export const binAt = (t, step = GRID_STEP) => Math.round(t / step);

/* ==========================================================================
   音频：100ms 网格已经是目标分辨率，仅补齐长度与 null
   ========================================================================== */

export function alignAudioGrid(audio, durationSec, step = GRID_STEP) {
  const length = gridLength(durationSec, step);
  const pick = (key) => {
    const source = Array.isArray(audio?.[key]) ? audio[key] : [];
    const out = new Array(length).fill(null);
    for (let i = 0; i < Math.min(length, source.length); i += 1) {
      const value = source[i];
      out[i] = Number.isFinite(value) ? value : null;
    }
    return out;
  };
  return {
    step,
    length,
    pitch: pick('pitch'),
    energy: pick('energy'),
    vad: pick('vad'),
    rate: pick('rate'),
    pause: pick('pause'),
  };
}

/* ==========================================================================
   面部：零阶保持
   ========================================================================== */

function upperBound(samples, t) {
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (samples[mid].t <= t) low = mid + 1;
    else high = mid;
  }
  return low;
}

/**
 * @param {Array<{t:number,present:boolean,confidence:number,signals:object,box:object,roll:number}>} samples
 * @param {number} durationSec
 * @param {object} options
 */
export function alignFaceGrid(samples, durationSec, { step = GRID_STEP, maxHoldSec = 2.4 } = {}) {
  const length = gridLength(durationSec, step);
  const usable = (samples || [])
    .filter((s) => s && Number.isFinite(s.t))
    .sort((a, b) => a.t - b.t);

  const signals = {
    browRaise: new Array(length).fill(null),
    smile: new Array(length).fill(null),
    gazeShift: new Array(length).fill(null),
    browFurrow: new Array(length).fill(null),
    lipPress: new Array(length).fill(null),
    blink: new Array(length).fill(null),
    headTilt: new Array(length).fill(null),
  };
  const confidence = new Array(length).fill(null);
  const box = new Array(length).fill(null);
  const roll = new Array(length).fill(null);
  const held = new Array(length).fill(false);

  let lastPresent = null;
  let cursor = 0;

  for (let i = 0; i < length; i += 1) {
    const t = i * step;
    // 找出 t 时刻已到达的最近一个采样点
    while (cursor < usable.length && usable[cursor].t <= t + step / 2) {
      if (usable[cursor].present) lastPresent = usable[cursor];
      cursor += 1;
    }
    if (!lastPresent) continue;
    const age = Math.max(0, t - lastPresent.t);
    if (age > maxHoldSec) continue;
    const holdFactor = Math.max(0.35, 1 - age / (maxHoldSec * 1.6));
    const conf = (lastPresent.confidence ?? 0.5) * holdFactor;
    confidence[i] = round(conf, 3);
    box[i] = lastPresent.box || null;
    roll[i] = Number.isFinite(lastPresent.roll) ? lastPresent.roll : null;
    held[i] = age > step * 1.5;
    Object.keys(signals).forEach((key) => {
      const value = lastPresent.signals?.[key];
      signals[key][i] = Number.isFinite(value) ? round(value, 3) : null;
    });
  }

  return {
    step,
    length,
    signals,
    confidence,
    box,
    roll,
    held,
    sampleCount: usable.length,
    presentCount: usable.filter((s) => s.present).length,
  };
}

/* ==========================================================================
   网格 → 展示粒度（标准 2s / 精细 1s）
   ========================================================================== */

function reduceWindow(list, mode) {
  const values = list.filter((v) => Number.isFinite(v));
  if (!values.length) return null;
  if (mode === 'sum') return round(values.reduce((a, b) => a + b, 0), 2);
  if (mode === 'median') return round(median(values), 2);
  return round(values.reduce((a, b) => a + b, 0) / values.length, 3);
}

/**
 * 把 100ms 网格聚合为展示步长（默认 2s / 1s）。
 * 曲线上任一窗口无有效值即为 null，不做插值。
 */
export function aggregateGrid(grid, displayStep) {
  const step = Math.max(displayStep, GRID_STEP);
  const count = Math.max(1, Math.ceil(grid.length * GRID_STEP / step));
  const pick = (key, mode) => {
    const source = grid[key] || [];
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const from = Math.floor((i * step) / GRID_STEP);
      const to = Math.max(from + 1, Math.floor(((i + 1) * step) / GRID_STEP));
      out.push(reduceWindow(source.slice(from, to), mode));
    }
    return out;
  };
  return {
    step,
    pitch: pick('pitch', 'median'),
    energy: pick('energy', 'mean'),
    vad: pick('vad', 'mean'),
    rate: pick('rate', 'mean'),
    pause: pick('pause', 'sum'),
    faceConfidence: pick('faceConfidence', 'mean'),
  };
}

export function longestGap(values) {
  let longest = 0;
  let current = 0;
  values.forEach((v) => {
    if (Number.isFinite(v)) {
      current = 0;
    } else {
      current += 1;
      longest = Math.max(longest, current);
    }
  });
  return longest;
}
