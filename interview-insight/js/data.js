/* ==========================================================================
   表达信号台 · 数据层
   3 个合成访谈样片：画面与音轨为本地合成素材，人物与字幕均为虚构。
   音频特征（基频 / 能量 / dBFS / 起音 / 静音）由真实音轨离线预计算，
   面部特征由 MediaPipe 在浏览器内对样片逐帧真实推理（478 关键点 / 52 blendshape），结果为预计算特征文件；原话为合成脚本。
   ========================================================================== */

import { SAMPLE_SIGNALS } from './sample-signals.js';

export const DEMO_LABEL = '技术演示 · 合成样片';

export const DEMO_DISCLAIMER =
  '本页仅对面部动作与语音节奏做描述性统计，不判断真伪、动机或人格，不构成事实判断。';

export const JUDGMENT_NOTE = '本片段不作出判断';

export const EVENT_TYPES = {
  brow_raise: { label: '挑眉', icon: 'trend-up' },
  lip_corner_up: { label: '嘴角上扬', icon: 'smile' },
  gaze_shift: { label: '视线偏移', icon: 'eye-off' },
  brow_furrow: { label: '眉心收紧', icon: 'focus' },
  lip_press: { label: '抿唇', icon: 'minus-circle' },
  blink_rate: { label: '眨眼频次上升', icon: 'activity' },
  head_tilt: { label: '头部侧倾', icon: 'rotate' },
  pitch_accent: { label: '音高强调', icon: 'trend-up' },
  pause_gap: { label: '停顿', icon: 'minus-circle' },
  expression_shift: { label: '表情切换', icon: 'smile' },
};

export const METRICS = {
  pitch: { label: '音高', unit: 'Hz', short: '音高', color: 'var(--sig-pitch)' },
  speed: { label: '近似语速', unit: '音节/秒', short: '语速', color: 'var(--sig-speed)' },
  energy: { label: '能量', unit: '0–1', short: '能量', color: 'var(--sig-energy)' },
  pause: { label: '停顿', unit: '秒 / 1s', short: '停顿', color: 'var(--sig-pause)' },
};

export const BAND_TABLE = [
  { key: 'calm', label: '平静', min: 0, max: 39, note: '整段波动较平缓，适合作为对照段落。' },
  { key: 'moderate', label: '中等', min: 40, max: 59, note: '存在若干可回看的表达变化，整体节奏稳定。' },
  { key: 'elevated', label: '中等偏高', min: 60, max: 74, note: '多个时段出现同步的面部与语音变化。' },
  { key: 'high', label: '高', min: 75, max: 100, note: '波动密集，建议结合上下文逐段回看。' },
];

export function bandOf(score) {
  return BAND_TABLE.find((b) => score >= b.min && score <= b.max) || BAND_TABLE[3];
}

export const CAVEATS = [
  '面部动作与语音特征只描述可观察到的信号，不能等同于内心状态、表述真实性或对个人的评价。',
  '镜头角度、光线、遮挡、剪辑、设备、语言与文化差异、个体表达习惯都会影响数值。',
  '样片人物、剧情与字幕均为虚构合成内容；音频特征由合成音轨离线预计算，面部特征由 MediaPipe 本地真实推理后落盘为特征文件。',
  '不得将本报告用于审讯、招聘、保险、司法、内容审核等对个人产生实质影响的决策。',
  '如需用于研究，请先完成设备校准、基线采集与伦理审查，并保留人工复核环节。',
];

export const PIPELINE = [
  '浏览器内抽帧：currentTime + seeked + drawImage，默认 2 fps，检查点上限 4000 帧',
  '面部特征：MediaPipe Face Landmarker（478 关键点 + 52 blendshape，WebGL2 / CPU 回退）',
  '音频特征：Web Audio 解码为 16kHz 单声道，计算 YIN 基频、RMS、VAD、停顿与近似语速',
  '统一 100ms 网格对齐；缺失值为 null，面部特征零阶保持并携带置信度',
  '10 秒窗口聚合后交给本地 Mock 解读器生成描述性文本',
];

/* ==========================================================================
   合成样片定义
   ========================================================================== */

const GUEST = '林见（虚构 · 合成）';
const HOST = '主持人（画外 · 合成）';
const SYNTHETIC_SOURCE = '合成素材 · AI 生成人物 + 合成音轨';

