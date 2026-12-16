/* ==========================================================================
   微表情测谎模拟器 · 微表情 / 不对称 / 抑制型检测（虚构演示）
   --------------------------------------------------------------------------
   输入是 au.js 生成的逐帧 AU 序列（2 fps，步长 0.5s，共 168 帧）。
   输出统一事件结构：
     { t, dur, au, intensity, kind:'micro'|'asymmetry'|'suppressed',
       frameIndex, box, roll }

   ── 检出参数与出处 ──────────────────────────────────────────────────────
   1) 微表情时长：< 0.5 秒。
      出处：Ekman & Friesen 对「微表情」的经典界定（持续时间 1/25–1/15 秒），
      以及 Yan et al. (2013) 在微表情数据库中使用「≤ 500ms」作为筛选口径。
      本文件的采样率是 2 fps（0.5 秒/帧），所以「< 0.5 秒」在采样上只能表现为
      「单帧尖峰」：峰值帧左右各一帧（各 0.5 秒）都必须回落。因此本模块报告的
      持续时长固定为 0.5 秒，并在界面上标注「采样分辨率下限」，不假装有更高精度。

   2) 峰值阈值：
      peak ≥ max(0.30, 该 AU 段内中位数 + 0.15)。
      0.30 是本文件 52 个 blendshape 在 0–1 标度上的经验门限（低于 0.30 的读数
      在肉眼回看时与中性帧难以区分）；+0.15 是相对该 AU 自身基线的抬升量，
      用来避免把「本来就长期偏高的 AU」全部判成微表情。
      两个数字都是工程参数，在本文件上标定，不是临床或司法标准。

   3) 回落比例：峰值帧前后各一帧必须 ≤ 峰值 × 0.6。
      0.6 取自「起落后回到峰值六成以下」的常用工程写法，用于排除缓慢起伏。

   4) 左右不对称：|左 − 右| ≥ max(0.20, 该 AU 左右差的中位数 + 0.10)，
      且较强一侧 ≥ 0.28。
      0.20 是 0–1 标度上 20% 的差异量级，与面部不对称研究中常用的
      「明显不对称」量级一致；0.28 保证弱侧不是接近 0 的噪声；
      「中位数 + 0.10」用于排除个体固有的静态左右差异（本素材的
      browOuterUpLeft/Right 中位差就有 0.30），只保留相对自身基线的变化。

   5) 抑制型表情：主动 AU ≥ 0.25、拮抗 AU ≥ 0.22，且两者都高于各自段内中位数
      （主动 +0.10、拮抗 +0.08）。阈值与拮抗对（AU12↔AU24/AU23、AU2↔AU4、
      AU5↔AU7、AU6↔AU15）来自 FACS 的拮抗肌群关系，数值为工程标定。

   所有阈值集中在 MICRO_PARAMS，便于复核；不引入随机数。
   ========================================================================== */

import { AU_BY_CODE, ANTAGONIST_PAIRS, EXPRESSION_AUS } from './au.js';

export const MICRO_PARAMS = {
  peakFloor: 0.30,
  peakOverMedian: 0.15,
  returnRatio: 0.6,
  sideWindowFrames: 1,
  asymDiff: 0.20,
  asymStrong: 0.28,
  asymOverMedian: 0.10,
  suppressedAgonist: 0.25,
  suppressedAntagonist: 0.22,
  suppressedAgonistOverMedian: 0.10,
  suppressedAntagonistOverMedian: 0.08,
  mergeGapSec: 0.6,
};

export const MICRO_LIMITS = [
  '采样率 2 fps（0.5 秒/帧）：短于 0.5 秒的动作只能表现为单帧尖峰，时长按 0.5 秒的下限报告。',
  '眨眼、说话时的张口等生理动作会被一并检出，需要人工回看区分。',
  '光照、遮挡、压缩、面部朝向都会改变 blendshape 读数，检出结果只描述画面读数。',
];

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const median = (values) => {
  const list = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!list.length) return 0;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
};

function inRange(frame, range) {
  if (!range) return true;
  return frame.t >= range.from - 0.001 && frame.t <= range.to + 0.001;
}

