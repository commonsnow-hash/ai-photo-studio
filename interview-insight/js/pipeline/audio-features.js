/* ==========================================================================
   语音特征（真实计算）
   - Web Audio 解码 → 16kHz 单声道
   - RMS 能量、VAD、YIN 基频、停顿（≥300ms）、近似语速（音节/秒）
   说明：全部为声学描述性统计，不做语音识别，也不推断语义或心理状态。
   ========================================================================== */

import {
  AUDIO_SAMPLE_RATE, GRID_STEP, PAUSE_MIN_SEC, MIN_PITCH_HZ, MAX_PITCH_HZ,
} from './constants.js';
import { gridLength, median, quantile, round } from './grid.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export class AudioDecodeError extends Error {
  constructor(message, code = 'AUDIO_DECODE_FAILED') {
    super(message);
    this.name = 'AudioDecodeError';
    this.code = code;
  }
}

async function decodeToBuffer(file, signal) {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) throw new AudioDecodeError('当前浏览器不支持 Web Audio。', 'AUDIO_UNSUPPORTED');
  const bytes = await file.arrayBuffer();
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  const ctx = new AudioCtor();
  try {
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    return decoded;
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new AudioDecodeError('浏览器无法解码该文件的音轨，可能是编码格式不受支持。', 'AUDIO_DECODE_FAILED');
  } finally {
    try { await ctx.close(); } catch { /* ignore */ }
  }
}

async function resampleTo16k(buffer, signal) {
  if (buffer.sampleRate === AUDIO_SAMPLE_RATE && buffer.numberOfChannels === 1) {
    return buffer.getChannelData(0).slice();
  }
  const length = Math.max(1, Math.ceil(buffer.duration * AUDIO_SAMPLE_RATE));
  const OfflineCtor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtor) {
    // 无 OfflineAudioContext 时做简单的声道混合 + 线性重采样
    return simpleResample(buffer, AUDIO_SAMPLE_RATE);
  }
  const offline = new OfflineCtor(1, length, AUDIO_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start(0);
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

function simpleResample(buffer, targetRate) {
  const channels = buffer.numberOfChannels;
  const src = buffer.getChannelData(0);
  const mixed = new Float32Array(src.length);
  for (let c = 0; c < channels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) mixed[i] += data[i] / channels;
  }
  const ratio = buffer.sampleRate / targetRate;
  const out = new Float32Array(Math.max(1, Math.floor(mixed.length / ratio)));
  for (let i = 0; i < out.length; i += 1) {
    const pos = i * ratio;
    const base = Math.floor(pos);
    const next = Math.min(mixed.length - 1, base + 1);
    const frac = pos - base;
    out[i] = mixed[base] * (1 - frac) + mixed[next] * frac;
  }
  return out;
}

/* ==========================================================================
   YIN 基频
   ========================================================================== */

