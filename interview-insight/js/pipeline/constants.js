/* ==========================================================================
   访谈表达节奏观察 · 分析管线常量
   所有阈值均为描述性演示参数，不构成对个人的判断依据。
   ========================================================================== */

export const APP_NAME = '访谈表达节奏观察';
export const APP_NAME_EN = 'Interview Rhythm Insight';

export const DISCLAIMER_SHORT = '技术演示，不构成事实判断。';
export const DISCLAIMER_FULL =
  '本应用为纯前端技术演示：只对面部动作与语音节奏做描述性统计，不判断真伪、动机或人格，不构成事实判断。';

/* ===== 采样与网格 ===== */

export const GRID_STEP = 0.1; // 统一 100ms 网格
export const DEFAULT_FPS = 2; // 视频抽帧 2 fps
export const MAX_CHECKPOINTS = 4000; // 检查点上限
export const AUDIO_SAMPLE_RATE = 16000; // 16kHz 单声道
export const PAUSE_MIN_SEC = 0.3; // 停顿阈值 ≥300ms
export const WINDOW_SEC = 10; // 解读窗口 10 秒
export const MAX_PAYLOAD_BYTES = 200 * 1024; // 解读请求上限 200KB

/* ===== 文件限制（建议 / 硬上限） ===== */

export const LIMITS = {
  suggested: { durationSec: 20 * 60, bytes: 300 * 1024 * 1024 },
  hard: { durationSec: 60 * 60, bytes: 1024 * 1024 * 1024 },
};

/* ===== 面部动作信号 ===== */

export const FACE_SIGNALS = [
  'browRaise',
  'smile',
  'gazeShift',
  'browFurrow',
  'lipPress',
  'blink',
  'headTilt',
];

export const FACE_SIGNAL_LABELS = {
  browRaise: '眉部抬起',
  smile: '嘴角上扬',
  gazeShift: '视线偏移',
  browFurrow: '眉心收紧',
  lipPress: '双唇收紧',
  blink: '眨眼',
  headTilt: '头部侧倾',
};

// MediaPipe Face Landmarker 输出的 blendshape 名称（52 类）中本应用会用到的子集。
export const BLENDSHAPE_MAP = {
  browRaise: ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'],
  smile: ['mouthSmileLeft', 'mouthSmileRight'],
  gazeShift: [
    'eyeLookOutLeft', 'eyeLookInLeft', 'eyeLookOutRight', 'eyeLookInRight',
    'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight',
  ],
  browFurrow: ['browDownLeft', 'browDownRight'],
  lipPress: ['mouthPressLeft', 'mouthPressRight', 'mouthRollLower', 'mouthRollUpper'],
  blink: ['eyeBlinkLeft', 'eyeBlinkRight'],
};

/* ===== 管线状态 ===== */

export const FACE_SOURCE_LABELS = {
  'mediapipe-gpu': 'MediaPipe Face Landmarker · GPU',
  'mediapipe-cpu': 'MediaPipe Face Landmarker · CPU',
  'mediapipe-detector': 'MediaPipe Face Detector · BlazeFace CPU',
  unavailable: '未检出面部（不使用模拟轨迹）',
  disabled: '未启用',
};

export const STAGES = [
  { key: 'decode', label: '读取媒体与音轨', weight: 0.08 },
  { key: 'audio', label: '计算语音特征（16kHz）', weight: 0.3 },
  { key: 'frames', label: '抽帧与面部特征', weight: 0.4 },
  { key: 'grid', label: '对齐 100ms 网格', weight: 0.08 },
  { key: 'interpret', label: '聚合窗口与 Mock 解读', weight: 0.14 },
];

export const MIN_PITCH_HZ = 60;
export const MAX_PITCH_HZ = 400;