/* ---------- ① 微表情：单帧尖峰 + 前后回落 ---------- */

function detectMicroAU(series, code, params) {
  const frames = series.frames;
  const present = frames.filter((f) => f.present);
  if (present.length < 3) return [];
  const med = median(present.map((f) => f.values[code]));
  const threshold = Math.max(params.peakFloor, med + params.peakOverMedian);
  const events = [];
  for (let i = 1; i < frames.length - 1; i += 1) {
    const frame = frames[i];
    if (!frame.present) continue;
    const value = frame.values[code];
    if (value < threshold) continue;
    if (value < frames[i - 1].values[code] || value < frames[i + 1].values[code]) continue;
    const prev = frames[i - 1];
    const next = frames[i + 1];
    if (!prev.present || !next.present) continue;
    if (prev.values[code] > value * params.returnRatio) continue;
    if (next.values[code] > value * params.returnRatio) continue;
    // 相邻尖峰只保留更高的那一帧，避免同一次动作数两遍
    if (frames[i + 2]?.present && frames[i + 2].values[code] >= value * 0.95) continue;
    events.push({
      t: round(frame.t, 2),
      dur: round(series.step, 2),
      au: code,
      intensity: round(value, 3),
      kind: 'micro',
      frameIndex: frame.index,
      box: frame.box,
      roll: frame.roll,
      baseline: round(med, 3),
      threshold: round(threshold, 3),
      note: `峰值 ${round(value, 2)}，该 AU 段内中位数 ${round(med, 2)}，前后各 0.5 秒回落至峰值的 60% 以下。`,
    });
  }
  return events;
}

/* ---------- ② 左右不对称 ---------- */

function detectAsymmetryAU(series, code, params) {
  const def = AU_BY_CODE[code];
  if (!def?.sides) return [];
  const frames = series.frames;
  const diffs = frames
    .filter((frame) => frame.present)
    .map((frame) => Math.abs((frame.left[code] ?? 0) - (frame.right[code] ?? 0)));
  const medianDiff = median(diffs);
  const threshold = Math.max(params.asymDiff, medianDiff + params.asymOverMedian);
  const groups = [];
  let current = null;

  frames.forEach((frame) => {
    if (!frame.present) {
      if (current) { groups.push(current); current = null; }
      return;
    }
    const left = frame.left[code] ?? 0;
    const right = frame.right[code] ?? 0;
    const diff = Math.abs(left - right);
    const strong = Math.max(left, right);
    if (diff >= threshold && strong >= params.asymStrong) {
      if (!current) {
        current = { start: frame.t, end: frame.t, peak: diff, peakFrame: frame, peakIndex: frame.index };
      } else if (frame.t - current.end <= params.mergeGapSec + 1e-6) {
        current.end = frame.t;
        if (diff > current.peak) {
          current.peak = diff;
          current.peakFrame = frame;
          current.peakIndex = frame.index;
        }
      } else {
        groups.push(current);
        current = { start: frame.t, end: frame.t, peak: diff, peakFrame: frame, peakIndex: frame.index };
      }
    } else if (current) {
      groups.push(current);
      current = null;
    }
  });
  if (current) groups.push(current);

  return groups.map((group) => {
    const frame = group.peakFrame;
    return {
      t: round(group.start, 2),
      dur: round(Math.max(series.step, group.end - group.start + series.step), 2),
      au: code,
      intensity: round(group.peak, 3),
      kind: 'asymmetry',
      frameIndex: group.peakIndex,
      box: frame.box,
      roll: frame.roll,
      left: round(frame.left[code] ?? 0, 3),
      right: round(frame.right[code] ?? 0, 3),
      medianDiff: round(medianDiff, 3),
      threshold: round(threshold, 3),
      note: `左侧 ${round(frame.left[code] ?? 0, 2)} / 右侧 ${round(frame.right[code] ?? 0, 2)}，差值 ${round(group.peak, 2)}；该 AU 左右差中位数 ${round(medianDiff, 2)}，判定阈值 ${round(threshold, 2)}。`,
    };
  });
}

