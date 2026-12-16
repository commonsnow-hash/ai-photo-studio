/* ==========================================================================
   本地存储
   - 设置与「最近分析」索引：localStorage（体积小）
   - 分析元数据 / 特征 / 检查点：IndexedDB（见 db.js，不含像素）
   ========================================================================== */

import {
  deleteAllSessions, getSession, saveCheckpoint, saveSession,
} from './db.js';

const ANALYSIS_KEY = 'interviewinsight.sessions.v1';
const REPORT_KEY = 'interviewinsight.reports.v1';
const SETTINGS_KEY = 'interviewinsight.settings.v1';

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

function toSummary(analysis) {
  return {
    id: analysis.id,
    clipId: analysis.clipId,
    clipTitle: analysis.clipTitle,
    overall: analysis.overall,
    bandKey: analysis.band?.key || 'calm',
    bandLabel: analysis.band?.label || '—',
    mode: analysis.mode,
    demo: Boolean(analysis.demo),
    createdAt: analysis.createdAt,
    duration: analysis.duration,
    eventCount: analysis.events?.length || 0,
    faceSource: analysis.compute?.face || 'sample-mock',
    realCompute: !analysis.demo,
  };
}

export function listAnalyses() {
  const list = read(ANALYSIS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function saveAnalysis(analysis, features) {
  await saveSession(analysis, features || {});
  const summary = toSummary(analysis);
  const list = listAnalyses().filter((item) => item.id !== analysis.id && !(analysis.demo && item.clipId === analysis.clipId));
  list.unshift(summary);
  write(ANALYSIS_KEY, list.slice(0, 8));
  return summary;
}

export async function getAnalysis(id) {
  if (!id) return null;
  return getSession(id);
}

export function latestSummary(clipId) {
  const list = listAnalyses();
  if (clipId) return list.find((item) => item.clipId === clipId) || null;
  return list[0] || null;
}

export async function clearAnalyses() {
  write(ANALYSIS_KEY, []);
  await deleteAllSessions();
}

export async function addCheckpoint(sessionId, stage, payload) {
  try {
    await saveCheckpoint(sessionId, { stage, payload });
  } catch {
    /* 检查点写入失败不阻塞主流程 */
  }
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
  write(REPORT_KEY, list.slice(0, 8));
  return report;
}

export function getReport(id) {
  if (!id) return null;
  return loadReports().find((item) => item.id === id) || null;
}
