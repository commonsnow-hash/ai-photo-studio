/* ==========================================================================
   分析核心：面部事件、表达波动、语音展示数组、关键片段、分段与统计
   所有指标均为描述性统计，不使用真伪、动机或人格标签。
   ========================================================================== */

import { FACE_SIGNAL_LABELS, PAUSE_MIN_SEC } from './constants.js';
import {
  aggregateGrid, mean, median, quantile, round, std,
} from './grid.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const EVENT_LABELS = {
  brow_raise: FACE_SIGNAL_LABELS.browRaise,
  lip_corner_up: FACE_SIGNAL_LABELS.smile,
  gaze_shift: FACE_SIGNAL_LABELS.gazeShift,
  brow_furrow: FACE_SIGNAL_LABELS.browFurrow,
  lip_press: FACE_SIGNAL_LABELS.lipPress,
  blink_rate: '眨眼频次变化',
  head_tilt: FACE_SIGNAL_LABELS.headTilt,
};

const RULES = [
  { type: 'brow_raise', key: 'browRaise', threshold: 0.34, minDur: 0.2 },
  { type: 'lip_corner_up', key: 'smile', threshold: 0.3, minDur: 0.3 },
  { type: 'gaze_shift', key: 'gazeShift', threshold: 0.45, minDur: 0.3 },
  { type: 'brow_furrow', key: 'browFurrow', threshold: 0.35, minDur: 0.3 },
  { type: 'lip_press', key: 'lipPress', threshold: 0.3, minDur: 0.2 },
  { type: 'head_tilt', key: 'headTilt', threshold: 0.55, minDur: 0.4 },
];

function mergeRanges(ranges, step) {
  if (!ranges.length) return [];
  const merged = [ranges[0]];
  for (let i = 1; i < ranges.length; i += 1) {
    const last = merged[merged.length - 1];
    if (ranges[i].start - last.end <= 0.25 + step) {
      last.end = Math.max(last.end, ranges[i].end);
      last.values.push(...ranges[i].values);
    } else {
      merged.push(ranges[i]);
    }
  }
  return merged;
}

export function extractFaceEvents(faceGrid, step = 0.1) {
  if (!faceGrid) return [];
  const events = [];
  RULES.forEach((rule) => {
    const values = faceGrid.signals[rule.key] || [];
    const finite = values.filter((v) => Number.isFinite(v));
    const baseline = finite.length ? median(finite) : 0;
    // 以个人基线为参照，避免静态表情被误当成持续动作。
    const threshold = Math.max(rule.threshold, baseline + 0.12);
    const ranges = [];
    let current = null;
    values.forEach((value, index) => {
      const active = Number.isFinite(value) && value >= threshold;
      if (active) {
        if (!current) current = { start: index * step, end: index * step, values: [value] };
        else {
          current.end = index * step;
          current.values.push(value);
        }
      } else if (current) {
        ranges.push(current);
        current = null;
      }
    });
    if (current) ranges.push(current);

    mergeRanges(ranges, step).forEach((range) => {
      const dur = range.end - range.start + step;
      if (dur < rule.minDur || dur > 8) return;
      const intensity = range.values.reduce((a, b) => a + b, 0) / range.values.length;
      events.push({
        type: rule.type,
        t: round(range.start, 1),
        end: round(range.end + step, 1),
        dur: round(dur, 1),
        intensity: round(intensity, 2),
        confidence: round(mean(faceGrid.confidence.slice(
          Math.floor(range.start / step),
          Math.floor(range.end / step) + 1,
        )) ?? 0, 2),
      });
    });
  });

  // 眨眼频次变化：6 秒窗口内眨眼次数与该段中位数的比较
  const blink = faceGrid.signals.blink || [];
  const blinkEvents = [];
  const windowBins = Math.round(6 / step);
  const counts = [];
  for (let i = 0; i < blink.length; i += 1) {
    let count = 0;
    let previous = false;
    for (let j = i; j < Math.min(i + windowBins, blink.length); j += 1) {
      const active = (blink[j] ?? 0) > 0.5;
      if (active && !previous) count += 1;
      previous = active;
    }
    counts.push(count);
  }
  const middle = median(counts.filter((c) => Number.isFinite(c))) || 0;
  for (let i = 0; i < counts.length; i += 1) {
    if (counts[i] >= Math.max(4, middle * 1.8) && counts[i] > 0) {
      const t = i * step;
      if (!blinkEvents.some((e) => Math.abs(e.t - t) < 8)) {
        blinkEvents.push({
          type: 'blink_rate',
          t: round(t, 1),
          end: round(t + 6, 1),
          dur: 6,
          intensity: round(clamp(counts[i] / 10, 0.2, 0.95), 2),
          confidence: round(mean(faceGrid.confidence.slice(i, Math.min(i + windowBins, blink.length))) ?? 0, 2),
          blinks: counts[i],
        });
      }
    }
  }

  const all = [...events, ...blinkEvents]
    .sort((a, b) => a.t - b.t)
    .slice(0, 60);

  const notes = {
    brow_raise: '眉部区域出现抬起动作；仅记录动作与幅度，不映射心理状态或语义。',
    lip_corner_up: '嘴角出现上扬动作；可能与表达习惯、语境或肌肉动作有关。',
    gaze_shift: '视线方向出现变化；镜头角度、屏幕位置与个体习惯都会影响该读数。',
    brow_furrow: '眉心区域出现收紧动作；常见于集中注意或措辞组织，需结合语境。',
    lip_press: '双唇出现收紧动作；常与语句边界或发音动作同时出现。',
    blink_rate: '6 秒窗口内眨眼次数高于该段中位数；仅记录频次变化，不推断原因。',
    head_tilt: '头部出现侧倾动作；由双眼连线角度近似，不能用于判断态度。',
  };

  return all.map((event, index) => ({
    id: `ev-up-${index + 1}`,
    label: EVENT_LABELS[event.type],
    note: notes[event.type],
    ...event,
  }));
}

