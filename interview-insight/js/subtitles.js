/* ==========================================================================
   字幕轨：导入 SRT/VTT，或使用浏览器 SpeechRecognition 转写
   没有转写来源时返回 null，由界面显示「未提供转写」，不编造原话。
   ========================================================================== */

const PREFIX = 'interview-insight.subtitles.v1.';

function toSeconds(stamp) {
  const cleaned = stamp.replace(',', '.').trim();
  const parts = cleaned.split(':').map(Number);
  if (parts.some((v) => !Number.isFinite(v))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0];
}

function cuesFromBlocks(blocks) {
  const cues = [];
  blocks.forEach((block) => {
    const lines = block.split(/\r?\n/).filter((line) => line.trim() !== '');
    if (!lines.length) return;
    const timeIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeIndex < 0) return;
    const [from, to] = lines[timeIndex].split('-->').map((part) => part.trim().split(/\s+/)[0]);
    const start = toSeconds(from);
    const end = toSeconds(to);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return;
    const text = lines.slice(timeIndex + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (text) cues.push({ start, end: Math.max(start + 0.4, end), text });
  });
  return cues.sort((a, b) => a.start - b.start);
}

export function parseSubtitles(content) {
  const normalized = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\r?\n\s*\r?\n/).filter((block) => !/^WEBVTT/i.test(block.trim()));
  return cuesFromBlocks(blocks);
}

export function readSubtitleFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(parseSubtitles(reader.result));
    reader.onerror = () => reject(new Error('读取字幕文件失败'));
    reader.readAsText(file, 'utf-8');
  });
}

export function cueAt(cues, t) {
  if (!cues?.length) return null;
  return cues.find((cue) => t >= cue.start && t < cue.end) || null;
}

export function loadTranscript(clipId) {
  try {
    const raw = localStorage.getItem(PREFIX + clipId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.cues) || !parsed.cues.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveTranscript(clipId, transcript) {
  localStorage.setItem(PREFIX + clipId, JSON.stringify(transcript));
}

export function clearTranscript(clipId) {
  localStorage.removeItem(PREFIX + clipId);
}

/**
 * 浏览器语音识别（Chrome 使用在线服务，需网络与权限）。
 * 返回识别片段，时间戳基于开始时刻与 result 的最终化顺序估算。
 */
export function createRecognizer({ lang = 'zh-CN', onPartial = () => {}, onFinal = () => {}, onError = () => {} } = {}) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;
  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  let startedAt = 0;
  const cues = [];
  let lastEnd = 0;

  recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript?.trim();
      if (!text) continue;
      if (result.isFinal) {
        const now = (performance.now() - startedAt) / 1000;
        const start = Math.max(lastEnd, now - 2.2);
        const cue = { start: Number(start.toFixed(2)), end: Number(now.toFixed(2)), text };
        cues.push(cue);
        lastEnd = cue.end;
        onFinal(cue, cues.slice());
      } else {
        onPartial(text);
      }
    }
  };
  recognition.onerror = (event) => onError(event.error || 'speech-error');

  return {
    cues,
    start() {
      startedAt = performance.now();
      lastEnd = 0;
      recognition.start();
    },
    stop() {
      try { recognition.stop(); } catch { /* ignore */ }
      return cues.slice();
    },
  };
}
