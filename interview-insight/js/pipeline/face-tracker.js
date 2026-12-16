/* ==========================================================================
   面部特征
   首选：MediaPipe Face Landmarker（478 关键点 + 52 blendshape，WebGL2）
   回退：CPU delegate；仍不可用时由分析器降级为「模拟面部通道」，并在 UI 明确标注。
   ========================================================================== */

import { BLENDSHAPE_MAP, FACE_SIGNALS } from './constants.js';
import { round } from './grid.js';

const VERSION = '0.10.14';
const CDN_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export class FaceTrackerError extends Error {
  constructor(message, code = 'FACE_TRACKER_FAILED') {
    super(message);
    this.name = 'FaceTrackerError';
    this.code = code;
  }
}

let cachedModule = null;

async function loadVisionModule() {
  if (cachedModule) return cachedModule;
  cachedModule = await import(/* @vite-ignore */ `${CDN_BASE}/vision_bundle.mjs`);
  return cachedModule;
}

function webglInfo() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return { ok: false, software: true, renderer: 'none' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    const software = /swiftshader|llvmpipe|software|swrast/i.test(renderer);
    return { ok: true, software, renderer };
  } catch {
    return { ok: false, software: true, renderer: 'error' };
  }
}

function withTimeout(promise, ms, message, code = 'MEDIAPIPE_TIMEOUT') {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new FaceTrackerError(message, code)), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

function blendMap(blendshapes) {
  const map = new Map();
  (blendshapes || []).forEach((item) => {
    if (item && item.categoryName) map.set(item.categoryName, item.score ?? 0);
  });
  return map;
}

const max = (values) => values.reduce((a, b) => Math.max(a, b), 0);
const avg = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

function deriveSignals(map, landmarks) {
  const pick = (name) => map.get(name) || 0;
  const browRaise = max([
    pick('browInnerUp'),
    avg([pick('browOuterUpLeft'), pick('browOuterUpRight')]),
  ]);
  const smile = max([pick('mouthSmileLeft'), pick('mouthSmileRight')]);
  const gazeShift = max(BLENDSHAPE_MAP.gazeShift.map(pick));
  const browFurrow = max(BLENDSHAPE_MAP.browFurrow.map(pick));
  const lipPress = max(BLENDSHAPE_MAP.lipPress.map(pick));
  const blink = max(BLENDSHAPE_MAP.blink.map(pick));

  // 头部侧倾：用双眼外角连线角度近似（描述性几何量，不做姿态识别）
  let roll = 0;
  if (landmarks && landmarks[33] && landmarks[263]) {
    const dx = landmarks[263].x - landmarks[33].x;
    const dy = landmarks[263].y - landmarks[33].y;
    roll = (Math.atan2(dy, dx) * 180) / Math.PI;
  }
  const headTilt = clamp(Math.abs(roll) / 35, 0, 1);

  return {
    signals: {
      browRaise: round(browRaise, 3),
      smile: round(smile, 3),
      gazeShift: round(gazeShift, 3),
      browFurrow: round(browFurrow, 3),
      lipPress: round(lipPress, 3),
      blink: round(blink, 3),
      headTilt: round(headTilt, 3),
    },
    roll: round(roll, 1),
  };
}

function landmarkBox(landmarks) {
  if (!landmarks || landmarks.length < 100) return null;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  landmarks.forEach((point) => {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  });
  const padX = (maxX - minX) * 0.14;
  const padY = (maxY - minY) * 0.14;
  const x = clamp(minX - padX, 0, 1);
  const y = clamp(minY - padY, 0, 1);
  const w = clamp(maxX - minX + padX * 2, 0, 1 - x);
  const h = clamp(maxY - minY + padY * 2, 0, 1 - y);
  return { x: round(x, 4), y: round(y, 4), w: round(w, 4), h: round(h, 4) };
}

export class FaceTracker {
  constructor({ onStatus = () => {} } = {}) {
    this.onStatus = onStatus;
    this.landmarker = null;
    this.backend = null;
    this.failed = false;
  }

  get source() {
    if (this.backend === 'GPU') return 'mediapipe-gpu';
    if (this.backend === 'CPU') return 'mediapipe-cpu';
    return 'mock';
  }

