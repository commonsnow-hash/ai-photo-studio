/* ==========================================================================
   视频抽帧（真实计算）
   currentTime → seeked → drawImage
   默认 2 fps，检查点上限 4000 帧；帧像素只在内存画布中瞬时使用，不写入存储。
   ========================================================================== */

import { DEFAULT_FPS, MAX_CHECKPOINTS } from './constants.js';

export class VideoSamplerError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'VideoSamplerError';
    this.code = code;
  }
}

function waitEvent(target, event, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    let timer = null;
    const cleanup = () => {
      target.removeEventListener(event, onEvent);
      target.removeEventListener('error', onError);
      if (timer) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };
    const onEvent = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new VideoSamplerError('视频解码失败。', 'VIDEO_DECODE_FAILED')); };
    const onAbort = () => { cleanup(); reject(new DOMException('aborted', 'AbortError')); };
    target.addEventListener(event, onEvent, { once: true });
    target.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      cleanup();
      reject(new VideoSamplerError('等待视频事件超时。', 'VIDEO_TIMEOUT'));
    }, timeoutMs);
  });
}

export function createMediaElement(file, { muted = true } = {}) {
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = muted;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.crossOrigin = 'anonymous';
  video.src = URL.createObjectURL(file);
  return video;
}

export async function probeVideo(file, { signal } = {}) {
  const video = createMediaElement(file);
  const objectUrl = video.src;
  try {
    if (video.readyState < 1) await waitEvent(video, 'loadedmetadata', 15000, signal);
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new VideoSamplerError('无法读取视频时长，文件可能已损坏。', 'VIDEO_METADATA_INVALID');
    }
    return { duration, width: video.videoWidth, height: video.videoHeight };
  } finally {
    video.removeAttribute('src');
    video.load();
    try { URL.revokeObjectURL(objectUrl); } catch { /* ignore */ }
  }
}

async function seekTo(video, t, signal) {
  if (Math.abs(video.currentTime - t) < 0.006) return;
  const done = waitEvent(video, 'seeked', 4000, signal);
  video.currentTime = t;
  await done;
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return { canvas, ctx };
}

/**
 * @param {File} file
 * @param {object} options
 * @param {FaceTracker|null} options.faceTracker
 */
export async function sampleVideo(file, {
  fps = DEFAULT_FPS,
  maxFrames = MAX_CHECKPOINTS,
  faceTracker = null,
  signal,
  onProgress = () => {},
  onStatus = () => {},
} = {}) {
  const video = createMediaElement(file);
  const objectUrl = video.src;
  const frames = [];
  let seekErrors = 0;
  let faceErrors = 0;
  let presentCount = 0;
  let lastFaceError = null;
  let landmarkCount = 0;
  let blendshapeCount = 0;

  try {
    onStatus('读取视频元数据');
    if (video.readyState < 1) await waitEvent(video, 'loadedmetadata', 20000, signal);
    const duration = video.duration;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!Number.isFinite(duration) || duration <= 0 || !width || !height) {
      throw new VideoSamplerError('视频缺少可用的画面或时长信息。', 'VIDEO_METADATA_INVALID');
    }
    if (video.readyState < 2) await waitEvent(video, 'loadeddata', 20000, signal);

    const requestedFrames = Math.ceil(duration * fps);
    const truncated = requestedFrames > maxFrames;
    const step = truncated ? duration / maxFrames : 1 / fps;
    const effectiveFps = 1 / step;
    const count = Math.min(maxFrames, Math.floor(duration / step) + 1);

    const maxSide = 480;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const frameWidth = Math.max(2, Math.round(width * scale));
    const frameHeight = Math.max(2, Math.round(height * scale));
    const { canvas, ctx } = createCanvas(frameWidth, frameHeight);
    const { canvas: thumb, ctx: thumbCtx } = createCanvas(48, 48);
    let previousGray = null;

    onStatus(faceTracker ? '抽帧并运行面部模型' : '抽帧（面部通道未启用）');

    for (let i = 0; i < count; i += 1) {
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      const t = Math.min(duration - 0.001, i * step);
      try {
        await seekTo(video, t, signal);
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        seekErrors += 1;
        frames.push({ t: +t.toFixed(3), brightness: null, motion: null, face: null });
        if (seekErrors > 12) {
          throw new VideoSamplerError('多次定位视频帧失败，无法继续抽帧。', 'VIDEO_SEEK_FAILED');
        }
        continue;
      }

      ctx.drawImage(video, 0, 0, frameWidth, frameHeight);
      thumbCtx.drawImage(video, 0, 0, 48, 48);
      const pixels = thumbCtx.getImageData(0, 0, 48, 48).data;
      const gray = new Float32Array(48 * 48);
      let sum = 0;
      for (let p = 0, g = 0; p < pixels.length; p += 4, g += 1) {
        const lum = (pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114) / 255;
        gray[g] = lum;
        sum += lum;
      }
      const brightness = sum / gray.length;
      let motion = 0;
      if (previousGray) {
        let diff = 0;
        for (let g = 0; g < gray.length; g += 1) diff += Math.abs(gray[g] - previousGray[g]);
        motion = diff / gray.length;
      }
      previousGray = gray;

      let face = null;
      if (faceTracker) {
        try {
          face = faceTracker.detect(canvas, Math.max(1, Math.round(t * 1000)));
          if (face?.present) {
            presentCount += 1;
            landmarkCount = Math.max(landmarkCount, face.landmarkCount || 0);
            blendshapeCount = Math.max(blendshapeCount, face.blendshapeCount || 0);
          }
        } catch (error) {
          faceErrors += 1;
          lastFaceError = error;
        }
      }

      frames.push({
        t: +t.toFixed(3),
        brightness: +brightness.toFixed(4),
        motion: +motion.toFixed(4),
        face,
      });

      if (i % 2 === 0 || i === count - 1) {
        onProgress((i + 1) / count, `抽帧 ${i + 1} / ${count}`);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return {
      duration,
      width,
      height,
      requestedFps: fps,
      effectiveFps: +effectiveFps.toFixed(3),
      step: +step.toFixed(4),
      truncated,
      checkpointCount: frames.length,
      frames,
      seekErrors,
      faceErrors,
      lastFaceError: lastFaceError?.message || null,
      presentCount,
      landmarkCount,
      blendshapeCount,
      faceSource: faceTracker?.source || 'disabled',
    };
  } finally {
    try { video.pause(); } catch { /* ignore */ }
    video.removeAttribute('src');
    video.load();
    try { URL.revokeObjectURL(objectUrl); } catch { /* ignore */ }
  }
}
