/* ==========================================================================
   微表情测谎模拟器 · 模型编排（虚构演示）
   --------------------------------------------------------------------------
   读取三份真实特征文件，串起 AU 映射 → 微表情检测 → 微动作/声音压力 →
   规则评分，输出页面与成片合成器共用的一个纯数据对象。
   本文件不做任何 DOM 操作，可在 Node 中直接调用（自测脚本即如此使用）。
   ========================================================================== */

import { AU_TABLE_ROWS, buildAUSeries } from './au.js';
import { MICRO_LIMITS, MICRO_PARAMS, countByKind, detectEvents } from './micro.js';
import {
  ACTION_PARAMS, buildBaseline, buildHesitation, buildQuestionActions, buildQuestionMetrics,
  buildVoiceStress,
} from './actions.js';
import { aggregate, scoreQuestion } from './scoring.js';

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

export const FEATURE_PATHS = {
  face: 'assets/features/interrogation.face.json',
  audio: 'assets/features/interrogation.audio.json',
  segments: 'assets/features/interrogation.segments.json',
};

export const DEMO_TEXT = {
  badge: '虚构演示',
  banner: '虚构演示 · 不构成真实判断',
  usage: '本页不使用真实人物素材，不用于真实审讯、招聘等场景。',
  scoreNote: '模拟指数，不代表真实说谎概率',
  caseNote: '本页为虚构演示：案件、人物与问答均为合成内容，所有 0–100 指数都是规则模拟。',
};

export const CASE_CARD = {
  caseId: 'case-01',
  code: 'DEMO-CASE-01',
  title: '设计工作室作品文件外发',
  summary: '某设计工作室在交付前一天发现一份未公开作品文件被发送到工作室外部。以下为虚构演示案情，用于展示页面结构，不对应任何真实事件或真实人物。',
  scene: '虚构审讯室 · 单机位特写',
  file: 'interrogation.mp4',
  duration: '84 秒',
  asset: '84s / 1280×720 / 25fps / AAC 单声道',
};

export const SUBJECT_CARD = {
  name: '林序（虚构）',
  role: '视觉设计 · 作品交付',
  tenure: '入职 2 年 3 个月',
  note: '虚构人物，由合成素材生成；与任何真实个人无关。',
};

function assignQuestion(segments, t) {
  const hit = segments.questions.find((q) => t >= q.answerStart - 0.25 && t <= q.answerEnd + 0.25);
  return hit ? hit.id : null;
}

/**
 * @param {{face:object, audio:object, segments:object}} features
 */
export function buildInterrogationModel({ face, audio, segments }) {
  const series = buildAUSeries(face);
  const baseline = buildBaseline(series, face, audio, segments);
  const detection = detectEvents(series);
  const allEvents = detection.events.map((event) => ({
    ...event,
    questionId: assignQuestion(segments, event.t),
  }));

  const questions = segments.questions.map((question) => {
    // segments.json 只给 answerEnd，没有 end；补一个显式区间终点，
    // 供时间轴分带与「当前问题」判断使用。
    const end = Number.isFinite(question.end) ? question.end : question.answerEnd;
    const events = allEvents.filter((event) => event.questionId === question.id);
    const metrics = buildQuestionMetrics(series, face, audio, baseline, question);
    const actions = buildQuestionActions(metrics, question);
    const voiceStress = buildVoiceStress(audio, baseline, question.answerStart, question.answerEnd);
    const score = scoreQuestion(question, metrics, events);
    return {
      ...question,
      end,
      events,
      metrics,
      actions,
      voiceStress,
      score,
      counts: {
        micro: events.filter((e) => e.kind === 'micro').length,
        asymmetry: events.filter((e) => e.kind === 'asymmetry').length,
        suppressed: events.filter((e) => e.kind === 'suppressed').length,
      },
    };
  });

  const baselineEvents = allEvents.filter((event) => !event.questionId);
  const overall = aggregate(questions.map((q) => q.score));
  const hesitation = buildHesitation(segments);
  const voiceStressAll = questions.flatMap((q) => q.voiceStress.map((point) => ({ ...point, questionId: q.id })));
  const actionsAll = questions.flatMap((q) => q.actions);

  const evidence = allEvents
    .filter((event) => event.kind === 'micro')
    .slice()
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 8)
    .sort((a, b) => a.t - b.t);

  return {
    caseId: segments.caseId || CASE_CARD.caseId,
    duration: segments.duration || 84,
    demo: true,
    disclaimer: DEMO_TEXT,
    faceMeta: {
      frames: series.frames.length,
      detected: series.detected,
      detectionRate: series.frames.length ? round(series.detected / series.frames.length, 3) : 0,
      fps: series.fps,
      step: series.step,
      landmarkCount: Number(face?.landmarkCount) || 478,
      blendshapeCount: Number(face?.blendshapeCount) || 52,
      source: face?.source?.source || face?.source || 'mediapipe-cpu',
      generatedAt: face?.generatedAt || null,
      model: face?.model || 'MediaPipe Face Landmarker',
    },
    audioMeta: {
      step: audio?.step || 0.1,
      samples: audio?.pitch?.length || 0,
      silences: (audio?.silences || []).length,
      dbfsFloor: -60,
      duration: audio?.duration || segments.duration,
    },
    au: { table: AU_TABLE_ROWS, stats: series.stats },
    params: { micro: MICRO_PARAMS, action: ACTION_PARAMS },
    limits: MICRO_LIMITS,
    baseline,
    baselineEvents,
    questions,
    events: allEvents,
    actions: actionsAll,
    voiceStress: voiceStressAll,
    hesitation,
    microCounts: countByKind(allEvents),
    baselineCounts: countByKind(baselineEvents),
    overall,
    evidence,
    features: { series, audio, segments, face },
  };
}

export async function loadInterrogationModel(baseHref = document.baseURI) {
  const load = async (path) => {
    const response = await fetch(new URL(path, baseHref));
    if (!response.ok) throw new Error(`特征文件加载失败：${path}（HTTP ${response.status}）`);
    return response.json();
  };
  const [face, audio, segments] = await Promise.all([
    load(FEATURE_PATHS.face), load(FEATURE_PATHS.audio), load(FEATURE_PATHS.segments),
  ]);
  return buildInterrogationModel({ face, audio, segments });
}

/* 便捷取样：成片合成器按时间取 AU 值 */
export function sampleAU(series, code, t) {
  if (!series?.frames?.length) return null;
  const index = Math.min(series.frames.length - 1, Math.max(0, Math.round(t / series.step)));
  return series.frames[index]?.values?.[code] ?? null;
}

export function sampleFrame(series, t) {
  if (!series?.frames?.length) return null;
  const index = Math.min(series.frames.length - 1, Math.max(0, Math.round(t / series.step)));
  return series.frames[index] || null;
}

export { round };