/* ---------- ③ 抑制型表情 ---------- */

function detectSuppressed(series, params) {
  const frames = series.frames;
  const medians = {};
  series.codes.forEach((code) => {
    medians[code] = median(frames.filter((f) => f.present).map((f) => f.values[code]));
  });

  const hits = [];
  ANTAGONIST_PAIRS.forEach((pair) => {
    frames.forEach((frame) => {
      if (!frame.present) return;
      const agonist = frame.values[pair.agonist] ?? 0;
      if (agonist < Math.max(params.suppressedAgonist, medians[pair.agonist] + params.suppressedAgonistOverMedian)) return;
      pair.antagonists.forEach((code) => {
        const value = frame.values[code] ?? 0;
        if (value < Math.max(params.suppressedAntagonist, medians[code] + params.suppressedAntagonistOverMedian)) return;
        hits.push({
          t: frame.t,
          au: pair.agonist,
          antagonist: code,
          intensity: round(Math.min(agonist, value), 3),
          kind: 'suppressed',
          frameIndex: frame.index,
          box: frame.box,
          roll: frame.roll,
          agonistValue: round(agonist, 3),
          antagonistValue: round(value, 3),
          label: pair.label,
          note: `${pair.agonist} ${round(agonist, 2)} 与拮抗 ${code} ${round(value, 2)} 同步抬升。`,
        });
      });
    });
  });

  hits.sort((a, b) => a.t - b.t);
  const merged = [];
  hits.forEach((hit) => {
    const last = merged[merged.length - 1];
    if (last && last.au === hit.au && last.antagonist === hit.antagonist
      && hit.t - (last.t + last.dur) <= params.mergeGapSec + 1e-6) {
      last.dur = round(hit.t + series.step - last.t, 2);
      if (hit.intensity > last.intensity) {
        last.intensity = hit.intensity;
        last.frameIndex = hit.frameIndex;
        last.box = hit.box;
        last.roll = hit.roll;
        last.agonistValue = hit.agonistValue;
        last.antagonistValue = hit.antagonistValue;
        last.note = hit.note;
      }
      return;
    }
    merged.push({ ...hit, dur: series.step });
  });
  return merged.map((event) => ({ ...event, dur: round(event.dur, 2) }));
}

/**
 * @param {object} series buildAUSeries() 的返回值
 * @param {{from:number,to:number}} [range] 只保留该时间窗内的事件
 */
export function detectEvents(series, range = null) {
  const micro = [];
  const asymmetry = [];
  const suppressed = detectSuppressed(series, MICRO_PARAMS);

  EXPRESSION_AUS.forEach((code) => {
    micro.push(...detectMicroAU(series, code, MICRO_PARAMS));
    asymmetry.push(...detectAsymmetryAU(series, code, MICRO_PARAMS));
  });

  const events = [...micro, ...asymmetry, ...suppressed]
    .filter((event) => inRange({ t: event.t }, range))
    .sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind));

  events.forEach((event, index) => {
    event.id = `${event.kind}-${event.au}-${event.frameIndex}-${index}`;
    const def = AU_BY_CODE[event.au];
    event.auName = def?.name || event.au;
    event.kindLabel = { micro: '微表情', asymmetry: '左右不对称', suppressed: '抑制型' }[event.kind];
    if (event.kind === 'micro') event.detail = `AU${event.au.replace('AU', '')} ${def?.name || ''} 单帧尖峰`;
    if (event.kind === 'asymmetry') event.detail = `${event.au} ${def?.name || ''} 左右不对称`;
    if (event.kind === 'suppressed') event.detail = `${event.au} 与 ${event.antagonist} 同步抬升`;
  });

  return {
    events,
    micro: events.filter((e) => e.kind === 'micro'),
    asymmetry: events.filter((e) => e.kind === 'asymmetry'),
    suppressed: events.filter((e) => e.kind === 'suppressed'),
  };
}

export function countByKind(events) {
  return events.reduce((acc, event) => {
    acc[event.kind] = (acc[event.kind] || 0) + 1;
    return acc;
  }, { micro: 0, asymmetry: 0, suppressed: 0 });
}
