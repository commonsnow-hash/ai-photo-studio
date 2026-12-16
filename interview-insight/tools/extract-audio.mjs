/*
 * 音频特征抽取（Playwright + 系统 Chrome，页面内调用应用自己的 js/pipeline/audio-features.js）
 * 与面部特征同源同管线：Web Audio 解码 → 16kHz 单声道 → RMS/VAD/YIN 基频/停顿。
 *
 * 用法：
 *   node tools/extract-audio.mjs [--src assets/interrogation.mp4]
 *                               [--out assets/features/interrogation.audio.json] [--port 8062]
 *
 * 输出：{ duration, step: 0.1, pitch: [], energy: [], dbfs: [], rate: [], silences: [[s,e],...] }
 *   - pitch / energy / rate 为 100ms 网格，null 表示该网格无声或未测得基频
 *   - dbfs 下限钳制到 -60
 *   - silences 为 ≥0.3s 的停顿区间（秒）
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
const src = arg('src', 'assets/interrogation.mp4');
const outPath = path.resolve(ROOT, arg('out', 'assets/features/interrogation.audio.json'));
const port = Number(arg('port', '8062'));

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  cwd: ROOT,
  stdio: 'ignore',
});
const stop = () => { try { server.kill('SIGKILL'); } catch { /* ignore */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/tools/extract.html`, { waitUntil: 'load' });

console.log(`[extract-audio] ${src} → ${outPath}`);
const result = await page.evaluate(async (source) => {
  const { extractAudioFeatures } = await import('../js/pipeline/audio-features.js');
  const response = await fetch(`${location.origin}/${source.replace(/^\.?\//, '')}`);
  const blob = await response.blob();
  const file = new File([blob], source.split('/').pop(), { type: blob.type || 'video/mp4' });
  const f = await extractAudioFeatures(file, {});
  const finite = f.pitch.filter((v) => Number.isFinite(v));
  const quantile = (q) => {
    if (!finite.length) return null;
    const sorted = [...finite].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  };
  return {
    duration: f.duration,
    step: f.step,
    pitch: f.pitch,
    energy: f.energy,
    dbfs: f.dbfs,
    rate: f.rate,
    silences: f.pauseEvents.map((p) => [p.start, p.end]),
    stats: {
      ...f.stats,
      pitchMedian: quantile(0.5),
      pitchP95: quantile(0.95),
      gridPoints: f.pitch.length,
    },
  };
}, src);

const payload = {
  duration: result.duration,
  step: result.step,
  pitch: result.pitch,
  energy: result.energy,
  dbfs: result.dbfs,
  rate: result.rate,
  silences: result.silences,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(payload));
console.log('[extract-audio] stats', JSON.stringify(result.stats));
console.log('[extract-audio] wrote', outPath, `${(fs.statSync(outPath).size / 1024).toFixed(1)} KiB`);

await browser.close();
stop();
