/*
 * 面部特征抽取（Playwright + 系统 Chrome + tools/extract.html 内的真实 MediaPipe 推理）
 *
 * 用法：
 *   node tools/extract-face.mjs [--clip interrogation] [--src assets/interrogation.mp4] [--fps 2]
 *                               [--out assets/features/interrogation.face.json] [--port 8061]
 *   node tools/extract-face.mjs --probe /path/to/a.png,/path/to/b.png        # 只打印各表情帧的 blendshape
 *
 * 输出结构与既有 assets/features/*.face.json 对齐，并额外为每帧保存
 * blendshapes（52 个名称→分数，3 位小数）与 landmarksSample（每 10 点取 1，调试用）。
 * 旧特征文件不含这两个字段，读取端不受影响（新增字段为可选）。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/ai-photo-studio-lk08fl4s/interview-insight';
const CHROME = '/opt/google/chrome/chrome';

async function loadChromium() {
  for (const spec of ['playwright-core', 'playwright', '/tmp/pwtest/node_modules/playwright-core/index.mjs']) {
    try {
      const mod = await import(spec);
      if (mod.chromium) return mod.chromium;
    } catch { /* 尝试下一个 */ }
  }
  throw new Error('未找到 playwright-core（仓库既有环境位于 /tmp/pwtest/node_modules）');
}
const chromium = await loadChromium();

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const clipId = arg('clip', 'interrogation');
const src = arg('src', 'assets/interrogation.mp4');
const fps = Number(arg('fps', '2'));
const outPath = path.resolve(ROOT, arg('out', `assets/features/${clipId}.face.json`));
const port = Number(arg('port', '8061'));
const probe = arg('probe', '');

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  cwd: ROOT,
  stdio: 'ignore',
});
const stop = () => { try { server.kill('SIGKILL'); } catch { /* ignore */ } };
process.on('exit', stop);

const base = `http://127.0.0.1:${port}`;
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
page.on('console', (m) => {
  const text = m.text();
  if (m.type() === 'error' || text.includes('[extract]')) console.error('[console]', text.slice(0, 200));
});

await page.goto(`${base}/tools/extract.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });

if (probe) {
  const images = probe.split(',').map((s) => s.trim()).filter(Boolean);
  const result = await page.evaluate(async (list) => {
    const { FaceTracker } = await import('../js/pipeline/face-tracker.js');
    const tracker = new FaceTracker();
    await tracker.init();
    let raw = null;
    if (tracker.landmarker) {
      const original = tracker.landmarker.detectForVideo.bind(tracker.landmarker);
      tracker.landmarker.detectForVideo = (input, ts) => {
        const result = original(input, ts);
        raw = result;
        return result;
      };
    }
    const out = [];
    for (let i = 0; i < list.length; i += 1) {
      const rel = list[i];
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `${location.origin}/${rel.replace(/^\.?\//, '')}`;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      raw = null;
      const sample = tracker.detect(canvas, 1000 + i * 100);
      const categories = raw?.faceBlendshapes?.[0]?.categories || [];
      const top = [...categories]
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 8)
        .map((c) => `${c.categoryName}=${(c.score ?? 0).toFixed(3)}`);
      out.push({
        file: rel,
        present: sample.present,
        confidence: sample.confidence,
        box: sample.box,
        roll: sample.roll,
        signals: sample.signals,
        landmarkCount: sample.landmarkCount,
        blendshapeCount: sample.blendshapeCount,
        topBlendshapes: top,
      });
    }
    tracker.close();
    return out;
  }, images);
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  stop();
  process.exit(0);
}

console.log(`[extract-face] ${src} @ ${fps}fps → ${outPath}`);
const raw = await page.evaluate(async ({ source, rate }) => window.__extract(source, { fps: rate }), {
  source: `../${src}`,
  rate: fps,
});

const feature = {
  clipId,
  generatedAt: new Date().toISOString(),
  source: raw.backend === 'landmarker-cpu' ? 'mediapipe-cpu' : raw.backend,
  model: 'mediapipe face_landmarker float16（内置 vendor/mediapipe）',
  fps: raw.fps,
  duration: Number(raw.duration.toFixed(2)),
  video: [raw.videoWidth, raw.videoHeight],
  frames: raw.frames,
  detected: raw.detected,
  detectionRate: raw.detectionRate,
  landmarkCount: raw.landmarkCount,
  blendshapeCount: raw.blendshapeCount,
  initMs: raw.initMs,
  perFrameMs: raw.perFrameMs,
  samples: raw.samples,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(feature, null, 1));
console.log('[extract-face] frames', feature.frames, 'detected', feature.detected,
  'rate', feature.detectionRate, 'landmarks', feature.landmarkCount,
  'blendshapes', feature.blendshapeCount, 'perFrameMs', feature.perFrameMs);
console.log('[extract-face] wrote', outPath, `${(fs.statSync(outPath).size / 1024).toFixed(1)} KiB`);

await browser.close();
stop();
