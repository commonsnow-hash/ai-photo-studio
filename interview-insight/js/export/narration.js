/* ==========================================================================
   解说稿（字幕轨）
   由 Mock provider 生成逐段中性文案；不提供 TTS 配音，字幕即解说。
   ========================================================================== */

import { createInterpreter } from '../pipeline/interpreter.js';

function formatCs(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

const FALLBACK = {
  provider: 'local-fallback',
  title: '解说稿（字幕）',
  tts: false,
  lines: [
    { index: 0, start: 0, end: 6, kind: 'intro', text: '合成样片：以下为表达节奏观察。', emphasis: ['合成样片'] },
    { index: 1, start: 6, end: 10, kind: 'caveat', text: '以上读数不构成任何判断。', emphasis: ['不构成任何判断'] },
  ],
  closing: {
    duration: 3,
    title: '技术演示，不构成事实判断',
    subtitle: '本片段不作出判断',
    note: '合成样片 · 虚构人物与合成语音',
  },
};

/**
 * @param {object} analysis 合成样片分析结果
 * @param {object} options  { providerId }
 */
export async function buildNarration(analysis, { providerId = 'mock' } = {}) {
  if (!analysis) return { ...FALLBACK, lines: FALLBACK.lines.map((l) => ({ ...l, duration: analysis?.duration })) };
  const context = {
    duration: analysis.duration,
    clipTitle: analysis.clipTitle,
    synthetic: Boolean(analysis.synthetic),
    highlights: (analysis.highlights || []).map((h) => ({
      start: h.start, end: h.end, center: h.center, title: h.title,
      localTension: h.localTension, pauseTotal: h.pauseTotal,
    })),
    emphasis: (analysis.emphasis || []).map((e) => ({
      t: e.t, word: e.word, peak: e.peak, median: e.median, deltaPct: e.deltaPct,
    })),
    pauses: (analysis.silences || []).map((p) => ({ start: p.start, end: p.end })),
    pitchStats: analysis.pitchStats,
  };

  let result = FALLBACK;
  try {
    const provider = createInterpreter(providerId);
    if (typeof provider.narrate === 'function') {
      result = await provider.narrate(context);
    }
  } catch {
    result = FALLBACK;
  }

  const lines = (result.lines || FALLBACK.lines)
    .map((line, index) => ({
      ...line,
      index,
      start: Number(line.start) || 0,
      end: Math.max(Number(line.start) + 0.8, Number(line.end) || 0),
    }))
    .sort((a, b) => a.start - b.start);

  return {
    ...result,
    duration: analysis.duration,
    lines,
    closing: result.closing || FALLBACK.closing,
    disclaimer: analysis.disclaimer,
  };
}

export function narrationAt(narration, t) {
  if (!narration?.lines?.length) return null;
  return narration.lines.find((line) => t >= line.start && t < line.end) || narration.lines[narration.lines.length - 1];
}

/** 按强调词切分为 {text, em} token，供 Canvas 与 DOM 共用 */
export function narrationTokens(line) {
  if (!line) return [];
  const words = (line.emphasis || []).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length) return [{ text: line.text, em: false }];
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  return line.text.split(pattern).filter((part) => part !== '').map((part) => ({
    text: part,
    em: words.includes(part),
  }));
}

export function narrationMarkdown(narration, meta = {}) {
  const rows = narration.lines.map((line) => {
    const text = line.emphasis?.length
      ? line.text.replace(new RegExp(`(${line.emphasis.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g'), '**$1**')
      : line.text;
    return `- \`${formatCs(line.start)} – ${formatCs(line.end)}\` ${text}`;
  });
  return [
    '# 解说稿（字幕）',
    '',
    `- 片名：${meta.title || ''}`,
    `- 时长：${formatCs(meta.duration || 0)}`,
    `- 生成方式：本地 Mock provider（${narration.provider}），无 TTS 配音，解说以字幕呈现`,
    meta.synthetic ? '- 素材：合成样片（虚构人物与合成语音）' : '',
    '',
    '## 逐段字幕',
    '',
    ...rows,
    '',
    '## 片尾免责页（3 秒）',
    '',
    `- ${narration.closing.title}`,
    `- ${narration.closing.subtitle}`,
    `- ${narration.closing.note}`,
    '',
    '> 技术演示，不构成事实判断。所有读数仅描述音高、停顿与画面动作，不用于判定真伪或可信度。',
    '',
  ].filter((line) => line !== null).join('\n');
}

export { formatCs };