export const CLIPS = [
  {
    id: 'sample-studio-01',
    eyebrow: '合成样片 01 · 虚构人物',
    title: '小工具与稳定性：一次产品取舍复盘',
    guest: GUEST,
    host: HOST,
    duration: 13,
    topic: '产品取舍 / 协作节奏',
    record: '合成素材 · 13.0 秒',
    video: 'assets/sample-studio-01.mp4',
    poster: 'assets/sample-studio-01.jpg',
    synthetic: true,
    summary:
      '这段 13 秒的合成样片中，语音基频在 00:12.3 抬升至约 235Hz（该片段中位数 174Hz），前后各有一段 0.4–0.8 秒停顿；画面在 00:06.7 由中性切换为微笑。以上均为时间对齐后的描述性统计，用于演示证据卡与时间轴的呈现方式，不构成对表述真实性或个人状态的判断。',
    segments: [
      { start: 0, end: 4.6, speaker: HOST, role: 'host', label: '提问', caption: '先说说这个小工具，最早是怎么开始的？' },
      { start: 4.6, end: 8.2, speaker: GUEST, role: 'guest', label: '起点', caption: '最开始，我们只想把它做成一个{辅助}。', emphasis: { word: '辅助', at: 5.4 } },
      { start: 8.2, end: 11, speaker: GUEST, role: 'guest', label: '转折', caption: '后来发现问题不在功能，而在{节奏}。', emphasis: { word: '节奏', at: 9.2 } },
      { start: 11, end: 13, speaker: GUEST, role: 'guest', label: '承认', caption: '这一点，我们直到{很晚}才承认。', emphasis: { word: '很晚', at: 12.3 } },
    ],
    faceMarks: [
      { start: 6.7, end: 9.4, type: 'lip_corner_up', intensity: 0.62, note: '画面由中性切换为微笑，嘴角上扬约 2.7 秒；仅记录可见动作。' },
      { start: 9.4, end: 10.2, type: 'gaze_shift', intensity: 0.48, note: '视线向右下方偏移约 0.8 秒，幅度较轻。' },
    ],
    highlightPlan: [
      { t: 3.6, dur: 2.6, title: '提问收尾与 0.4 秒停顿', tags: ['停顿 0.4s', '语速回落'], note: '提问结束处出现 0.4 秒停顿，语速由 1.8 降至 0.9 音节/秒。' },
      { t: 5.0, dur: 2.8, title: '音高强调「辅助」', tags: ['音高 ↑ 31%', '语速 ↑'], note: '基频在 0.5 秒内由 174Hz 抬升至 229Hz，与该句的强调位置重合。' },
      { t: 6.7, dur: 3.0, title: '表情切换与微笑', tags: ['嘴角上扬', '能量稳定'], note: '画面由中性切换为微笑，持续约 2.7 秒；同期能量无明显变化。' },
      { t: 8.2, dur: 2.4, title: '短停顿后重启句子', tags: ['停顿 0.4s', '语调回升'], note: '0.4 秒停顿后语调回升，句首基频约 182Hz。' },
      { t: 11.8, dur: 1.2, title: '片段峰值 235Hz', tags: ['音高 ↑ 35%', '强调词「很晚」'], note: '该片段基频峰值出现在 00:12.3，约 235Hz，随后回落到 174Hz。' },
    ],
    observations: [
      { t: 3.6, text: '00:03.6–00:04.6 语速回落并出现 0.4 秒停顿，停顿时长与下一句起音直接相邻。' },
      { t: 5.0, text: '00:05.2–00:05.7 基频由 174Hz 抬升至 229Hz，是「辅助」一词的强调位置。' },
      { t: 6.7, text: '00:06.7 画面由中性切换为微笑，持续约 2.7 秒；同期能量保持稳定。' },
      { t: 12.3, text: '00:12.3 出现该片段基频峰值约 235Hz，比中位数高约 35%，随后 0.5 秒内回落。' },
    ],
  },
  {
    id: 'sample-studio-02',
    eyebrow: '合成样片 02 · 虚构人物',
    title: '当每个人都用自己的方式理解产品',
    guest: GUEST,
    host: HOST,
    duration: 13,
    topic: '可用性 / 表达差异',
    record: '合成素材 · 13.0 秒',
    video: 'assets/sample-studio-02.mp4',
    poster: 'assets/sample-studio-02.jpg',
    synthetic: true,
    summary:
      '这段 13 秒的合成样片中，最长的停顿出现在 00:06.6–00:07.5（0.9 秒），随后画面由正面说话切换为侧向沉思；00:08.0 的基频抬升约 222Hz。停顿与表情切换在时间上相邻，但相邻不等于因果，仅作为回看定位使用。',
    segments: [
      { start: 0, end: 4, speaker: HOST, role: 'host', label: '追问', caption: '那你们怎么判断，它已经够用了？' },
      { start: 4, end: 6.6, speaker: GUEST, role: 'guest', label: '方法', caption: '我们会先看一遍完整的{使用过程}。', emphasis: { word: '使用过程', at: 4.9 } },
      { start: 7.5, end: 11, speaker: GUEST, role: 'guest', label: '难点', caption: '{真正}麻烦的是，每个人都用自己的方式理解它。', emphasis: { word: '真正', at: 8.0 } },
      { start: 11, end: 13, speaker: GUEST, role: 'guest', label: '调整', caption: '所以我们后来，把说明{改短}了。', emphasis: { word: '改短', at: 12.0 } },
    ],
    faceMarks: [
      { start: 7.5, end: 12.0, type: 'gaze_shift', intensity: 0.74, note: '画面由正面说话切换为侧向，视线离开镜头约 4.5 秒；仅记录方向与时长。' },
      { start: 7.5, end: 12.0, type: 'head_tilt', intensity: 0.66, note: '头部侧倾约 4.5 度并保持，出现在长停顿之后。' },
      { start: 12.2, end: 13.0, type: 'lip_corner_up', intensity: 0.4, note: '回到正面时嘴角轻微上扬，幅度较轻。' },
    ],
    highlightPlan: [
      { t: 3.4, dur: 2.2, title: '提问结束，语速回落', tags: ['语速 ↓', '能量平稳'], note: '提问句尾语速下降，能量维持在 −21dBFS 左右。' },
      { t: 4.4, dur: 2.4, title: '音高强调「使用过程」', tags: ['音高 ↑ 22%', '强调词'], note: '基频在 00:05.0 达到 182Hz，比中位数高约 22%。' },
      { t: 6.6, dur: 2.4, title: '全片最长停顿 0.9 秒', tags: ['停顿 0.9s', '表情切换'], note: '00:06.6–00:07.5 静音 0.9 秒，画面在此期间切换为侧向沉思。' },
      { t: 7.9, dur: 2.6, title: '停顿后音高抬升', tags: ['音高 ↑ 28%', '头部侧倾'], note: '停顿结束后基频抬升至约 222Hz，同期头部侧倾约 4.5 度。' },
      { t: 11.4, dur: 1.8, title: '收尾句与短停顿', tags: ['停顿 0.4s', '语调回落'], note: '收尾句前有 0.4 秒停顿，句末基频回落到 170Hz。' },
    ],
    observations: [
      { t: 4.4, text: '00:04.9 基频达到 182Hz，出现在「使用过程」的强调位置。' },
      { t: 6.6, text: '00:06.6–00:07.5 检测到 0.9 秒停顿，为全片最长；停顿期间画面发生表情切换。' },
      { t: 7.9, text: '00:08.0 停顿结束后基频抬升至约 222Hz，同期头部侧倾约 4.5 度。' },
      { t: 11.4, text: '00:11.0–00:11.4 再次出现 0.4 秒停顿，随后语调回落至 170Hz。' },
    ],
  },
  {
    id: 'sample-studio-03',
    eyebrow: '合成样片 03 · 虚构人物',
    title: '回看一次取舍：保留最早的那一版',
    guest: GUEST,
    host: HOST,
    duration: 14,
    topic: '复盘 / 判断依据',
    record: '合成素材 · 14.0 秒',
    video: 'assets/sample-studio-03.mp4',
    poster: 'assets/sample-studio-03.jpg',
    synthetic: true,
    summary:
      '这段 14 秒的合成样片包含两个 0.8 秒停顿（00:01.6、00:09.0）和一次 205Hz 的语调抬升（00:11.3）。画面在 00:07.3 由中性切换为开口说话。数值用于演示时间轴与证据卡的联动，不用于推断表述真实性。',
    segments: [
      { start: 0, end: 1.6, speaker: GUEST, role: 'guest', label: '回看', caption: '回看那次取舍，其实没有标准答案。' },
      { start: 1.6, end: 6.4, speaker: HOST, role: 'host', label: '追问', caption: '如果重来一次，你会保留哪一部分？' },
      { start: 6.4, end: 9, speaker: GUEST, role: 'guest', label: '选择', caption: '我会保留{最早}的版本，哪怕它更粗糙。', emphasis: { word: '最早', at: 7.0 } },
      { start: 9.8, end: 14, speaker: GUEST, role: 'guest', label: '理由', caption: '因为那时候的判断，反而{更直接}。', emphasis: { word: '更直接', at: 11.3 } },
    ],
    faceMarks: [
      { start: 7.3, end: 9.0, type: 'lip_corner_up', intensity: 0.44, note: '画面由中性切换为开口说话，唇部开合幅度增大；仅记录可见动作。' },
      { start: 11.2, end: 12.4, type: 'brow_raise', intensity: 0.52, note: '眉部区域抬起约 1.2 秒，与语调抬升在时间上相邻。' },
    ],
    highlightPlan: [
      { t: 0.8, dur: 1.6, title: '开场句收尾', tags: ['语速平稳', '能量 −22dBFS'], note: '开场句语速平稳，句末回落至 151Hz。' },
      { t: 2.4, dur: 2.6, title: '追问开始，语调上扬', tags: ['音高 ↑ 8%', '语速 ↑'], note: '追问句起点基频约 182Hz，语速升至 1.8 音节/秒。' },
      { t: 4.0, dur: 2.4, title: '强调词「最早」', tags: ['音高 ↑ 30%', '强调词'], note: '00:04.1 基频抬升至 222Hz，与「最早」一词位置重合。' },
      { t: 7.3, dur: 2.6, title: '表情切换：转为开口说话', tags: ['唇部动作', '语速稳定'], note: '00:07.3 画面由中性切换为开口说话，语速保持稳定。' },
      { t: 11.2, dur: 2.4, title: '语调抬升至 205Hz', tags: ['音高 ↑ 20%', '眉部抬起'], note: '00:11.3 基频抬升至 205Hz，同期眉部区域抬起约 1.2 秒。' },
    ],
    observations: [
      { t: 1.6, text: '00:01.6–00:02.4 检测到 0.8 秒停顿，位于开场句与追问之间。' },
      { t: 4.0, text: '00:04.1 基频抬升至约 222Hz，与「最早」的强调位置重合。' },
      { t: 7.3, text: '00:07.3 画面由中性切换为开口说话，唇部动作幅度增大。' },
      { t: 11.3, text: '00:11.3 基频约 205Hz，比中位数高约 20%；眉部同期抬起约 1.2 秒。' },
    ],
  },
];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round = (v, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function std(arr) {
  const list = arr.filter((v) => Number.isFinite(v));
  if (list.length < 2) return 0;
  const m = avg(list);
  return Math.sqrt(avg(list.map((v) => (v - m) ** 2)));
}

function quantile(arr, q) {
  const sorted = arr.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function valueAt(values, step, t) {
  if (!values?.length) return null;
  const index = Math.max(0, Math.min(values.length - 1, Math.round(t / step)));
  return values[index];
}

function peakAround(values, step, t, radius = 0.5) {
  const from = Math.max(0, Math.round((t - radius) / step));
  const to = Math.min(values.length - 1, Math.round((t + radius) / step));
  let best = null;
  for (let i = from; i <= to; i += 1) {
    const value = values[i];
    if (Number.isFinite(value) && (best === null || value > best)) best = value;
  }
  return best;
}

/* 真实面部特征：由 MediaPipe 在浏览器内推理后落盘到 assets/features/*.face.json */
export function faceTrackFromFeatures(features) {
  const samples = features?.samples || [];
  const step = 1 / (features?.fps || 2);
  const box = [];
  const roll = [];
  const confidence = [];
  const lip = [];
  const activity = [];
  const signals = { smile: [], browRaise: [], gazeShift: [], browFurrow: [], headTilt: [], lipPress: [] };
  samples.forEach((sample) => {
    box.push(sample.box || { x: 0.27, y: 0.09, w: 0.46, h: 0.82 });
    roll.push(Number.isFinite(sample.roll) ? sample.roll : 0);
    confidence.push(sample.present ? (sample.confidence ?? 0) : 0);
    const s = sample.signals || {};
    lip.push(s.jawOpen ?? 0);
    signals.smile.push(s.smile ?? 0);
    signals.browRaise.push(s.browRaise ?? 0);
    signals.gazeShift.push(s.gazeShift ?? 0);
    signals.browFurrow.push(s.browFurrow ?? 0);
    signals.headTilt.push(s.headTilt ?? 0);
    signals.lipPress.push(s.lipPress ?? 0);
    activity.push(round(clamp(
      (s.smile || 0) * 0.4 + (s.browRaise || 0) * 0.25 +
      (s.gazeShift || 0) * 0.2 + (s.browFurrow || 0) * 0.15,
      0, 1,
    ), 3));
  });
  return {
    box, roll, confidence, lip, activity, signals, step,
    present: samples.some((s) => s.present),
    keypoints: { eyeY: 0.5, mouthY: 0.91 },
    sampleCount: samples.length,
    detected: samples.filter((s) => s.present).length,
    landmarkCount: features?.landmarkCount || 0,
    blendshapeCount: features?.blendshapeCount || 0,
    source: features?.source || 'mediapipe-cpu',
    fps: features?.fps || 2,
    generatedAt: features?.generatedAt || null,
  };
}

export async function loadFaceFeatures(clipId) {
  const response = await fetch(new URL(`assets/features/${clipId}.face.json`, document.baseURI));
  if (!response.ok) throw new Error(`缺失真实面部特征文件：${clipId}`);
  return response.json();
}

/** 由真实面部信号序列提取可见动作事件（阈值 + 最短持续） */
function faceEventsFromTrack(track, nextId) {
  if (!track) return [];
  const defs = [
    { key: 'smile', type: 'lip_corner_up', label: '嘴角上扬', threshold: 0.35 },
    { key: 'browRaise', type: 'brow_raise', label: '眉毛上抬', threshold: 0.45 },
    { key: 'gazeShift', type: 'gaze_shift', label: '视线偏移', threshold: 0.45 },
    { key: 'headTilt', type: 'head_tilt', label: '头部侧倾', threshold: 0.55 },
  ];
  const events = [];
  defs.forEach((def) => {
    const series = track.signals?.[def.key] || [];
    let start = null;
    let sum = 0;
    let count = 0;
    const flush = (endIndex) => {
      if (start === null) return;
      const end = endIndex * track.step;
      if (end - start >= track.step * 0.9) {
        events.push({
          id: nextId(), type: def.type, t: round(start, 1), end: round(end, 1),
          dur: round(end - start, 1),
          intensity: round(clamp(count ? sum / count : 0, 0.2, 0.95), 2),
          confidence: 0.9,
          label: EVENT_TYPES[def.type]?.label || def.label,
          note: `真实推理：${def.label}持续约 ${round(end - start, 1)} 秒，峰值 ${round(Math.max(0, sum / Math.max(1, count)), 2)}（blendshape 读数）。`,
        });
      }
      start = null; sum = 0; count = 0;
    };
    series.forEach((value, index) => {
      if (value >= def.threshold) {
        if (start === null) start = index * track.step;
        sum += value; count += 1;
      } else {
        flush(index);
      }
    });
    flush(series.length);
  });
  return events;
}

/* 由能量包络生成对称波形（展示用降采样数据） */
function buildWaveform(clip, signals) {
  const step = 0.02;
  const count = Math.round(clip.duration / step);
  const values = [];
  for (let i = 0; i < count; i += 1) {
    const t = i * step;
    const energy = valueAt(signals.energy, 0.1, t) ?? 0;
    const fine = 0.55 + 0.45 * Math.abs(Math.sin(t * 26.5) * Math.cos(t * 7.3));
    values.push(round(clamp(energy * fine, 0, 1), 3));
  }
  return { step, values };
}

/* ==========================================================================
   合成样片分析构建
   ========================================================================== */

export function buildAnalysis(clip, {
  createdAt = new Date().toISOString(),
  granularity = 'standard',
  features = null,
} = {}) {
  const signals = SAMPLE_SIGNALS[clip.id];
  if (!signals) throw new Error(`缺少样片特征数据：${clip.id}`);

  const faceTrack = features ? faceTrackFromFeatures(features) : null;
  const faceActivityAt = (t) => {
    if (!faceTrack?.activity?.length) return 0;
    const index = clamp(Math.round(t / faceTrack.step), 0, faceTrack.activity.length - 1);
    return faceTrack.activity[index] || 0;
  };

  const step = signals.step;
  const duration = signals.duration;
  const pitch = signals.pitch;
  const medianPitch = signals.median;

  const pauseStep = 1;
  const pauseValues = [];
  for (let i = 0; i < Math.ceil(duration / pauseStep); i += 1) {
    const from = Math.floor((i * pauseStep) / step);
    const to = Math.max(from + 1, Math.floor(((i + 1) * pauseStep) / step));
    const silent = signals.energy.slice(from, to).filter((v) => !Number.isFinite(v) || v < 0.02).length;
    pauseValues.push(round(silent * step, 1));
  }

  const tension = [];
  for (let i = 0; i < pitch.length; i += 1) {
    const t = i * step;
    const p = pitch[i];
    const dev = Number.isFinite(p) && medianPitch ? Math.abs(p - medianPitch) / medianPitch : 0;
    const silent = !Number.isFinite(signals.energy[i]) || signals.energy[i] < 0.02;
    const localPitch = pitch.slice(Math.max(0, i - 10), i + 1).filter((v) => Number.isFinite(v));
    const localVar = std(localPitch);
    const faceHit = faceActivityAt(t) > 0.3;
    let score = 26 + clamp(dev * 120, 0, 34) + clamp(localVar / 1.6, 0, 12);
    if (silent) score += 12;
    if (faceHit) score += 10;
    tension.push(round(clamp(score, 10, 96), 1));
  }
  for (let i = 0; i < tension.length; i += 1) {
    const from = Math.max(0, i - 3);
    const to = Math.min(tension.length, i + 4);
    tension[i] = Math.round(avg(tension.slice(from, to)));
  }

  const events = [];
  let eventIndex = 0;
  const nextId = () => `ev-${clip.id}-${eventIndex += 1}`;

  const emphasisList = [];
  clip.segments.forEach((segment) => {
    if (!segment.emphasis) return;
    const word = segment.emphasis.word;
    const t = segment.emphasis.at;
    const peak = peakAround(pitch, step, t) ?? medianPitch;
    const deltaPct = medianPitch ? Math.round(((peak - medianPitch) / medianPitch) * 100) : 0;
    emphasisList.push({ t, word, peak, median: medianPitch, deltaPct, segment });
  });

  emphasisList.forEach((item) => {
    events.push({
      id: nextId(), type: 'pitch_accent', t: item.t, end: round(item.t + 0.6, 1), dur: 0.6,
      intensity: round(clamp(item.deltaPct / 45, 0.25, 0.95), 2), confidence: 0.95,
      label: EVENT_TYPES.pitch_accent.label,
      note: `基频在「${item.word}」处抬升至约 ${Math.round(item.peak)}Hz，比该片段中位数高约 ${item.deltaPct}%。仅记录声学读数。`,
      word: item.word,
    });
  });

  signals.silences.forEach(([start, end]) => {
    events.push({
      id: nextId(), type: 'pause_gap', t: start, end, dur: round(end - start, 1),
      intensity: round(clamp((end - start) / 1.2, 0.3, 0.9), 2), confidence: 0.96,
      label: EVENT_TYPES.pause_gap.label,
      note: `检测到 ${round(end - start, 1)} 秒停顿；停顿时长与幅度仅描述节奏，不解释原因。`,
    });
  });

  const faceEvents = faceEventsFromTrack(faceTrack, nextId);
  faceEvents.forEach((event) => events.push(event));

  events.sort((a, b) => a.t - b.t);

  // 特写：由真实事件强度挑选，间隔至少 1.8 秒，最多 5 个
  const candidates = events
    .filter((e) => ['pitch_accent', 'pause_gap', 'lip_corner_up', 'brow_raise', 'gaze_shift', 'head_tilt'].includes(e.type))
    .slice()
    .sort((a, b) => b.intensity - a.intensity);
  const picked = [];
  candidates.forEach((event) => {
    if (picked.length >= 5) return;
    if (picked.some((item) => Math.abs(item.t - event.t) < 1.8)) return;
    picked.push(event);
  });
  picked.sort((a, b) => a.t - b.t);

  const highlights = picked.map((event, index) => {
    const start = Math.max(0, round(event.t - 0.4, 1));
    const nextStart = picked[index + 1]?.t ?? duration;
    const end = Math.min(duration, round(Math.max(start + 1.2, Math.min(event.end + 1.6, nextStart - 0.1)), 1));
    const localValues = tension.slice(Math.floor(start / step), Math.ceil(end / step));
    const localTension = Math.round(avg(localValues.filter(Number.isFinite)));
    const segment = clip.segments.find((s) => event.t >= s.start && event.t < s.end) || clip.segments[0];
    const tags = [event.label];
    if (event.type === 'pitch_accent' && event.word) tags.push(`强调词「${event.word}」`);
    if (event.dur) tags.push(`持续 ${round(event.dur, 1)}s`);
    tags.push(`强度 ${Math.round(event.intensity * 100)}`);
    return {
      id: `hl-${clip.id}-${index + 1}`,
      start, end, center: round((start + end) / 2, 1),
      impact: Math.round(clamp(localTension - 30, 8, 32)),
      title: `${event.label} · ${formatTime(event.t)}`,
      tags, localTension,
      summary: `${event.note} 以上为时间对齐后的描述性统计，需结合原始语境回看。`,
      quote: segment.caption.replace(/[{}]/g, ''),
      note: event.note,
      real: true,
      sourceEvent: event.type,
    };
  });

  const stats = (() => {
    const values = tension.filter(Number.isFinite);
    const mean = avg(values);
    const p90 = quantile(values, 0.9);
    const peak = Math.max(...values);
    const peakAt = tension.findIndex((v) => v === peak) * step;
    const highDuration = values.filter((v) => v >= 70).length * step;
    return {
      mean: Math.round(mean), p90: Math.round(p90), peak: Math.round(peak),
      peakAt: round(peakAt, 1), highDuration: round(highDuration, 1),
      highRatio: Math.round((highDuration / duration) * 100),
    };
  })();

  const overall = Math.round(stats.mean * 0.45 + stats.p90 * 0.55);
  const band = bandOf(overall);
  const pitchValues = pitch.filter(Number.isFinite);
  const face = Math.round(clamp(avg(faceTrack?.activity || [0]) * 100 * 1.7, 8, 96));
  const voiceScore = Math.round(clamp(38 + std(pitchValues) * 1.8 + std(signals.rate) * 10, 16, 96));
  const rhythm = Math.round(clamp(32 + signals.silences.reduce((sum, [s, e]) => sum + (e - s), 0) * 12 + signals.silences.length * 3, 16, 96));

  const segments = clip.segments.map((segment) => ({ ...segment, tension: 0 }));

  return {
    id: `an-${clip.id}-${Date.now().toString(36)}-${Math.floor(Math.random() * 4096).toString(36)}`,
    clipId: clip.id,
    clipTitle: clip.title,
    guest: clip.guest,
    host: clip.host,
    duration,
    topic: clip.topic,
    createdAt,
    mode: 'sample',
    demo: true,
    synthetic: true,
    script: true,
    scriptLabel: '合成脚本',
    granularity,
    displayStep: step,
    overall,
    band,
    disclaimer: DEMO_DISCLAIMER,
    summary: (() => {
      const pauses = signals.silences || [];
      const totalPause = pauses.reduce((sum, item) => sum + (Array.isArray(item) ? item[1] - item[0] : (item.end - item.start)), 0);
      return `这段 ${Math.round(duration)} 秒的合成样片中，语音中位基频约 ${Math.round(signals.median)}Hz，峰值 ${Math.round(signals.peak)}Hz（${formatTimeCs(signals.peakAt)}），检测到 ${pauses.length} 段静音共 ${totalPause.toFixed(1)} 秒；面部由 MediaPipe 本地推理，检出 ${faceTrack?.detected || 0}/${faceTrack?.sampleCount || 0} 帧。以上均为时间对齐后的描述性统计，不构成对表述真实性或个人状态的判断。`;
    })(),
    observations: buildObservations(events, duration),
    caveats: CAVEATS,
    compute: {
      audio: 'offline-yin-preset',
      face: faceTrack?.source || 'unavailable',
      faceLabel: faceTrack
        ? `MediaPipe 本地推理 · ${faceTrack.source} · ${faceTrack.landmarkCount} 点 / ${faceTrack.blendshapeCount} blendshape`
        : '未提供面部特征文件',
      interpretation: 'rules-v1',
      gridStep: step,
      fps: faceTrack?.fps || 0,
      frameCount: faceTrack?.sampleCount || 0,
      detectedFrames: faceTrack?.detected || 0,
      landmarkCount: faceTrack?.landmarkCount || 0,
      blendshapeCount: faceTrack?.blendshapeCount || 0,
      payloadBytes: 0,
      usedWindows: 0,
      uploads: 0,
      source: SYNTHETIC_SOURCE,
    },
    stats,
    dimensions: {
      face: { label: '面部活动', value: face, note: '按 MediaPipe 本地推理的 blendshape 强度均值计算' },
      voice: { label: '语音起伏', value: voiceScore, note: '按离线基频与语速离散程度计算' },
      rhythm: { label: '节奏变化', value: rhythm, note: '按静音段时长与次数计算' },
    },
    signalIntegrity: 96,
    segments,
    events,
    highlights,
    emphasis: emphasisList,
    voice: {
      step,
      pauseStep,
      pitch,
      speed: signals.rate,
      energy: signals.energy,
      pause: pauseValues,
    },
    tension,
    waveform: buildWaveform(clip, signals),
    dbfs: signals.dbfs,
    silences: signals.silences.map(([start, end]) => ({ start, end })),
    pitchStats: {
      median: medianPitch,
      peak: signals.peak,
      peakAt: signals.peakAt,
      deltaPct: medianPitch ? Math.round(((signals.peak - medianPitch) / medianPitch) * 100) : 0,
    },
    faceTrack,
    faceStats: faceTrack
      ? {
        source: faceTrack.source,
        fps: faceTrack.fps,
        samples: faceTrack.sampleCount,
        detected: faceTrack.detected,
        detectionRate: faceTrack.sampleCount ? round(faceTrack.detected / faceTrack.sampleCount, 3) : 0,
        landmarkCount: faceTrack.landmarkCount,
        blendshapeCount: faceTrack.blendshapeCount,
        generatedAt: faceTrack.generatedAt,
      }
      : null,
    video: clip.video,
    poster: clip.poster,
    source: SYNTHETIC_SOURCE,
  };
}

/** 由真实事件生成观察条目（不写死面部时间点） */function buildObservations(events, duration) {
  const list = events
    .filter((event) => ['pitch_accent', 'pause_gap', 'lip_corner_up', 'brow_raise', 'gaze_shift'].includes(event.type))
    .slice()
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 4)
    .sort((a, b) => a.t - b.t);
  return list.map((event) => ({
    t: event.t,
    text: `${formatTimeCs(event.t)} ${event.label}：${event.note.replace(/^真实推理：/, '')}`,
  }));
}

/* ==========================================================================
   样片入口：先加载真实面部特征文件，再构建分析
   ========================================================================== */

export async function buildSampleAnalysis(clip, options = {}) {
  let features = null;
  let error = null;
  try {
    features = await loadFaceFeatures(clip.id);
  } catch (err) {
    error = err.message;
  }
  const analysis = buildAnalysis(clip, { ...options, features });
  if (error) {
    analysis.compute.face = 'unavailable';
    analysis.compute.faceLabel = `未找到真实面部特征文件：${error}`;
    analysis.faceStats = null;
  }
  return analysis;
}

/* ==========================================================================
   工具
   ========================================================================== */

export function formatTime(seconds, withTenths = false) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (!withTenths) return base;
  return `${base}.${Math.floor((safe % 1) * 10)}`;
}

/* 厘秒时间码：MM:SS.cc */
export function formatTimeCs(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.floor((safe % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function getClip(clipId) {
  return CLIPS.find((c) => c.id === clipId) || CLIPS[0];
}