function yinPitch(frame, sampleRate, minLag, maxLag) {
  const window = frame.length - maxLag;
  if (window < 40) return null;
  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau += 1) {
    let sum = 0;
    for (let j = 0; j < window; j += 1) {
      const delta = frame[j] - frame[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau += 1) {
    running += diff[tau];
    cmnd[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
  }
  let tau = -1;
  let bestValue = Infinity;
  for (let i = minLag; i <= maxLag; i += 1) {
    if (cmnd[i] < bestValue) {
      bestValue = cmnd[i];
      tau = i;
    }
  }
  if (tau < 0 || bestValue > 0.3) return null;
  // 取「第一个足够好的局部极小值」，抑制把 2×/3× 周期误判为基频。
  for (let i = minLag + 1; i < maxLag; i += 1) {
    if (cmnd[i] <= cmnd[i - 1] && cmnd[i] <= cmnd[i + 1] && cmnd[i] <= bestValue + 0.1) {
      tau = i;
      break;
    }
  }
  const prev = cmnd[tau - 1] ?? cmnd[tau];
  const next = cmnd[tau + 1] ?? cmnd[tau];
  const denominator = 2 * (2 * cmnd[tau] - next - prev);
  const shift = denominator !== 0 ? (next - prev) / denominator : 0;
  const refined = tau + clamp(shift, -1, 1);
  const hz = sampleRate / refined;
  if (hz < MIN_PITCH_HZ || hz > MAX_PITCH_HZ) return null;
  return { hz, confidence: clamp(1 - cmnd[tau], 0, 1) };
}

/* ==========================================================================
   主流程
   ========================================================================== */

export async function extractAudioFeatures(file, { signal, onProgress = () => {} } = {}) {
  onProgress(0.04, '解码音轨');
  const buffer = await decodeToBuffer(file, signal);
  onProgress(0.28, '重采样为 16kHz 单声道');
  const samples = await resampleTo16k(buffer, signal);
  onProgress(0.4, '计算 RMS / VAD / 基频');

  const sr = AUDIO_SAMPLE_RATE;
  const duration = samples.length / sr;
  const frameSize = 400; // 25ms
  const hop = 160; // 10ms
  const frameCount = Math.max(0, Math.floor((samples.length - frameSize) / hop) + 1);
  const rms = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i += 1) {
    const start = i * hop;
    let sum = 0;
    for (let j = 0; j < frameSize; j += 1) {
      const v = samples[start + j];
      sum += v * v;
    }
    rms[i] = Math.sqrt(sum / frameSize);
  }

  const sorted = Array.from(rms).sort((a, b) => a - b);
  const noiseFloor = sorted.length ? sorted[Math.floor(sorted.length * 0.1)] : 0;
  const loud = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0;
  const threshold = Math.max(0.0035, noiseFloor * 2.1);
  const normalized = (v) => clamp(v / Math.max(loud, 0.02), 0, 1);

  // VAD：阈值 + 2 帧迟滞
  const voiced = new Uint8Array(frameCount);
  let hangover = 0;
  for (let i = 0; i < frameCount; i += 1) {
    if (rms[i] > threshold) {
      voiced[i] = 1;
      hangover = 2;
    } else if (hangover > 0) {
      voiced[i] = 1;
      hangover -= 1;
    }
  }

  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');

  // 近似语速：能量包络峰值 ≈ 音节起音，统计 1 秒滑窗内的起音数
  const onsets = new Float32Array(frameCount);
  const minDistance = 12; // 120ms
  let lastPeak = -Infinity;
  for (let i = 2; i < frameCount - 2; i += 1) {
    const v = rms[i];
    if (!voiced[i] || v <= threshold * 1.15) continue;
    if (v >= rms[i - 1] && v >= rms[i - 2] && v >= rms[i + 1] && v >= rms[i + 2]) {
      if (i - lastPeak >= minDistance) {
        onsets[i] = 1;
        lastPeak = i;
      }
    }
  }

  // 停顿：连续非语音 ≥300ms
  const pauseEvents = [];
  let silentStart = -1;
  for (let i = 0; i <= frameCount; i += 1) {
    const silent = i < frameCount ? !voiced[i] : false;
    if (silent && silentStart < 0) silentStart = i;
    if (!silent && silentStart >= 0) {
      const start = (silentStart * hop) / sr;
      const end = (i * hop) / sr;
      if (end - start >= PAUSE_MIN_SEC) pauseEvents.push({ start: round(start, 2), end: round(end, 2), dur: round(end - start, 2) });
      silentStart = -1;
    }
  }

  // 100ms 网格
  const step = GRID_STEP;
  const length = gridLength(duration, step);
  const energyGrid = new Array(length).fill(null);
  const dbfsGrid = new Array(length).fill(null);
  const vadGrid = new Array(length).fill(null);
  const rateGrid = new Array(length).fill(null);
  const pauseGrid = new Array(length).fill(null);
  const pitchGrid = new Array(length).fill(null);
  const pitchConfidence = new Array(length).fill(null);

  // 8kHz 抽取用于 YIN，降低计算量
  const decimated = new Float32Array(Math.floor(samples.length / 2));
  for (let i = 0; i < decimated.length; i += 1) {
    decimated[i] = (samples[i * 2] + samples[i * 2 + 1]) / 2;
  }
  const pitchRate = sr / 2;
  const minLag = Math.floor(pitchRate / MAX_PITCH_HZ);
  const maxLag = Math.ceil(pitchRate / MIN_PITCH_HZ);
  const windowSamples = 320; // 40ms

  for (let i = 0; i < length; i += 1) {
    const t = i * step;
    const from = Math.floor(t * 100);
    const to = Math.max(from + 1, Math.floor((t + step) * 100));

    const energyValues = [];
    const rawValues = [];
    const vadValues = [];
    const rateValues = [];
    let pausedSeconds = 0;
    for (let f = from; f < Math.min(to, frameCount); f += 1) {
      energyValues.push(normalized(rms[f]));
      rawValues.push(rms[f]);
      vadValues.push(voiced[f]);
      rateValues.push(onsets[f]);
      if (!voiced[f]) pausedSeconds += hop / sr;
    }
    if (energyValues.length) energyGrid[i] = round(energyValues.reduce((a, b) => a + b, 0) / energyValues.length, 3);
    if (rawValues.length) {
      const meanRms = rawValues.reduce((a, b) => a + b, 0) / rawValues.length;
      // dBFS 相对满刻度 1.0；静音钳制到 −60，避免 −Infinity 进入图表
      dbfsGrid[i] = round(Math.max(-60, 20 * Math.log10(meanRms + 1e-9)), 1);
    }
    if (vadValues.length) vadGrid[i] = round(vadValues.reduce((a, b) => a + b, 0) / vadValues.length, 3);
    if (rateValues.length) {
      // 1 秒滑窗内的起音数 → 近似语速（音节/秒）
      const windowFrom = Math.max(0, from - 100);
      let count = 0;
      for (let f = windowFrom; f < Math.min(to, frameCount); f += 1) count += onsets[f];
      const seconds = Math.max(0.1, ((to - windowFrom) * hop) / sr);
      rateGrid[i] = round(count / seconds, 2);
    }
    pauseGrid[i] = round(pausedSeconds, 2);

    const vadAround = vadGrid[i] ?? 0;
    if (vadAround > 0.2) {
      const start = Math.min(decimated.length - windowSamples - maxLag - 1, Math.floor(t * pitchRate));
      if (start >= 0) {
        const frame = decimated.subarray(start, start + windowSamples + maxLag + 1);
        const result = yinPitch(frame, pitchRate, minLag, maxLag);
        if (result) {
          pitchGrid[i] = round(result.hz, 1);
          pitchConfidence[i] = round(result.confidence, 3);
        }
      }
    }

    if (i % 200 === 0) {
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      onProgress(0.4 + (i / Math.max(1, length)) * 0.58, '计算 RMS / VAD / 基频');
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  // 基频 3 点中值滤波，抑制单点跳变
  for (let i = 1; i < pitchGrid.length - 1; i += 1) {
    const window = [pitchGrid[i - 1], pitchGrid[i], pitchGrid[i + 1]].filter((v) => Number.isFinite(v));
    if (window.length >= 2) pitchGrid[i] = round(median(window), 1);
  }

  // 语音活动段（VAD 连续段，合并 <500ms 间隔）
  const activitySegments = [];
  let segStart = -1;
  let silenceRun = 0;
  for (let i = 0; i <= vadGrid.length; i += 1) {
    const active = i < vadGrid.length ? (vadGrid[i] ?? 0) >= 0.5 : false;
    if (active) {
      if (segStart < 0) segStart = i;
      silenceRun = 0;
    } else if (segStart >= 0) {
      silenceRun += 1;
      if (silenceRun >= 5 || i === vadGrid.length) {
        const start = segStart * step;
        const end = (i - silenceRun + 1) * step;
        if (end - start >= 0.4) activitySegments.push({ start: round(start, 1), end: round(end, 1) });
        segStart = -1;
        silenceRun = 0;
      }
    }
  }

  const voicedFrames = Array.from(voiced).reduce((sum, v) => sum + v, 0);
  const pitchValues = pitchGrid.filter((v) => Number.isFinite(v));

  onProgress(1, '语音特征完成');
  return {
    sampleRate: sr,
    duration: round(duration, 2),
    step,
    length,
    pitch: pitchGrid,
    pitchConfidence,
    energy: energyGrid,
    dbfs: dbfsGrid,
    vad: vadGrid,
    rate: rateGrid,
    pause: pauseGrid,
    pauseEvents,
    activitySegments,
    stats: {
      frameCount,
      voicedRatio: frameCount ? round(voicedFrames / frameCount, 3) : 0,
      pitchCoverage: length ? round(pitchValues.length / length, 3) : 0,
      pitchMedian: pitchValues.length ? round(quantile(pitchValues, 0.5), 1) : null,
      energyP95: round(loud, 3),
      noiseFloor: round(noiseFloor, 4),
      vadThreshold: round(threshold, 4),
      pauseCount: pauseEvents.length,
      longestPause: pauseEvents.reduce((max, p) => Math.max(max, p.dur), 0),
    },
  };
}
