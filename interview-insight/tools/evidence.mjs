import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/workspace/ai-photo-studio-lk08fl4s/interview-insight-evidence';
fs.mkdirSync(OUT, { recursive: true });
const logLines = [];
const log = (...args) => {
  const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  logLines.push(`${new Date().toISOString()} ${line}`);
  console.log(line);
};

const base = process.env.BASE || 'http://localhost:8033';
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  headless: true,
  args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
page.on('pageerror', (e) => log('PAGEERROR', e.message));
page.on('console', (m) => {
  if (m.type() === 'error') log('CONSOLE_ERROR', m.text().slice(0, 200));
});
await page.goto(`${base}/analysis.html?view=empty`, { waitUntil: 'load' });
await page.waitForTimeout(800);

log('== 1. 真实上传管线（MediaPipe 本地推理 + 16kHz 音频）');
const pipeline = await page.evaluate(async () => {
  const { analyzeVideoFile } = await import('./js/pipeline/analyzer.js');
  const { buildNarration } = await import('./js/export/narration.js');
  const blob = await fetch('./assets/sample-studio-01.mp4').then((r) => r.blob());
  const file = new File([blob], 'sample-studio-01.mp4', { type: 'video/mp4' });
  const started = performance.now();
  const result = await analyzeVideoFile(file, {
    settings: { face: true, voice: true, granularity: 'standard' },
    onStatus: (s) => console.info('[pipeline]', s),
  });
  const elapsed = Math.round(performance.now() - started);
  const narration = await buildNarration(result.analysis);
  const a = result.analysis;
  return {
    elapsedMs: elapsed,
    duration: a.duration,
    faceSource: a.compute?.face,
    faceLabel: a.compute?.faceLabel,
    faceFallbackReason: a.compute?.faceFallbackReason || null,
    frames: result.features?.face?.confidence?.length || 0,
    faceSamples: a.compute?.frameCount || 0,
    warnings: result.warnings,
    events: a.events.length,
    highlights: a.highlights.length,
    narrationProvider: narration.provider,
    narrationLabel: narration.providerLabel,
    narrationLines: narration.lines.length,
    audio: {
      medianPitch: a.pitchStats?.median ?? null,
      peakPitch: a.pitchStats?.peak ?? null,
      peakAt: a.pitchStats?.peakAt ?? null,
      silences: (a.silences || []).length,
      silenceTotal: Number((a.silences || []).reduce((sum, s) => sum + (s.end - s.start), 0).toFixed(2)),
      pitchGridPoints: (a.voice?.pitch || []).filter((v) => Number.isFinite(v)).length,
      rateMean: Number(((a.voice?.speed || []).filter((v) => Number.isFinite(v)).reduce((x, y, _, arr) => x + y / arr.length, 0)).toFixed(2)),
    },
    faceConfidenceMean: a.faceTrack?.confidence?.length
      ? Number((a.faceTrack.confidence.reduce((x, y) => x + y, 0) / a.faceTrack.confidence.length).toFixed(3))
      : 0,
    landmarkCount: a.compute?.landmarkCount || 0,
    blendshapeCount: a.compute?.blendshapeCount || 0,
  };
});
log('pipeline', pipeline);

log('== 2. 样片真实特征文件（预计算）');
const featureFiles = ['sample-studio-01', 'sample-studio-02', 'sample-studio-03'].map((id) => {
  const data = JSON.parse(fs.readFileSync(`/workspace/ai-photo-studio-lk08fl4s/interview-insight/assets/features/${id}.face.json`, 'utf8'));
  return {
    clip: id,
    source: data.source,
    fps: data.fps,
    frames: data.frames,
    detected: data.detected,
    detectionRate: data.detectionRate,
    landmarkCount: data.landmarkCount,
    blendshapeCount: data.blendshapeCount,
    perFrameMs: data.perFrameMs,
    generatedAt: data.generatedAt,
  };
});
featureFiles.forEach((f) => log('features', f));

log('== 3. 真实分析结果导出成片（浏览器内录制）');
await page.goto(`${base}/export.html?clip=sample-studio-01`, { waitUntil: 'load' });
await page.waitForSelector('.narration-item', { timeout: 20000 });
await page.waitForTimeout(800);
const narrationTag = await page.textContent('#narrationTag');
const subtitleTag = await page.textContent('#subtitleTag');
log('export page narration/subtitle', { narrationTag, subtitleTag });
await page.click('#exportStart');
await page.waitForFunction(() => !document.getElementById('exportResult').hidden, null, { timeout: 60000 });
await page.waitForTimeout(500);
const resultMeta = await page.evaluate(() => [...document.querySelectorAll('#resultMeta div')].map((d) => d.textContent.trim()));
log('export meta', resultMeta);
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#downloadFilm')]);
await download.saveAs('/workspace/ai-photo-studio-lk08fl4s/interview-insight-film/sample-studio-01-rail.mp4');
log('film saved', download.suggestedFilename());

await page.screenshot({ path: `${OUT}/export-run.png` });

const evidence = {
  generatedAt: new Date().toISOString(),
  environment: {
    browser: 'Chromium (headless)',
    mediapipe: '内置 vendor/mediapipe（tasks-vision 0.10.14 + face_landmarker float16）',
    notes: '所有推理在浏览器本地完成，无 CDN、无上传',
  },
  realPipeline: pipeline,
  featureFiles,
  export: {
    file: 'interview-insight-film/sample-studio-01-rail.mp4',
    meta: resultMeta,
    narrationTag,
    subtitleTag,
  },
};
fs.writeFileSync(`${OUT}/evidence.json`, JSON.stringify(evidence, null, 2));
fs.writeFileSync(`${OUT}/run.log`, `${logLines.join('\n')}\n`);
log('written', `${OUT}/evidence.json`);
await browser.close();
