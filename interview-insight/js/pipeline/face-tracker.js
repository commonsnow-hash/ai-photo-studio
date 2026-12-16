/* ==========================================================================
   面部特征（真实推理，资源全部内置，不走 CDN）
   主路径：MediaPipe Face Landmarker（478 关键点 + 52 blendshape，CPU delegate）
   备用：MediaPipe Face Detector（BlazeFace，真实人脸框，用于主路径不可用时）
   输入统一降采样到最长边 320px，按 1–2 fps 抽帧，单帧异常重试一次。
   ========================================================================== */

import { BLENDSHAPE_MAP, FACE_SIGNALS } from './constants.js';
import { round } from './grid.js';

const VENDOR = new URL('../../vendor/mediapipe/', import.meta.url);
const MODEL_URL = new URL('face_landmarker.task', VENDOR).href;
const DETECTOR_MODEL_URL = new URL('blaze_face_short_range.tflite', VENDOR).href;
const WASM_DIR = new URL('wasm', VENDOR).href;

const MAX_INPUT = 320;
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
  cachedModule = await import(/* @vite-ignore */ new URL('vision_bundle.mjs', VENDOR).href);
  return cachedModule;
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
  const jawOpen = clamp(pick('jawOpen'), 0, 1);

  // 头部侧倾：双眼外角连线角度（描述性几何量）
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
      jawOpen: round(jawOpen, 3),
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

/* ==========================================================================
   推理输入：统一降采样，避免 1080p 原图拖慢 CPU
   ========================================================================== */

let inputCanvas = null;

function prepareInput(source) {
  const sw = source.videoWidth || source.width;
  const sh = source.videoHeight || source.height;
  if (!sw || !sh) return source;
  const scale = Math.min(1, MAX_INPUT / Math.max(sw, sh));
  if (scale >= 1) return source;
  if (!inputCanvas) inputCanvas = document.createElement('canvas');
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  if (inputCanvas.width !== w || inputCanvas.height !== h) {
    inputCanvas.width = w;
    inputCanvas.height = h;
  }
  const ctx = inputCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return inputCanvas;
}

/* ==========================================================================
   主路径：Face Landmarker
   ========================================================================== */

export class FaceTracker {
  constructor({ onStatus = () => {} } = {}) {
    this.onStatus = onStatus;
    this.landmarker = null;
    this.detector = null;
    this.backend = null;
    this.inputWidth = 0;
  }

  get source() {
    if (this.backend === 'landmarker-cpu') return 'mediapipe-cpu';
    if (this.backend === 'landmarker-gpu') return 'mediapipe-gpu';
    if (this.backend === 'detector-cpu') return 'mediapipe-detector';
    return 'failed';
  }

  get isLandmarker() {
    return Boolean(this.landmarker);
  }

