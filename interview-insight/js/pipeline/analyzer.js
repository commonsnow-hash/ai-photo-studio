/* ==========================================================================
   分析编排
   图像/音频特征在浏览器本地真实计算；解读由 Mock provider 生成。
   不上传原始音视频，不写入任何像素。
   ========================================================================== */

import { bandOf, CAVEATS } from '../data.js';
import {
  DEFAULT_FPS, DISCLAIMER_FULL, FACE_SOURCE_LABELS, GRID_STEP, LIMITS,
  MAX_CHECKPOINTS, STAGES,
} from './constants.js';
import {
  alignAudioGrid, alignFaceGrid, median, mean, quantile, round, std,
} from './grid.js';
import { extractAudioFeatures } from './audio-features.js';
import { FaceTracker, generateMockFaceSamples } from './face-tracker.js';
import { probeVideo, sampleVideo, VideoSamplerError } from './frame-sampler.js';
import {
  buildDimensions, buildHighlights, buildSegments, buildSignalIntegrity,
  buildStats, buildTensionGrid, buildVoiceDisplay, extractFaceEvents,
} from './analysis-core.js';
import { buildInterpretationPayload, createInterpreter } from './interpreter.js';
import {
  buildEmphasis, buildPitchStats, buildSilences, buildWaveform,
} from './metrics.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export class AnalysisError extends Error {
  constructor(message, code, detail = null) {
    super(message);
    this.name = 'AnalysisError';
    this.code = code;
    this.detail = detail;
  }
}

function aggregateSeries(values, step, displayStep) {
  const count = Math.max(1, Math.ceil((values.length * step) / displayStep));
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const from = Math.floor((i * displayStep) / step);
    const to = Math.max(from + 1, Math.floor(((i + 1) * displayStep) / step));
    const slice = values.slice(from, to).filter((v) => Number.isFinite(v));
    out.push(slice.length ? round(mean(slice), 1) : null);
  }
  return out;
}

function makeProgressEmitter(onProgress) {
  return (stageKey, ratio, detail) => {
    const index = STAGES.findIndex((s) => s.key === stageKey);
    const before = STAGES.slice(0, Math.max(0, index)).reduce((sum, s) => sum + s.weight, 0);
    const stage = STAGES[index] || STAGES[STAGES.length - 1];
    const percent = clamp(Math.round((before + stage.weight * clamp(ratio, 0, 1)) * 100), 0, 100);
    onProgress({
      percent,
      stage: stage.label,
      stageKey,
      stageIndex: Math.max(0, index),
      detail,
    });
  };
}

