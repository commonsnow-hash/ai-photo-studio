/* ==========================================================================
   成片录制（原生 MediaRecorder，无外部依赖）
   - 画布 captureStream(30) + 样片原声
   - MP4 优先（浏览器支持时），否则 WebM 并在界面标注
   - 支持进度、取消、失败提示；不支持的浏览器抛 UNSUPPORTED 供降级
   ========================================================================== */

import { detectRecordingSupport } from './composer.js';

class RecorderError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'RecorderError';
    this.code = code;
  }
}

let audioGraph = null;

async function ensureAudioGraph(video) {
  if (audioGraph) return audioGraph;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') await ctx.resume();
    const source = ctx.createMediaElementSource(video);
    const dest = ctx.createMediaStreamDestination();
    const mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(dest);
    source.connect(mute);
    mute.connect(ctx.destination);
    audioGraph = { ctx, source, dest, mute };
    return audioGraph;
  } catch {
    return null;
  }
}

function stopTracks(stream) {
  stream?.getTracks?.().forEach((track) => {
    try { track.stop(); } catch { /* ignore */ }
  });
}

/**
 * @param {object} params
 * @param {HTMLCanvasElement} params.canvas
 * @param {HTMLVideoElement} params.video
 * @param {object} params.composer
 * @param {number} params.closingSec
 * @param {AbortSignal} params.signal
 * @param {(p:{percent:number,stage:string,t:number})=>void} params.onProgress
 */
export async function recordFilm({
  canvas, video, composer, closingSec = 3, signal, onProgress = () => {},
}) {
  const support = detectRecordingSupport();
  if (!support.ok) {
    throw new RecorderError(support.reason || '当前浏览器无法录制画布。', 'UNSUPPORTED');
  }
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');

  const duration = composer.duration;
  const total = duration + closingSec;

  // 音频：优先 WebAudio 分流（录制有声音、外放静音）
  const graph = await ensureAudioGraph(video);
  const stream = canvas.captureStream(30);
  let audioAttached = false;
  if (graph) {
    graph.dest.stream.getAudioTracks().forEach((track) => {
      stream.addTrack(track);
      audioAttached = true;
    });
  } else if (typeof video.captureStream === 'function') {
    video.captureStream().getAudioTracks?.().forEach((track) => {
      stream.addTrack(track);
      audioAttached = true;
    });
  }

  const oldMuted = video.muted;
  const oldVolume = video.volume;
  video.muted = false;
  video.volume = graph ? 1 : Math.min(1, oldVolume);

  const chunks = [];
  let recorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: support.mime,
      videoBitsPerSecond: 10_000_000,
      audioBitsPerSecond: 128_000,
    });
  } catch (error) {
    stopTracks(stream);
    video.muted = oldMuted;
    video.volume = oldVolume;
    throw new RecorderError(`录制器初始化失败：${error.message}`, 'RECORDER_INIT');
  }

  let cancelled = false;
  let failed = null;
  let rafId = 0;
  let closingTimer = 0;

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    window.clearTimeout(closingTimer);
    try { video.pause(); } catch { /* ignore */ }
    video.muted = oldMuted;
    video.volume = oldVolume;
    stopTracks(stream);
  };

  const blob = await new Promise((resolve, reject) => {
    const fail = (error) => {
      if (failed) return;
      failed = error;
      cleanup();
      try { if (recorder.state !== 'inactive') recorder.stop(); } catch { /* ignore */ }
      reject(error);
    };

    recorder.onerror = (event) => fail(new RecorderError(
      `录制过程出错：${event?.error?.message || '未知错误'}。可尝试改用 WebM 或降级导出分镜包。`,
      'RECORDER_ERROR',
    ));

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = () => {
      cleanup();
      if (cancelled) {
        reject(new DOMException('aborted', 'AbortError'));
        return;
      }
      if (failed) return;
      const output = new Blob(chunks, { type: support.mime });
      if (!output.size) {
        reject(new RecorderError('录制结果为空，可能是浏览器限制了画布录制。请改用降级导出。', 'EMPTY_BLOB'));
        return;
      }
      resolve(output);
    };

    signal?.addEventListener('abort', () => {
      cancelled = true;
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* ignore */ }
      }
    }, { once: true });

    const startVideo = async () => {
      try {
        video.pause();
        video.currentTime = 0;
        await new Promise((resolve) => {
          if (video.readyState >= 3 && video.currentTime === 0) return resolve();
          const onSeeked = () => { video.removeEventListener('seeked', onSeeked); resolve(); };
          video.addEventListener('seeked', onSeeked, { once: true });
          window.setTimeout(resolve, 800);
        });
        await video.play();
      } catch (error) {
        fail(new RecorderError(`无法播放样片原声：${error.message}`, 'PLAYBACK_FAILED'));
        return;
      }

      recorder.start(250);

      let lastDraw = 0;
      const tick = () => {
        if (cancelled || failed) return;
        const now = performance.now();
        if (now - lastDraw < 1000 / 30 - 3) {
          rafId = requestAnimationFrame(tick);
          return;
        }
        lastDraw = now;
        const t = Math.min(duration, video.currentTime || 0);
        composer.draw(t);
        onProgress({ percent: Math.round((t / total) * 100), stage: '录制画面', t });
        if (video.ended || t >= duration - 0.04) {
          closingPhase();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };

      const closingPhase = () => {
        try { video.pause(); } catch { /* ignore */ }
        composer.draw(duration);
        const started = performance.now();
        const tickClosing = () => {
          if (cancelled || failed) return;
          const elapsed = (performance.now() - started) / 1000;
          composer.draw(duration, { closing: true });
          onProgress({
            percent: Math.round(((duration + Math.min(closingSec, elapsed)) / total) * 100),
            stage: '片尾免责页',
            t: duration,
          });
          if (elapsed >= closingSec) {
            onProgress({ percent: 99, stage: '封装文件', t: duration });
            window.setTimeout(() => {
              try { recorder.stop(); } catch (error) { fail(error); }
            }, 220);
            return;
          }
          closingTimer = window.setTimeout(tickClosing, 1000 / 30);
        };
        tickClosing();
      };

      rafId = requestAnimationFrame(tick);
    };

    startVideo();
  });

  return {
    blob,
    mime: recorder.mimeType || support.mime,
    format: support.format,
    hasAudio: audioAttached,
    duration,
    total,
    warnings: audioAttached ? [] : ['未能附加音轨：当前浏览器禁止捕获媒体元素音频，成片可能为静音。'],
  };
}

export function cancelAudioGraph() {
  try {
    audioGraph?.ctx?.close();
  } catch { /* ignore */ }
  audioGraph = null;
}

export { RecorderError };
