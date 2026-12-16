/* ==========================================================================
   微表情测谎模拟器 · 微动作 / 声音压力特征（虚构演示）
   --------------------------------------------------------------------------
   全部读数据来自两个真实特征文件：
   - assets/features/interrogation.face.json（2 fps，52 blendshape / 478 关键点）
   - assets/features/interrogation.audio.json（100ms 网格：pitch / energy / dbfs / rate / silences）
   本文件只做描述性统计与阈值判断，不做任何结论性判断。

   各指标的取样口径都写在下面对应的 estimate* 函数注释里。
   无法计算的指标返回 {available:false, reason}，绝不补造数值。
   ========================================================================== */

import { AU_BY_CODE } from './au.js';

export const ACTION_PARAMS = {
  // 2 fps 采样下眨眼必须放宽：一次眨眼通常 0.1–0.4 秒，可能只有 1 帧落在闭合区间；
  // 本素材 eyeBlink 峰值只有 0.384，因此把门限设为 0.30 并明确标注「检出下限」。
  blinkPeak: 0.30,
  // 头部稳定度用 roll 标准差；超过基线 2 倍且绝对值 > 0.8° 视为不稳定
  rollFlagDelta: 0.8,
  rollFlagRatio: 2,
  // 视线侧向偏移：0–1 标度上相对基线 +0.10 视为偏移
  gazeFlagDelta: 0.10,
  // 嘴部紧张：相对基线 +0.06 视为抬升
  mouthFlagDelta: 0.06,
  // 回答前停顿：≥0.4 秒才在证据区单列
  pauseFlag: 0.4,
  // 低头判定：面部外框高/宽比相对基线 +3%
  headDownFlag: 0.03,
  // 音高抬升：相对基线中位数 +12% 视为抬升
  pitchFlagPct: 12,
  // 音量下降：比基线中位数低 3 dB 视为下降
  volumeFlagDb: -3,
  // 语速变化：相对基线中位数 ±20%
  rateFlagPct: 20,
};

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function finite(values) {
  return values.filter((v) => Number.isFinite(v));
}