function fallbackObservations({ audio, highlights }) {
  const list = [];
  const longest = (audio?.pauseEvents || []).slice().sort((a, b) => b.dur - a.dur)[0];
  if (longest) {
    list.push({
      t: longest.start,
      text: `${formatTime(longest.start)}–${formatTime(longest.end)} 检测到 ${longest.dur.toFixed(1)} 秒停顿，为本次分析中的最长停顿；仅描述节奏，不解释原因。`,
    });
  }
  (highlights || []).slice(0, 3).forEach((h) => {
    list.push({ t: h.start, text: `${formatTime(h.start)}–${formatTime(h.end)}：${h.summary}` });
  });
  if (!list.length) {
    list.push({ t: 0, text: '本次未检测到明显的面部或语音节奏变化；可尝试更长素材或更清晰的音轨。' });
  }
  return list.slice(0, 4);
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function realCaveats() {
  return [
    ...CAVEATS.filter((item) => !item.includes('样片人物与剧情')),
    '上传素材由浏览器本地算法计算：不保存原始音视频或逐帧图像，只保存元数据、特征与检查点。',
    '面部与语音特征由浏览器本地算法计算：抽帧默认 2 fps、统一 100ms 网格、面部特征按零阶保持对齐并携带置信度。',
    '面部通道可能由 MediaPipe WebGL2 / CPU 运行；资源不可用时会退化为明确标注的模拟面部通道，此时面部数值不代表真实画面。',
    '解读文本由本地 Mock provider 生成，未调用任何真实模型；仅发送 10 秒窗口聚合特征，不上传原始音视频。',
    '报告默认不包含视频截图；如需截图请自行在本地另行处理。',
  ];
}

/**
 * @param {File} file
 * @param {object} options
 */
export async function analyzeVideoFile(file, {
  settings = { face: true, voice: true, granularity: 'standard' },
  sessionId = null,
  providerId = 'mock',
  signal,
  onProgress = () => {},
  onStatus = () => {},
  onCheckpoint = () => {},
} = {}) {
  const emit = makeProgressEmitter(onProgress);
  const displayStep = settings.granularity === 'fine' ? 1 : 2;

  emit('decode', 0.05, '读取视频元数据');
  let probe;
  try {
    probe = await probeVideo(file, { signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new AnalysisError(
      error.message || '无法读取视频，请确认文件未损坏。',
      error.code || 'VIDEO_METADATA_FAILED',
    );
  }

  if (probe.duration > LIMITS.hard.durationSec) {
    throw new AnalysisError(
      `视频时长 ${formatTime(probe.duration)} 超过硬上限 60 分钟，请先裁剪片段。`,
      'LIMIT_DURATION_HARD',
    );
  }
  if (file.size > LIMITS.hard.bytes) {
    throw new AnalysisError('文件超过 1GB 硬上限，请先压缩或裁剪。', 'LIMIT_SIZE_HARD');
  }
  const warnings = [];
  if (probe.duration > LIMITS.suggested.durationSec || file.size > LIMITS.suggested.bytes) {
    warnings.push('素材超过建议上限（20 分钟 / 300MB），分析可能较慢，建议先裁剪。');
  }

  let audio = null;
  let audioError = null;
  if (settings.voice) {
    try {
      emit('decode', 0.55, '解码音轨');
      audio = await extractAudioFeatures(file, {
        signal,
        onProgress: (ratio, detail) => emit('audio', ratio, detail),
      });
      onCheckpoint('audio', { ok: true, frames: audio.stats.frameCount });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      audioError = error.message || '音轨解码失败';
      warnings.push(`音轨不可用，已降级为仅面部分析：${audioError}`);
      onCheckpoint('audio', { ok: false, error: audioError });
    }
  }

  emit('frames', 0.02, '准备面部模型');
  let faceTracker = null;
  let faceSource = 'disabled';
  let faceMockReason = null;
  if (settings.face) {
    try {
      faceTracker = new FaceTracker({ onStatus: (detail) => onStatus(detail) });
      await faceTracker.init({ signal });
      faceSource = faceTracker.source;
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      faceMockReason = error.message;
      faceSource = 'mock';
      warnings.push(`面部模型不可用，已启用明确标注的模拟面部通道：${error.message}`);
      onCheckpoint('face-init', { ok: false, error: error.message });
      faceTracker = null;
    }
  }

  emit('frames', 0.05, '抽帧并提取特征');
  let sampling;
  try {
    sampling = await sampleVideo(file, {
      fps: DEFAULT_FPS,
      maxFrames: MAX_CHECKPOINTS,
      faceTracker,
      signal,
      onStatus,
      onProgress: (ratio, detail) => emit('frames', 0.05 + ratio * 0.95, detail),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    faceTracker?.close();
    throw new AnalysisError(
      error.message || '视频抽帧失败。',
      error.code || 'VIDEO_SAMPLING_FAILED',
    );
  } finally {
    faceTracker?.close();
  }

  if (sampling.truncated) {
    warnings.push(`抽帧检查点达到 ${MAX_CHECKPOINTS} 帧上限，已按 ${sampling.effectiveFps.toFixed(2)} fps 等间隔抽样。`);
  }

  let faceSamples = sampling.frames
    .map((frame) => (frame.face ? { t: frame.t, ...frame.face } : { t: frame.t, present: false, confidence: 0, signals: null, box: null, roll: 0 }));

  if (settings.face) {
    if (sampling.presentCount === 0) {
      if (!faceMockReason) faceMockReason = '抽帧期间未检测到可用面部关键点';
      faceSource = 'mock';
      warnings.push('未检测到稳定面部，已使用模拟面部通道兜底；面部曲线不代表真实画面。');
      const audioForMock = alignAudioGrid(audio, sampling.duration);
      faceSamples = generateMockFaceSamples({
        duration: sampling.duration,
        fps: sampling.effectiveFps || DEFAULT_FPS,
        audioGrid: audioForMock,
        maxFrames: MAX_CHECKPOINTS,
      });
    } else if (faceSource === 'mock' && sampling.faceSource !== 'mock') {
      // 初始化失败但模型意外产出了结果，仍以真实结果为优先
      faceSource = sampling.faceSource;
    }
  } else {
    faceSamples = [];
  }

  if (!audio && !settings.face) {
    throw new AnalysisError('音轨不可用且面部通道未启用，本次没有可分析的特征。请开启面部通道或更换含音轨的视频。', 'NO_USABLE_CHANNEL');
  }

  emit('grid', 0.15, '对齐 100ms 网格');
  const audioGrid = alignAudioGrid(audio, sampling.duration);
  const faceGrid = settings.face
    ? alignFaceGrid(faceSamples, sampling.duration)
    : null;

  const { tension: tensionGrid, step: gridStep } = buildTensionGrid(faceGrid, audio ? audioGrid : null);
  const tension = aggregateSeries(tensionGrid, gridStep, displayStep).map((v) => v ?? 0);
  const voice = buildVoiceDisplay(audio, sampling.duration, displayStep);
  const events = settings.face ? extractFaceEvents(faceGrid) : [];
  const highlights = buildHighlights(tension, displayStep, events, audio, sampling.duration);
  const segments = buildSegments(audio, sampling.duration);
  const stats = buildStats(tension, sampling.duration, displayStep);
  const overall = Math.round((stats.mean * 0.45 + stats.p90 * 0.55));
  const band = bandOf(overall);
  const dimensions = buildDimensions({ faceGrid, audio, tension: tensionGrid });
  const integrity = buildSignalIntegrity({
    audio,
    faceGrid,
    framesMeta: { presentCount: sampling.presentCount, checkpointCount: sampling.checkpointCount },
  });

  emit('interpret', 0.1, '聚合 10 秒窗口');
  onCheckpoint('grid', { tensionPoints: tension.length, facePoints: faceGrid?.length || 0 });

  const built = buildInterpretationPayload({
    duration: sampling.duration,
    mode: 'upload',
    audioGrid: audio ? audioGrid : null,
    faceGrid,
    faceSource,
  });

  if (built.bytes > 200 * 1024) {
    throw new AnalysisError('窗口聚合特征超过 200KB 限制，已中止解读请求。', 'PAYLOAD_TOO_LARGE');
  }

  const interpreter = createInterpreter(providerId);
  let interpretation;
  try {
    interpretation = await interpreter.interpret(built.payload, { signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new AnalysisError('本地 Mock 解读失败。', 'INTERPRETATION_FAILED', error.message);
  }

  emit('interpret', 0.85, '生成描述性摘要');

  const observations = (interpretation.observations?.length
    ? interpretation.observations
    : fallbackObservations({ audio, highlights })).slice(0, 4);

  const analysis = {
    id: sessionId || `an-up-${Date.now().toString(36)}-${Math.floor(Math.random() * 4096).toString(36)}`,
    clipId: 'upload',
    clipTitle: file.name.replace(/[<>]/g, ''),
    guest: '上传素材',
    host: '未识别',
    duration: round(sampling.duration, 1),
    topic: '本地视频 · 真实计算 + Mock 解读',
    createdAt: new Date().toISOString(),
    mode: 'upload',
    demo: false,
    synthetic: false,
    granularity: settings.granularity,
    displayStep,
    overall,
    band,
    stats,
    dimensions,
    signalIntegrity: integrity,
    segments,
    events,
    highlights,
    voice,
    tension,
    waveform: buildWaveform(audio ? audioGrid : null, sampling.duration),
    dbfs: audio?.dbfs || [],
    silences: buildSilences(audio),
    pitchStats: buildPitchStats(audio ? audioGrid : null),
    emphasis: buildEmphasis(audio ? audioGrid : null, sampling.duration),
    summary: interpretation.summary,
    observations,
    caveats: realCaveats(),
    disclaimer: DISCLAIMER_FULL,
    compute: {
      audio: audio ? 'web-audio-yin' : (settings.voice ? 'failed' : 'disabled'),
      face: faceSource,
      faceLabel: FACE_SOURCE_LABELS[faceSource] || faceSource,
      faceMockReason,
      landmarkCount: sampling.landmarkCount,
      blendshapeCount: sampling.blendshapeCount,
      interpretation: 'mock-v1',
      providerId,
      framesRequested: Math.ceil(sampling.duration * DEFAULT_FPS),
      fps: round(sampling.effectiveFps, 2),
      frameCount: sampling.checkpointCount,
      frameLimit: MAX_CHECKPOINTS,
      truncated: sampling.truncated,
      faceErrors: sampling.faceErrors,
      seekErrors: sampling.seekErrors,
      gridStep: GRID_STEP,
      audioSampleRate: audio?.sampleRate || null,
      payloadBytes: built.bytes,
      usedWindows: built.payload.windows.length,
      providerRequests: 1,
      uploads: 0,
    },
    limitations: [...new Set([...(built.payload.limitations || []), ...warnings])],
    warnings,
    windows: built.payload.windows,
    faceTrack: faceGrid
      ? {
          step: GRID_STEP,
          confidence: faceGrid.confidence,
          box: faceGrid.box,
          roll: faceGrid.roll,
          lip: faceGrid.signals.lipPress.map((value, i) => {
            const smile = faceGrid.signals.smile[i];
            if (!Number.isFinite(value) && !Number.isFinite(smile)) return null;
            return round((Number.isFinite(value) ? value : 0) * 0.6 + (Number.isFinite(smile) ? smile : 0) * 0.4, 3);
          }),
          keypoints: { eyeY: 0.42, mouthY: 0.8 },
        }
      : null,
    video: null,
    poster: null,
    source: '上传素材 · 浏览器本地计算',
  };

  const features = {
    id: analysis.id,
    step: GRID_STEP,
    displayStep,
    audio: audio
      ? {
          pitch: audioGrid.pitch,
          energy: audioGrid.energy,
          vad: audioGrid.vad,
          rate: audioGrid.rate,
          pause: audioGrid.pause,
          sampleRate: audio.sampleRate,
          pauseEvents: audio.pauseEvents,
        }
      : null,
    face: faceGrid
      ? {
          signals: faceGrid.signals,
          confidence: faceGrid.confidence,
          box: faceGrid.box,
        }
      : null,
    tension: tensionGrid,
    events,
  };

  emit('interpret', 1, '完成');
  onCheckpoint('complete', { id: analysis.id, payloadBytes: built.bytes });

  return { analysis, features, warnings, payload: built.payload };
}

export { VideoSamplerError };
