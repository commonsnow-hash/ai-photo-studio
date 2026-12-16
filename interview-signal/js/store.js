/* ==========================================================================
   表达信号台 · 本地存储层（localStorage）
   ========================================================================== */

const ANALYSIS_KEY = 'signalroom.analyses.v1';
const REPORT_KEY = 'signalroom.reports.v1';
const SETTINGS_KEY = 'signalroom.settings.v1';

const memory = new Map();

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {
    /* localStorage 不可用时回退到内存 */
  }
  return memory.has(key) ? memory.get(key) : fallback;
}

function write(key, value) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 超出配额或隐私模式：保留内存副本 */
  }
}

export function loadAnalyses() {
  const list = read(ANALYSIS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveAnalysis(analysis) {
  const list = loadAnalyses().filter((item) => item.clipId !== analysis.clipId);
  list.unshift(analysis);
  write(ANALYSIS_KEY, list.slice(0, 6));
  return analysis;
}

export function getAnalysis(id) {
  if (!id) return null;
  return loadAnalyses().find((item) => item.id === id) || null;
}

export function latestAnalysis(clipId) {
  const list = loadAnalyses();
  if (clipId) return list.find((item) => item.clipId === clipId) || null;
  return list[0] || null;
}

export function removeAnalysis(id) {
  write(ANALYSIS_KEY, loadAnalyses().filter((item) => item.id !== id));
}

export function clearAnalyses() {
  write(ANALYSIS_KEY, []);
}

export function loadSettings() {
  const saved = read(SETTINGS_KEY, null);
  return {
    face: true,
    voice: true,
    granularity: 'standard',
    ...(saved || {}),
  };
}

export function saveSettings(settings) {
  write(SETTINGS_KEY, settings);
}

export function loadReports() {
  const list = read(REPORT_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveReport(report) {
  const list = loadReports().filter((item) => item.id !== report.id);
  list.unshift(report);
  write(REPORT_KEY, list.slice(0, 6));
  return report;
}

export function getReport(id) {
  if (!id) return null;
  return loadReports().find((item) => item.id === id) || null;
}