  async init({ signal } = {}) {
    this.onStatus('加载 MediaPipe Face Landmarker');
    let module;
    try {
      module = await withTimeout(loadVisionModule(), 25000, '加载 MediaPipe 资源超时', 'MEDIAPIPE_CDN_TIMEOUT');
    } catch (error) {
      throw new FaceTrackerError(`无法加载 MediaPipe 资源：${error.message}`, 'MEDIAPIPE_CDN_FAILED');
    }
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');

    const { FaceLandmarker, FilesetResolver } = module;
    if (!FaceLandmarker || !FilesetResolver) {
      throw new FaceTrackerError('MediaPipe 模块结构不完整。', 'MEDIAPIPE_MODULE_INVALID');
    }

    this.onStatus('准备 WASM 运行时');
    const fileset = await withTimeout(
      FilesetResolver.forVisionTasks(`${CDN_BASE}/wasm`),
      25000,
      '加载 MediaPipe WASM 超时',
      'MEDIAPIPE_WASM_TIMEOUT',
    );
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');

    const gl = webglInfo();
    // SwiftShader / 软件渲染下 GPU delegate 容易长时间无响应，直接使用 CPU。
    const delegates = gl.ok && !gl.software ? ['GPU', 'CPU'] : ['CPU'];
    let lastError = null;
    for (const delegate of delegates) {
      try {
        this.onStatus(`初始化面部模型（${delegate}）`);
        this.landmarker = await withTimeout(
          FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
            minFaceDetectionConfidence: 0.4,
            minFacePresenceConfidence: 0.4,
            minTrackingConfidence: 0.4,
          }),
          delegate === 'GPU' ? 20000 : 45000,
          `初始化面部模型（${delegate}）超时`,
          'MEDIAPIPE_INIT_TIMEOUT',
        );
        this.backend = delegate;
        this.onStatus(`面部模型就绪（${delegate}）`);
        return { backend: delegate, source: this.source };
      } catch (error) {
        lastError = error;
        try { this.landmarker?.close?.(); } catch { /* ignore */ }
        this.landmarker = null;
      }
    }
    throw new FaceTrackerError(
      `面部模型初始化失败：${lastError?.message || '未知错误'}`,
      'MEDIAPIPE_INIT_FAILED',
    );
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {number} timestampMs
   */
  detect(canvas, timestampMs) {
    if (!this.landmarker) throw new FaceTrackerError('面部模型未初始化。', 'MEDIAPIPE_NOT_READY');
    const result = this.landmarker.detectForVideo(canvas, timestampMs);
    const landmarks = result?.faceLandmarks?.[0] || null;
    const blendshapes = result?.faceBlendshapes?.[0]?.categories || null;
    if (!landmarks || !blendshapes?.length) {
      return { present: false, confidence: 0, signals: null, box: null, roll: 0 };
    }
    const map = blendMap(blendshapes);
    const { signals, roll } = deriveSignals(map, landmarks);
    const top = Math.max(...Array.from(map.values()), 0);
    // 置信度为启发式：关键点存在 + blendshape 强度 + 类别覆盖度
    const confidence = clamp(0.55 + top * 0.3 + Math.min(1, blendshapes.length / 52) * 0.12, 0.5, 0.99);
    return {
      present: true,
      confidence: round(confidence, 3),
      signals,
      box: landmarkBox(landmarks),
      roll,
      landmarkCount: landmarks.length,
      blendshapeCount: blendshapes.length,
    };
  }

  close() {
    try { this.landmarker?.close?.(); } catch { /* ignore */ }
    this.landmarker = null;
    this.backend = null;
  }
}

/* ==========================================================================
   模拟面部通道（MediaPipe 不可用时的可辨识兜底）
   它由语音能量与停顿驱动，并叠加固定的人工节律；不是面部识别结果。
   ========================================================================== */

export function generateMockFaceSamples({ duration, fps = 2, audioGrid, maxFrames = 4000 }) {
  const step = Math.max(1 / fps, duration / maxFrames);
  const samples = [];
  const length = Math.max(1, Math.floor(duration / step) + 1);
  for (let i = 0; i < length; i += 1) {
    const t = i * step;
    const bin = Math.min(audioGrid.length - 1, Math.round(t / 0.1));
    const energy = audioGrid[bin]?.energy ?? 0;
    const pause = audioGrid[bin]?.pause ?? 0;
    const phase = t;
    const signals = {
      browRaise: round(clamp(0.18 + 0.16 * Math.sin(phase / 3.7) + energy * 0.28, 0, 0.8), 3),
      smile: round(clamp(0.16 + 0.14 * Math.sin(phase / 6.1 + 1.2) + energy * 0.2, 0, 0.75), 3),
      gazeShift: round(clamp(0.12 + (pause > 0.2 ? 0.2 : 0) + 0.08 * Math.sin(phase / 5.3), 0, 0.8), 3),
      browFurrow: round(clamp(0.14 + 0.12 * Math.sin(phase / 8.4 + 2.1) + pause * 0.9, 0, 0.7), 3),
      lipPress: round(clamp(0.15 + pause * 0.8 + 0.06 * Math.sin(phase / 4.2), 0, 0.8), 3),
      blink: 0,
      headTilt: round(clamp(0.16 + 0.1 * Math.sin(phase / 7.2) + pause * 0.2, 0, 0.55), 3),
    };
    samples.push({
      t: round(t, 3),
      present: true,
      mock: true,
      confidence: 0.32,
      signals,
      box: { x: 0.34, y: 0.14, w: 0.32, h: 0.46 },
      roll: 0,
    });
  }
  return samples;
}

export { FACE_SIGNALS };