export function buildTensionGrid(faceGrid, audioGrid) {
  const length = audioGrid?.length || faceGrid?.length || 1;
  const step = 0.1;
  const faceActivity = new Array(length).fill(null);
  const raw = new Array(length).fill(0);
  const hasFace = Boolean(faceGrid);
  const hasAudio = Boolean(audioGrid);

  for (let i = 0; i < length; i += 1) {
    let faceScore = null;
    if (hasFace) {
      const s = faceGrid.signals;
      const value =
        (s.browRaise?.[i] ?? 0) * 0.24 +
        (s.smile?.[i] ?? 0) * 0.16 +
        (s.gazeShift?.[i] ?? 0) * 0.2 +
        (s.browFurrow?.[i] ?? 0) * 0.2 +
        (s.lipPress?.[i] ?? 0) * 0.14 +
        (s.headTilt?.[i] ?? 0) * 0.06;
      const conf = faceGrid.confidence?.[i];
      faceScore = Number.isFinite(conf) ? value * clamp(conf * 1.4, 0.4, 1) : value;
      faceActivity[i] = round(faceScore, 3);
    }

    let voiceScore = 0;
    if (hasAudio) {
      const from = Math.max(0, i - 40);
      const pitchWindow = audioGrid.pitch.slice(from, i + 1).filter((v) => Number.isFinite(v));
      const rateWindow = audioGrid.rate.slice(from, i + 1).filter((v) => Number.isFinite(v));
      const energyWindow = audioGrid.energy.slice(from, i + 1).filter((v) => Number.isFinite(v));
      const pitchVar = pitchWindow.length >= 3 ? std(pitchWindow) : 0;
      const rateVar = rateWindow.length >= 3 ? std(rateWindow) : 0;
      const energyVar = energyWindow.length >= 3 ? std(energyWindow) : 0;
      voiceScore = clamp(pitchVar / 28, 0, 1) * 0.45 + clamp(rateVar / 1.6, 0, 1) * 0.3 + clamp(energyVar / 0.2, 0, 1) * 0.25;
    }

    const pauseHere = (audioGrid?.pause?.[i] ?? 0) > 0 ? 1 : 0;
    const rhythmScore = hasAudio ? clamp((audioGrid.vad?.[i] ?? 0) < 0.4 ? 0.7 : 0.12, 0, 1) : 0;

    let score;
    if (hasFace && hasAudio) score = (faceScore ?? 0) * 52 + voiceScore * 30 + rhythmScore * 18;
    else if (hasFace) score = (faceScore ?? 0) * 88 + 6;
    else score = voiceScore * 70 + rhythmScore * 22 + 4;
    raw[i] = clamp(score, 3, 96);
  }

  // 5 点平滑，抑制单帧抖动
  const tension = new Array(length).fill(0);
  for (let i = 0; i < length; i += 1) {
    const from = Math.max(0, i - 2);
    const to = Math.min(length, i + 3);
    tension[i] = round(mean(raw.slice(from, to)) ?? 0, 1);
  }

  return { tension, faceActivity, step };
}