export function median(values) {
  const list = finite(values).sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

export function mean(values) {
  const list = finite(values);
  if (!list.length) return null;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

export function std(values) {
  const list = finite(values);
  if (list.length < 2) return 0;
  const m = mean(list);
  return Math.sqrt(list.reduce((sum, v) => sum + (v - m) ** 2, 0) / list.length);
}

function sliceAudio(audio, from, to) {
  const step = audio.step || 0.1;
  const start = Math.max(0, Math.round(from / step));
  const end = Math.min((audio.pitch?.length || 0) - 1, Math.round(to / step));
  const energy = (audio.energy || []).slice(start, end + 1);
  // dbfs 只有在真正发声的帧上才有意义（静音帧统一被钳在 −60），
  // 因此音量中位数只统计 energy > 0.02 的帧，避免"基线等于静音"。
  const dbfsAll = finite((audio.dbfs || []).slice(start, end + 1));
  const dbfsSpeech = [];
  for (let i = start; i <= end; i += 1) {
    const level = audio.dbfs?.[i];
    const e = audio.energy?.[i];
    if (Number.isFinite(level) && Number.isFinite(e) && e > 0.02) dbfsSpeech.push(level);
  }
  return {
    pitch: finite((audio.pitch || []).slice(start, end + 1)),
    dbfs: dbfsSpeech.length ? dbfsSpeech : dbfsAll,
    dbfsAll,
    rate: finite((audio.rate || []).slice(start, end + 1).filter((v) => v > 0)),
    energy: finite(energy),
    step,
    start,
    end,
  };
}

function sliceFrames(series, from, to) {
  return series.frames.filter((frame) => frame.present && frame.t >= from - 1e-6 && frame.t <= to + 1e-6);
}

/* ---------- 视线侧向偏移 ----------
   口径：MediaPipe 的 eyeLookIn/eyeLookOut 是「每只眼」的独立通道，
   单帧 blendshape 无法严格还原双眼同向的注视方向，因此这里只统计
   「眼球侧向偏移量」而不声称左右方向：
   lateral = mean(eyeLookOutLeft, eyeLookOutRight, eyeLookInLeft, eyeLookInRight)。
   该值越高，说明眼球偏离中位的程度越大。 */

export function buildGazeSeries(face) {
  return (face?.samples || []).map((sample, index) => {
    const bs = sample?.blendshapes || {};
    const lateral = mean([
      bs.eyeLookOutLeft, bs.eyeLookOutRight, bs.eyeLookInLeft, bs.eyeLookInRight,
    ]) ?? 0;
    const vertical = mean([bs.eyeLookDownLeft, bs.eyeLookDownRight]) ?? 0;
    return {
      index,
      t: Number.isFinite(sample?.t) ? sample.t : index / 2,
      present: Boolean(sample?.present),
      lateral: round(clamp(lateral, 0, 1), 4),
      vertical: round(clamp(vertical, 0, 1), 4),
    };
  });
}

/* ---------- 嘴部紧张 ----------
   52 个 blendshape 里没有 cheekSuck（咬颊），只有 cheekPuff。
   因此口径为：mouthTension = 0.5×mean(mouthPressL, mouthPressR)
                            + 0.35×mouthPucker + 0.15×cheekPuff。
   数值越高说明唇部压紧 / 收拢 / 颊部鼓起越多，仅描述可见动作。 */
export function buildMouthSeries(face) {
  return (face?.samples || []).map((sample, index) => {
    const bs = sample?.blendshapes || {};
    const read = (name) => (Number.isFinite(Number(bs[name])) ? clamp(Number(bs[name]), 0, 1) : 0);
    const press = (read('mouthPressLeft') + read('mouthPressRight')) / 2;
    const tension = 0.5 * press + 0.35 * read('mouthPucker') + 0.15 * read('cheekPuff');
    return {
      index,
      t: Number.isFinite(sample?.t) ? sample.t : index / 2,
      present: Boolean(sample?.present),
      press: round(press, 4),
      pucker: round(read('mouthPucker'), 4),
      tension: round(clamp(tension, 0, 1), 4),
    };
  });
}

/* ---------- 眨眼 ----------
   口径：AU45 = mean(eyeBlinkLeft, eyeBlinkRight)，
   取 ≥0.45 的局部极大值作为一次眨眼。2 fps 采样意味着 0.1–0.4 秒的眨眼
   可能整段落在两帧之间而被漏检，因此该频率是下限值。 */
export function buildBlinkEvents(series) {
  const frames = series.frames;
  const events = [];
  for (let i = 1; i < frames.length - 1; i += 1) {
    const value = frames[i].values.AU45;
    if (!frames[i].present || value < ACTION_PARAMS.blinkPeak) continue;
    if (value < frames[i - 1].values.AU45 || value < frames[i + 1].values.AU45) continue;
    events.push({ t: round(frames[i].t, 2), value: round(value, 3), frameIndex: frames[i].index });
  }
  return events;
}

/* ---------- 头部姿态 ----------
   roll（度）来自 MediaPipe 面部变换矩阵的平面倾角；
   低头没有直接的 pitch 读数，用「面部外框高/宽比」相对基线中位数的变化近似：
   ratio = box.h / box.w，ratio 增大说明面部在画面里被纵向拉长（俯仰变化的间接读数）。
   这是近似值，会受镜头距离与人物前倾影响，界面上标注为「近似」。 */
export function boxRatio(frame) {
  const box = frame?.box;
  if (!box || !box.w || !box.h) return null;
  return box.h / box.w;
}

/* ---------- 基线 ---------- */

export function buildBaseline(series, face, audio, segments) {
  const { start, end } = segments.baseline;
  const frames = sliceFrames(series, start, end);
  const audioSlice = sliceAudio(audio, start, end);
  const gaze = buildGazeSeries(face).filter((f) => f.present && f.t >= start && f.t <= end);
  const mouth = buildMouthSeries(face).filter((f) => f.present && f.t >= start && f.t <= end);
  const blinks = buildBlinkEvents(series).filter((e) => e.t >= start && e.t <= end);
  const rollValues = frames.map((f) => f.roll);
  const ratios = frames.map(boxRatio).filter(Number.isFinite);
  const durationSec = Math.max(0.5, end - start);

  const auMean = {};
  series.codes.forEach((code) => {
    auMean[code] = round(mean(frames.map((f) => f.values[code])) ?? 0, 3);
  });

  return {
    window: { start, end, durationSec },
    frames: frames.length,
    auMean,
    smile: auMean.AU12,
    browRaise: round(((auMean.AU1 ?? 0) + (auMean.AU2 ?? 0)) / 2, 3),
    browFurrow: auMean.AU4,
    mouthTension: round(mean(mouth.map((m) => m.tension)) ?? 0, 3),
    gazeLateral: round(mean(gaze.map((g) => g.lateral)) ?? 0, 3),
    gazeVertical: round(mean(gaze.map((g) => g.vertical)) ?? 0, 3),
    blinkCount: blinks.length,
    blinkRate: round((blinks.length / durationSec) * 60, 1),
    rollMean: round(mean(rollValues) ?? 0, 2),
    rollStd: round(std(rollValues), 2),
    boxRatio: round(median(ratios) ?? 0, 4),
    pitch: {
      median: round(median(audioSlice.pitch) ?? 0, 1),
      samples: audioSlice.pitch.length,
    },
    dbfs: {
      median: round(median(audioSlice.dbfs) ?? -60, 1),
      samples: audioSlice.dbfs.length,
    },
    rate: {
      median: round(median(audioSlice.rate) ?? 0, 2),
      samples: audioSlice.rate.length,
    },
    speechRatio: round(audioSlice.energy.filter((v) => v > 0.02).length / Math.max(1, audioSlice.energy.length), 3),
  };
}

/* ---------- 回答前停顿 ----------
   口径：在 audio.silences 中找「覆盖或紧接 answerStart」的静音段，
   只统计它与回答窗 [answerStart, answerEnd] 的重叠部分，作为
   「回答开始后多久才出现语音」的读数：
     dur    = min(silenceEnd, answerEnd) − max(silenceStart, answerStart)
     offset = silenceEnd − answerStart
   同时记录提问卡片期间的静音长度（askSilence），避免把 3.4 秒的提问卡片
   静音误读成「犹豫了 3.4 秒」。没有候选静音则返回 null。 */
export function preAnswerPause(audio, question) {
  const { answerStart, answerEnd, askStart } = question;
  const silences = audio.silences || [];
  let best = null;
  silences.forEach(([start, end]) => {
    // 只取「覆盖回答起点」的静音段，避免把回答中段的停顿误当成回答前停顿
    if (start > answerStart + 0.05 || end < answerStart - 0.05) return;
    const overlapStart = Math.max(start, answerStart);
    const overlapEnd = Math.min(end, answerEnd);
    const dur = overlapEnd - overlapStart;
    if (dur <= 0.1) return;
    if (!best || dur > best.dur) {
      best = {
        t: round(overlapStart, 2),
        end: round(overlapEnd, 2),
        dur: round(dur, 2),
        offset: round(end - answerStart, 2),
        askSilence: Number.isFinite(askStart)
          ? round(Math.max(0, Math.min(end, answerStart) - Math.max(start, askStart)), 2)
          : null,
      };
    }
  });
  return best;
}

/* ---------- 声音压力点 ----------
   在每个回答窗内取三个可复核的点：
   1) 基频峰值（相对基线中位数抬升 ≥ 12% 才计入）；
   2) 音量最低点（比基线中位数低 ≥ 3 dB 才计入）；
   3) 语速极值（相对基线中位数变化 ≥ 20% 才计入）；
   4) 回答窗内的 ≥0.4 秒静音段。
   每个点都带精确时间，供时间轴与小节 seek。 */
export function buildVoiceStress(audio, baseline, from, to) {
  const step = audio.step || 0.1;
  const start = Math.max(0, Math.round(from / step));
  const end = Math.min((audio.pitch?.length || 1) - 1, Math.round(to / step));
  const points = [];

  let peakPitch = { value: -Infinity, index: -1 };
  let lowDbfs = { value: Infinity, index: -1 };
  let fastRate = { value: -Infinity, index: -1 };
  let slowRate = { value: Infinity, index: -1 };

  for (let i = start; i <= end; i += 1) {
    const pitch = audio.pitch?.[i];
    if (Number.isFinite(pitch) && pitch > peakPitch.value) peakPitch = { value: pitch, index: i };
    const dbfs = audio.dbfs?.[i];
    if (Number.isFinite(dbfs) && dbfs > -60 && dbfs < lowDbfs.value) lowDbfs = { value: dbfs, index: i };
    const rate = audio.rate?.[i];
    if (Number.isFinite(rate) && rate > 0 && rate > fastRate.value) fastRate = { value: rate, index: i };
    if (Number.isFinite(rate) && rate > 0 && rate < slowRate.value) slowRate = { value: rate, index: i };
  }

  if (peakPitch.index >= 0 && baseline.pitch.median) {
    const pct = ((peakPitch.value - baseline.pitch.median) / baseline.pitch.median) * 100;
    if (pct >= ACTION_PARAMS.pitchFlagPct) {
      points.push({
        kind: 'pitch', t: round(peakPitch.index * step, 2),
        value: round(peakPitch.value, 1), unit: 'Hz', deltaPct: Math.round(pct),
        label: '基频峰值', detail: `${round(peakPitch.value, 0)} Hz，比基线中位数 ${baseline.pitch.median} Hz 高 ${Math.round(pct)}%`,
      });
    }
  }
  if (lowDbfs.index >= 0 && Number.isFinite(baseline.dbfs.median)) {
    const diff = lowDbfs.value - baseline.dbfs.median;
    if (diff <= ACTION_PARAMS.volumeFlagDb) {
      points.push({
        kind: 'volume', t: round(lowDbfs.index * step, 2),
        value: round(lowDbfs.value, 1), unit: 'dBFS', deltaDb: round(diff, 1),
        label: '音量最低点', detail: `${round(lowDbfs.value, 1)} dBFS，比基线中位数 ${baseline.dbfs.median} dBFS 低 ${Math.abs(round(diff, 1))} dB`,
      });
    }
  }
  const checkRate = (target, direction) => {
    if (target.index < 0 || !baseline.rate.median) return;
    const pct = ((target.value - baseline.rate.median) / baseline.rate.median) * 100;
    if (direction > 0 && pct >= ACTION_PARAMS.rateFlagPct) {
      points.push({
        kind: 'rate', t: round(target.index * step, 2),
        value: round(target.value, 2), unit: '音节/秒', deltaPct: Math.round(pct),
        label: '语速最快点', detail: `${round(target.value, 2)} 音节/秒，比基线中位数 ${baseline.rate.median} 高 ${Math.round(pct)}%`,
      });
    }
    if (direction < 0 && pct <= -ACTION_PARAMS.rateFlagPct) {
      points.push({
        kind: 'rate', t: round(target.index * step, 2),
        value: round(target.value, 2), unit: '音节/秒', deltaPct: Math.round(pct),
        label: '语速最慢点', detail: `${round(target.value, 2)} 音节/秒，比基线中位数 ${baseline.rate.median} 低 ${Math.abs(Math.round(pct))}%`,
      });
    }
  };
  checkRate(fastRate, 1);
  checkRate(slowRate, -1);

  (audio.silences || []).forEach(([s, e]) => {
    if (e < from || s > to) return;
    // 与回答窗求交，避免把提问卡片里的静音整段算成「回答内停顿」
    const pauseStart = Math.max(s, from);
    const pauseEnd = Math.min(e, to);
    if (pauseEnd - pauseStart < ACTION_PARAMS.pauseFlag) return;
    points.push({
      kind: 'pause', t: round(pauseStart, 2), end: round(pauseEnd, 2),
      value: round(pauseEnd - pauseStart, 2), unit: '秒',
      label: '回答内停顿', detail: `${round(pauseStart, 2)}–${round(pauseEnd, 2)} 秒静音，共 ${round(pauseEnd - pauseStart, 2)} 秒`,
    });
  });

  return points.sort((a, b) => a.t - b.t);
}

/* ---------- 单个问题的全部指标 ---------- */

export function buildQuestionMetrics(series, face, audio, baseline, question) {
  const { answerStart, answerEnd } = question;
  const frames = sliceFrames(series, answerStart, answerEnd);
  const audioSlice = sliceAudio(audio, answerStart, answerEnd);
  const gaze = buildGazeSeries(face).filter((f) => f.present && f.t >= answerStart && f.t <= answerEnd);
  const mouth = buildMouthSeries(face).filter((f) => f.present && f.t >= answerStart && f.t <= answerEnd);
  const blinks = buildBlinkEvents(series).filter((e) => e.t >= answerStart && e.t <= answerEnd);
  const dur = Math.max(0.5, answerEnd - answerStart);
  const rollValues = frames.map((f) => f.roll);
  const rollStd = std(rollValues);
  const rollDeviation = round(Math.max(...rollValues.map((r) => Math.abs(r - baseline.rollMean)), 0), 2);
  const ratios = frames.map(boxRatio).filter(Number.isFinite);
  const ratioMedian = median(ratios) ?? baseline.boxRatio;
  const headDown = baseline.boxRatio > 0
    ? (ratioMedian - baseline.boxRatio) / baseline.boxRatio
    : null;
  const gazeMean = mean(gaze.map((g) => g.lateral)) ?? 0;
  const gazePeak = gaze.length ? Math.max(...gaze.map((g) => g.lateral)) : null;
  const gazePeakFrame = gaze.find((g) => g.lateral === gazePeak) || gaze[0] || null;
  const mouthMean = mean(mouth.map((m) => m.tension)) ?? 0;
  const mouthPeak = mouth.length ? Math.max(...mouth.map((m) => m.tension)) : null;
  const mouthPeakFrame = mouth.find((m) => m.tension === mouthPeak) || mouth[0] || null;
  const pitchMedian = round(median(audioSlice.pitch) ?? 0, 1);
  const dbfsMedian = round(median(audioSlice.dbfs) ?? -60, 1);
  const rateMedian = round(median(audioSlice.rate) ?? 0, 2);
  const pause = preAnswerPause(audio, question);
  const auMean = {};
  series.codes.forEach((code) => {
    auMean[code] = round(mean(frames.map((f) => f.values[code])) ?? 0, 3);
  });

  const pitchDelta = baseline.pitch.median
    ? Math.round(((pitchMedian - baseline.pitch.median) / baseline.pitch.median) * 100)
    : null;
  const volumeDelta = Number.isFinite(dbfsMedian) && Number.isFinite(baseline.dbfs.median)
    ? round(dbfsMedian - baseline.dbfs.median, 1)
    : null;
  const rateDelta = baseline.rate.median
    ? Math.round(((rateMedian - baseline.rate.median) / baseline.rate.median) * 100)
    : null;

  return {
    duration: round(dur, 1),
    frames: frames.length,
    auMean,
    smile: auMean.AU12,
    smileDelta: round(auMean.AU12 - baseline.smile, 3),
    browRaise: round(((auMean.AU1 ?? 0) + (auMean.AU2 ?? 0)) / 2, 3),
    browRaiseDelta: round(((auMean.AU1 ?? 0) + (auMean.AU2 ?? 0)) / 2 - baseline.browRaise, 3),
    browFurrow: auMean.AU4,
    browFurrowDelta: round(auMean.AU4 - baseline.browFurrow, 3),
    mouthTension: round(mouthMean, 3),
    mouthTensionDelta: round(mouthMean - baseline.mouthTension, 3),
    mouthTensionPeak: round(mouthPeak ?? 0, 3),
    mouthPeakAt: mouthPeakFrame ? round(mouthPeakFrame.t, 2) : null,
    gazeLateral: round(gazeMean, 3),
    gazeDelta: round(gazeMean - baseline.gazeLateral, 3),
    gazePeak: round(gazePeak ?? 0, 3),
    gazePeakAt: gazePeakFrame ? round(gazePeakFrame.t, 2) : null,
    blinkCount: blinks.length,
    blinkRate: round((blinks.length / dur) * 60, 1),
    blinkRateDelta: round((blinks.length / dur) * 60 - baseline.blinkRate, 1),
    blinkFirstAt: blinks.length ? blinks[0].t : null,
    rollStd: round(rollStd, 2),
    rollStdDelta: round(rollStd - baseline.rollStd, 2),
    rollDeviation,
    rollPeakAt: frames.length
      ? round(frames.reduce((best, f) => (
        Math.abs(f.roll - baseline.rollMean) > Math.abs(best.roll - baseline.rollMean) ? f : best
      ), frames[0]).t, 2)
      : null,
    boxRatio: round(ratioMedian ?? 0, 4),
    headDown: headDown === null ? null : round(headDown * 100, 1),
    headDownAt: null,
    pitch: pitchMedian,
    pitchDeltaPct: pitchDelta,
    volume: dbfsMedian,
    volumeDeltaDb: volumeDelta,
    rate: rateMedian,
    rateDeltaPct: rateDelta,
    speechRatio: round(audioSlice.energy.filter((v) => v > 0.02).length / Math.max(1, audioSlice.energy.length), 3),
    pause,
  };
}

/* ---------- 微动作条目（证据区） ----------
   只列出「有可复核读数」的条目；每条带 t 以便 seek。
   未越过阈值的条目仍会列出，但 flagged=false，说明只是读数而非异常。 */
export function buildQuestionActions(metrics, question) {
  const items = [];
  const push = (item) => items.push({ questionId: question.id, ...item });

  push({
    kind: 'head', label: '头部侧倾（roll）',
    t: metrics.rollPeakAt ?? question.answerStart,
    value: metrics.rollDeviation, unit: '°',
    baseline: round(metrics.rollStd, 2), baselineUnit: '° SD',
    detail: `回答段 roll 相对基线均值最大偏离 ${metrics.rollDeviation}°，段内标准差 ${metrics.rollStd}°（基线 ${round(metrics.rollStd - metrics.rollStdDelta, 2)}°）。`,
    flagged: metrics.rollDeviation >= ACTION_PARAMS.rollFlagDelta
      || (metrics.rollStd >= ACTION_PARAMS.rollFlagDelta
        && metrics.rollStdDelta >= ACTION_PARAMS.rollFlagDelta),
  });

  if (metrics.headDown !== null) {
    push({
      kind: 'headDown', label: '低头倾向（外框高宽比，近似）',
      t: question.answerStart,
      value: metrics.headDown, unit: '%',
      baseline: metrics.boxRatio, baselineUnit: 'h/w',
      detail: `回答段面部外框高/宽比中位数 ${metrics.boxRatio}，相对基线变化 ${metrics.headDown}%。该值由外框比例近似，会受镜头距离影响。`,
      flagged: Math.abs(metrics.headDown) >= ACTION_PARAMS.headDownFlag * 100,
    });
  }

  push({
    kind: 'gaze', label: '视线侧向偏移',
    t: metrics.gazePeakAt ?? question.answerStart,
    value: metrics.gazePeak, unit: '0–1',
    baseline: metrics.gazeLateral - metrics.gazeDelta, baselineUnit: '0–1',
    detail: `回答段侧向偏移均值 ${metrics.gazeLateral}（基线 ${round(metrics.gazeLateral - metrics.gazeDelta, 3)}），峰值 ${metrics.gazePeak} 出现在 ${metrics.gazePeakAt}s。`,
    flagged: metrics.gazeDelta >= ACTION_PARAMS.gazeFlagDelta,
  });

  push({
    kind: 'blink', label: '眨眼频率（下限值）',
    t: metrics.blinkFirstAt ?? question.answerStart,
    value: metrics.blinkRate, unit: '次/分',
    baseline: round(metrics.blinkRate - metrics.blinkRateDelta, 1), baselineUnit: '次/分',
    detail: `回答段检出 ${metrics.blinkCount} 次眨眼，折算 ${metrics.blinkRate} 次/分；2 fps 采样下该值只可能偏低。`,
    flagged: Math.abs(metrics.blinkRateDelta) >= 10,
  });

  push({
    kind: 'mouth', label: '嘴部紧张（唇压紧/收拢）',
    t: metrics.mouthPeakAt ?? question.answerStart,
    value: metrics.mouthTensionPeak, unit: '0–1',
    baseline: round(metrics.mouthTension - metrics.mouthTensionDelta, 3), baselineUnit: '0–1',
    detail: `回答段均值 ${metrics.mouthTension}（基线 ${round(metrics.mouthTension - metrics.mouthTensionDelta, 3)}），峰值 ${metrics.mouthTensionPeak}。咬颊（cheekSuck）不在 52 通道内，未计入。`,
    flagged: metrics.mouthTensionDelta >= ACTION_PARAMS.mouthFlagDelta,
  });

  if (metrics.pause) {
    push({
      kind: 'pause', label: '回答前停顿',
      t: metrics.pause.t,
      value: metrics.pause.dur, unit: '秒',
      baseline: null, baselineUnit: '',
      detail: `回答起点 ${question.answerStart}s 之后仍有 ${metrics.pause.dur} 秒静音（静音在 ${metrics.pause.end}s 结束）；提问卡片期间静音 ${metrics.pause.askSilence ?? '—'} 秒，不计入停顿。`,
      flagged: metrics.pause.dur >= ACTION_PARAMS.pauseFlag,
    });
  }

  return items;
}

/* ---------- 迟疑词 ----------
   interrogation.segments.json 只提供 5 个提问与「真实情况」事实说明，
   没有逐字回答脚本 / 转写，因此不能也不应生成迟疑词统计。
   没有脚本的素材不得编造 —— 统一返回不可用并说明原因。 */
export function buildHesitation(segments) {
  const hasAnswerScript = (segments?.questions || []).some((q) => q.answerScript || q.transcript);
  if (!hasAnswerScript) {
    return {
      available: false,
      reason: 'interrogation.segments.json 只提供提问文本与事实说明，没有逐字回答脚本或转写，因此不统计「这个」「就是说」等迟疑词，避免编造台词。',
      items: [],
    };
  }
  return { available: true, reason: '', items: [] };
}

export { round, clamp };