  async init({ signal } = {}) {
    this.onStatus('加载内置 MediaPipe 运行时');
    let module;
    try {
      module = await withTimeout(loadVisionModule(), 20000, '加载内置 MediaPipe 模块超时', 'MEDIAPIPE_MODULE_TIMEOUT');
    } catch (error) {
      throw new FaceTrackerError(`无法加载内置 MediaPipe 模块：${error.message}`, 'MEDIAPIPE_MODULE_FAILED');
    }
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');

    const { FaceLandmarker, FilesetResolver } = module;
    if (!FaceLandmarker || !FilesetResolver) {
      throw new FaceTrackerError('MediaPipe 模块结构不完整。', 'MEDIAPIPE_MODULE_INVALID');
    }

    this.onStatus('准备内置 WASM 运行时');
    const fileset = await withTimeout(
      FilesetResolver.forVisionTasks(WASM_DIR),
      20000,
      '加载内置 WASM 超时',
      'MEDIAPIPE_WASM_TIMEOUT',
    );

    const attempts = [
      { delegate: 'CPU', backend: 'landmarker-cpu' },
    ];
    let lastError = null;
    for (const attempt of attempts) {
      try {
        this.onStatus(`加载面部关键点模型（${attempt.delegate}）`);
        this.landmarker = await withTimeout(
          FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: attempt.delegate },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
            minFaceDetectionConfidence: 0.3,
            minFacePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3,
          }),
          attempt.delegate === 'GPU' ? 20000 : 30000,
          `加载面部模型（${attempt.delegate}）超时`,
          'MEDIAPIPE_INIT_TIMEOUT',
        );
        this.backend = attempt.backend;
        this.onStatus(`面部关键点模型就绪（${attempt.delegate}）`);
        return { backend: this.backend, source: this.source };
      } catch (error) {
        lastError = error;
        try { this.landmarker?.close?.(); } catch { /* ignore */ }
        this.landmarker = null;
      }
    }

    // 备用真实检测器：BlazeFace，仅输出人脸框与 6 个关键点
    try {
      this.onStatus('主模型不可用，加载备用人脸检测器');
      const { FaceDetector } = module;
      this.detector = await withTimeout(
        FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: DETECTOR_MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          minDetectionConfidence: 0.3,
        }),
        20000,
        '加载备用人脸检测器超时',
        'DETECTOR_INIT_TIMEOUT',
      );
      this.backend = 'detector-cpu';
      this.onStatus('备用人脸检测器就绪（BlazeFace CPU）');
      return { backend: this.backend, source: this.source };
    } catch (error) {
      throw new FaceTrackerError(
        `两条真实面部路径均不可用：关键点模型 ${lastError?.message || '失败'}；备用人脸检测器 ${error.message}`,
        'FACE_TRACKERS_FAILED',
      );
    }
  }

  /**
   * @param {HTMLCanvasElement|HTMLVideoElement} source
   * @param {number} timestampMs
   */
  detect(source, timestampMs) {
    const input = prepareInput(source);
    this.inputWidth = input.width || input.videoWidth || 0;
    if (this.landmarker) {
      let result;
      try {
        result = this.landmarker.detectForVideo(input, timestampMs);
      } catch (error) {
        // 单帧失败重试一次（模型偶发在 seek 边界报错）
        result = this.landmarker.detectForVideo(input, timestampMs + 1);
      }
      const landmarks = result?.faceLandmarks?.[0] || null;
      const blendshapes = result?.faceBlendshapes?.[0]?.categories || null;
      if (!landmarks || !blendshapes?.length) {
        return { present: false, confidence: 0, signals: null, box: null, roll: 0, detector: 'landmarker' };
      }
      const map = blendMap(blendshapes);
      const { signals, roll } = deriveSignals(map, landmarks);
      const top = Math.max(...Array.from(map.values()), 0);
      const confidence = clamp(0.55 + top * 0.3 + Math.min(1, blendshapes.length / 52) * 0.12, 0.5, 0.99);
      return {
        present: true,
        confidence: round(confidence, 3),
        signals,
        box: landmarkBox(landmarks),
        roll,
        landmarkCount: landmarks.length,
        blendshapeCount: blendshapes.length,
        detector: 'landmarker',
        inputWidth: this.inputWidth,
      };
    }

    if (this.detector) {
      const result = this.detector.detectForVideo(input, timestampMs);
      const detection = result?.detections?.[0] || null;
      if (!detection) {
        return { present: false, confidence: 0, signals: null, box: null, roll: 0, detector: 'detector' };
      }
      const box = detection.boundingBox || {};
      const x = clamp(box.originX ?? 0, 0, 1);
      const y = clamp(box.originY ?? 0, 0, 1);
      const w = clamp(box.width ?? 0.3, 0, 1 - x);
      const h = clamp(box.height ?? 0.3, 0, 1 - y);
      return {
        present: true,
        confidence: round(clamp(detection.score ?? 0.6, 0, 1), 3),
        signals: {
          browRaise: 0, smile: 0, gazeShift: 0, browFurrow: 0,
          lipPress: 0, blink: 0, headTilt: 0,
        },
        box: { x: round(x, 4), y: round(y, 4), w: round(w, 4), h: round(h, 4) },
        roll: 0,
        landmarkCount: 6,
        blendshapeCount: 0,
        detector: 'detector',
        inputWidth: this.inputWidth,
      };
    }

    throw new FaceTrackerError('面部模型未初始化。', 'MEDIAPIPE_NOT_READY');
  }

  close() {
    try { this.landmarker?.close?.(); } catch { /* ignore */ }
    try { this.detector?.close?.(); } catch { /* ignore */ }
    this.landmarker = null;
    this.detector = null;
    this.backend = null;
  }
}

export { FACE_SIGNALS };