export function buildSegments(audio, duration) {
  const list = audio?.activitySegments?.length
    ? audio.activitySegments
    : [{ start: 0, end: duration }];
  return list.map((seg, index) => {
    const role = index % 2 === 0 ? 'guest' : 'host';
    return {
      start: round(seg.start, 1),
      end: round(Math.min(duration, seg.end), 1),
      speaker: `语音活动段 ${String(index + 1).padStart(2, '0')}`,
      role,
      label: `${index + 1}`,
      caption: '本地素材未转写 · 此处显示语音活动段，不代表说话人身份',
    };
  });
}

export function buildVoiceDisplay(audio, duration, displayStep) {
  if (!audio) {
    const n = Math.max(1, Math.ceil(duration / displayStep));
    return {
      step: displayStep,
      pauseStep: 6,
      pitch: new Array(n).fill(null),
      speed: new Array(n).fill(null),
      energy: new Array(n).fill(null),
      pause: new Array(n).fill(null),
    };
  }
  const agg = aggregateGrid(audio, displayStep);
  const pauseStep = 6;
  const pauseBins = Math.max(1, Math.ceil(duration / pauseStep));
  const pauseValues = [];
  for (let i = 0; i < pauseBins; i += 1) {
    const from = Math.floor((i * pauseStep) / 0.1);
    const to = Math.max(from + 1, Math.floor(((i + 1) * pauseStep) / 0.1));
    const slice = audio.pause.slice(from, to).filter((v) => Number.isFinite(v));
    pauseValues.push(round(slice.reduce((a, b) => a + b, 0), 2));
  }
  return {
    step: displayStep,
    pauseStep,
    pitch: agg.pitch,
    speed: agg.rate,
    energy: agg.energy,
    pause: pauseValues,
  };
}

export function buildHighlights(tension, step, events, audio, duration) {
  const values = tension.filter((v) => Number.isFinite(v));
  if (!values.length) return [];
  const average = mean(values) ?? 0;
  const deviation = std(values);
  const threshold = Math.max(average + deviation * 0.35, quantile(values, 0.72));
  // 候选 = 高于阈值的点 + 局部极大值（短素材显示步长较粗，避免只产出 1 个特写）
  const candidates = [];
  tension.forEach((value, index) => {
    if (!Number.isFinite(value)) return;
    const prev = tension[index - 1];
    const next = tension[index + 1];
    const isLocalMax = (prev === undefined || value >= prev) && (next === undefined || value >= next);
    if (value >= threshold || (isLocalMax && value >= average * 0.92)) {
      candidates.push({ value, t: index * step });
    }
  });
  (audio?.pauseEvents || []).forEach((pause) => {
    candidates.push({ value: average + Math.min(12, pause.dur * 8), t: pause.start });
  });
  candidates.sort((a, b) => b.value - a.value);

  const picked = [];
  // 短素材按比例缩小最小间隔与窗口，避免 10–20 秒片段只产出 1 个特写
  const separation = Math.max(1.6, Math.min(12, duration / 6));
  candidates.forEach((item) => {
    if (picked.length >= 5) return;
    if (picked.some((p) => Math.abs(p.t - item.t) < separation)) return;
    picked.push(item);
  });

  const win = Math.max(2.4, Math.min(10, duration / 3));
  const eventsList = events || [];
  return picked.sort((a, b) => a.t - b.t).map((peak, index) => {
    const start = Math.max(0, Math.min(duration - win, peak.t - win / 2));
    const end = Math.min(duration, start + win);
    const inWindow = eventsList.filter((e) => e.t >= start - 1 && e.t <= end + 1);
    const tags = [];
    const labels = [...new Set(inWindow.map((e) => e.label))];
    labels.slice(0, 2).forEach((label) => tags.push(label));

    if (audio) {
      const from = Math.floor(start / 0.1);
      const to = Math.min(audio.pause.length, Math.ceil(end / 0.1));
      const pauses = audio.pause.slice(from, to).filter((v) => Number.isFinite(v));
      const pauseTotal = pauses.reduce((a, b) => a + b, 0);
      if (pauseTotal >= PAUSE_MIN_SEC) tags.push(`停顿 ${pauseTotal.toFixed(1)}s`);

      const pitchSlice = audio.pitch.slice(from, to).filter((v) => Number.isFinite(v));
      if (pitchSlice.length >= 3 && Math.max(...pitchSlice) - Math.min(...pitchSlice) > 18) tags.push('音高波动');

      const rateSlice = audio.rate.slice(from, to).filter((v) => Number.isFinite(v));
      const rateMedian = median(audio.rate.filter((v) => Number.isFinite(v)));
      if (rateSlice.length >= 3 && rateMedian && Math.max(...rateSlice.map((v) => Math.abs(v - rateMedian))) > 0.7) tags.push('语速变化');

      const energySlice = audio.energy.slice(from, to).filter((v) => Number.isFinite(v));
      if (energySlice.length >= 3 && std(energySlice) > 0.08) tags.push('能量变化');
    }

    const uniqueTags = [...new Set(tags)].slice(0, 3);
    if (!uniqueTags.length) uniqueTags.push('表达波动');

    const localValues = tension.slice(
      Math.floor(start / step),
      Math.max(Math.floor(start / step) + 1, Math.ceil(end / step)),
    ).filter((v) => Number.isFinite(v));
    const localTension = Math.round(mean(localValues) ?? peak.value);
    const summary = `该时段内${uniqueTags.join('、')}较为集中，局部波动 ${localTension}。以上为时间对齐后的描述性统计，需结合原始语境回看。`;

    return {
      id: `hl-up-${index + 1}`,
      start: round(start, 1),
      end: round(end, 1),
      center: round((start + end) / 2, 1),
      impact: Math.round(clamp(peak.value - average + 10, 8, 32)),
      title: uniqueTags.slice(0, 2).join('与'),
      tags: uniqueTags,
      localTension,
      summary,
      quote: `语音活动段 · ${formatTimeText(start)}–${formatTimeText(end)}`,
      real: true,
    };
  });
}

