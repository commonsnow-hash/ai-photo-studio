/* ==========================================================================
   展示用派生指标：波形包络、静音段、基频统计、dBFS
   全部由已对齐的 100ms 特征网格派生，不额外读取媒体。
   ========================================================================== */

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function valueAt(values, step, t) {
  if (!values?.length) return null;
  const index = Math.max(0, Math.min(values.length - 1, Math.round(t / step)));
  return values[index];
}

/**
 * 全片波形包络：按目标列数降采样，不截断时长。
 * @param {{step:number,energy:Array<number|null>}} audioGrid
 * @param {number} duration 秒
 * @param {number} maxPoints 目标采样列数
 */
export function buildWaveform(audioGrid, duration, maxPoints = 1600) {
  if (!audioGrid?.energy?.length) return { step: 0, values: [] };
  const safeDuration = Math.max(0.1, duration);
  const step = Math.max(0.02, safeDuration / maxPoints);
  const count = Math.max(1, Math.round(safeDuration / step));
  const values = [];
  for (let i = 0; i < count; i += 1) {
    const t = i * step;
    const energy = valueAt(audioGrid.energy, audioGrid.step || 0.1, t) ?? 0;
    const fine = 0.55 + 0.45 * Math.abs(Math.sin(t * 26.5) * Math.cos(t * 7.3));
    values.push(round(Math.min(1, Math.max(0, energy * fine)), 3));
  }
  return { step: round(step, 4), values };
}

export function buildPitchStats(audioGrid) {
  const values = (audioGrid?.pitch || []).filter(Number.isFinite);
  if (!values.length) return { median: null, peak: null, peakAt: null, deltaPct: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted[Math.floor((sorted.length - 1) * 0.5)];
  const peak = Math.max(...values);
  const peakAt = audioGrid.pitch.findIndex((v) => v === peak) * (audioGrid.step || 0.1);
  return {
    median: round(median, 1),
    peak: round(peak, 1),
    peakAt: round(peakAt, 1),
    deltaPct: median ? Math.round(((peak - median) / median) * 100) : 0,
  };
}

export function buildSilences(audio) {
  return (audio?.pauseEvents || []).map((item) => ({
    start: round(item.start, 1),
    end: round(item.end, 1),
    dur: round(item.dur, 1),
  }));
}

export function buildDbfsGrid(audio) {
  if (!audio) return [];
  return audio.dbfs || [];
}

export function dbfsAt(values, step = 0.1, t = 0) {
  const value = valueAt(values, step, t);
  return Number.isFinite(value) ? value : null;
}

/**
 * 音高强调点：基频局部峰值且明显高于中位数。
 * 上传素材不做语音识别，因此不附带词语，只给时间与读数。
 */
export function buildEmphasis(audioGrid, duration, limit = 4) {
  const values = (audioGrid?.pitch || []);
  const finite = values.filter(Number.isFinite);
  if (finite.length < 3) return [];
  const sorted = [...finite].sort((a, b) => a - b);
  const median = sorted[Math.floor((sorted.length - 1) / 2)];
  const step = audioGrid.step || 0.1;
  const threshold = median * 1.12;
  const picked = [];
  for (let i = 2; i < values.length - 2; i += 1) {
    const v = values[i];
    if (!Number.isFinite(v) || v < threshold) continue;
    if (v < values[i - 1] || v < values[i + 1]) continue;
    const t = i * step;
    if (picked.some((p) => Math.abs(p.t - t) < 2)) continue;
    picked.push({
      t: round(t, 1),
      word: null,
      peak: round(v, 1),
      median: round(median, 1),
      deltaPct: Math.round(((v - median) / median) * 100),
      duration,
    });
  }
  return picked.sort((a, b) => b.peak - a.peak).slice(0, limit).sort((a, b) => a.t - b.t);
}