export function buildStats(tension, duration, step) {
  const values = tension.filter((v) => Number.isFinite(v));
  const meanValue = mean(values) ?? 0;
  const p90 = quantile(values, 0.9);
  const peak = values.length ? Math.max(...values) : 0;
  const peakAt = Math.max(0, tension.findIndex((v) => v === peak)) * step;
  const highDuration = tension.filter((v) => (v ?? 0) >= 70).length * step;
  return {
    mean: Math.round(meanValue),
    p90: Math.round(p90),
    peak: Math.round(peak),
    peakAt: Math.round(peakAt),
    highDuration: Math.round(highDuration),
    highRatio: duration ? Math.round((highDuration / duration) * 100) : 0,
  };
}

function formatTimeText(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildDimensions({ faceGrid, audio, tension }) {
  const faceValues = faceGrid
    ? faceGrid.signals.browRaise.map((_, i) => {
        const s = faceGrid.signals;
        return (
          (s.browRaise[i] ?? 0) * 0.24 + (s.smile[i] ?? 0) * 0.16 +
          (s.gazeShift[i] ?? 0) * 0.2 + (s.browFurrow[i] ?? 0) * 0.2 +
          (s.lipPress[i] ?? 0) * 0.14 + (s.headTilt[i] ?? 0) * 0.06
        );
      })
    : [];
  const face = faceValues.length ? Math.round(clamp(mean(faceValues) * 160, 12, 96)) : 0;

  const pitchValues = (audio?.pitch || []).filter((v) => Number.isFinite(v));
  const rateValues = (audio?.rate || []).filter((v) => Number.isFinite(v));
  const voice = pitchValues.length
    ? Math.round(clamp(30 + std(pitchValues) * 2.4 + std(rateValues) * 12, 14, 96))
    : 0;

  const pauseTotal = (audio?.pauseEvents || []).reduce((sum, p) => sum + p.dur, 0);
  const rhythm = audio
    ? Math.round(clamp(28 + (pauseTotal / Math.max(1, audio.duration)) * 120 + Math.min(10, (audio.pauseEvents?.length || 0) * 1.2), 14, 96))
    : 0;

  const fallback = Math.round(clamp(mean(tension.filter((v) => Number.isFinite(v))) ?? 0, 0, 100));
  return {
    face: { label: '面部动作', value: face || fallback, note: faceGrid ? '面部动作信号的时间均值（描述性）' : '面部通道未启用' },
    voice: { label: '语音起伏', value: voice || fallback, note: voice ? '基频与近似语速的离散程度' : '语音通道无可用数据' },
    rhythm: { label: '节奏变化', value: rhythm || fallback, note: rhythm ? '停顿时长与停顿次数' : '语音通道无可用数据' },
  };
}

export function buildSignalIntegrity({ audio, faceGrid, framesMeta }) {
  const audioScore = audio ? (audio.stats.voicedRatio * 55 + audio.stats.pitchCoverage * 45) : 0;
  const facePresent = framesMeta?.presentCount || 0;
  const frameCount = Math.max(1, framesMeta?.checkpointCount || 0);
  const faceRatio = facePresent / frameCount;
  const faceScore = faceGrid ? faceRatio * 100 : 0;
  const parts = [];
  if (audio) parts.push(audioScore * 0.6);
  if (faceGrid) parts.push(faceScore * 0.4);
  if (!parts.length) return 0;
  return Math.round(clamp(parts.reduce((a, b) => a + b, 0) / (audio && faceGrid ? 1 : 0.7), 0, 100));
}
