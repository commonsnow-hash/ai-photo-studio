/* ==========================================================================
   微表情测谎模拟器 · AU 映射层（虚构演示）
   --------------------------------------------------------------------------
   输入：assets/features/interrogation.face.json 的 168 帧 MediaPipe 结果
        （每帧 52 个 blendshape，0–1 分值）
   输出：每个 AU 的逐帧强度序列 + 左右分侧序列 + 段内稳健统计

   说明：AU 由真实 blendshape 读数组合而来（下方逐条写清公式），
   不是预置脚本。所有 0–100 的「模拟指数」才属于规则模拟，见 scoring.js。
   ========================================================================== */

/* 每个 AU 的定义
   parts : { bs: blendshape 名称, w: 权重 }
   mode  : 'sum'（默认，加权和）| 'max'（取最大，用于「唇收拢」这类同义通道）
   sides : 左右分侧通道，用于不对称检测；没有左右通道的 AU 不参与不对称检测
   note  : 映射依据（给界面上的映射表用）
*/
export const AU_DEFS = [
  {
    code: 'AU1',
    name: '内眉上扬',
    en: 'Inner brow raiser',
    tone: 'blue',
    parts: [{ bs: 'browInnerUp', w: 1 }],
    note: '直接取 browInnerUp；MediaPipe 未分左右，因此不参与左右不对称检测。',
  },
  {
    code: 'AU2',
    name: '外眉上扬',
    en: 'Outer brow raiser',
    tone: 'blue',
    parts: [{ bs: 'browOuterUpLeft', w: 0.5 }, { bs: 'browOuterUpRight', w: 0.5 }],
    sides: { left: ['browOuterUpLeft'], right: ['browOuterUpRight'] },
    note: 'AU2 = mean(mouth 之外的) browOuterUpLeft / browOuterUpRight。',
  },
  {
    code: 'AU4',
    name: '眉下降（皱眉）',
    en: 'Brow lowerer',
    tone: 'amber',
    parts: [{ bs: 'browDownLeft', w: 0.5 }, { bs: 'browDownRight', w: 0.5 }],
    sides: { left: ['browDownLeft'], right: ['browDownRight'] },
    note: 'AU4 = mean(browDownLeft, browDownRight)。52 通道中没有与 AU3 单独对应的通道，AU3 与 AU4 在此空间不可分，故不单列 AU3。',
  },
  {
    code: 'AU5',
    name: '上眼睑上扬',
    en: 'Upper lid raiser',
    tone: 'blue',
    parts: [{ bs: 'eyeWideLeft', w: 0.5 }, { bs: 'eyeWideRight', w: 0.5 }],
    sides: { left: ['eyeWideLeft'], right: ['eyeWideRight'] },
    note: 'AU5 = mean(eyeWideLeft, eyeWideRight)。',
  },
  {
    code: 'AU6',
    name: '颊部上扬',
    en: 'Cheek raiser',
    tone: 'blue',
    parts: [{ bs: 'cheekSquintLeft', w: 0.5 }, { bs: 'cheekSquintRight', w: 0.5 }],
    sides: { left: ['cheekSquintLeft'], right: ['cheekSquintRight'] },
    note: 'AU6 = mean(cheekSquintLeft, cheekSquintRight)。',
  },
  {
    code: 'AU7',
    name: '眼睑收紧',
    en: 'Lid tightener',
    tone: 'amber',
    parts: [{ bs: 'eyeSquintLeft', w: 0.5 }, { bs: 'eyeSquintRight', w: 0.5 }],
    sides: { left: ['eyeSquintLeft'], right: ['eyeSquintRight'] },
    note: 'AU7 = mean(eyeSquintLeft, eyeSquintRight)。',
  },
  {
    code: 'AU9',
    name: '鼻皱',
    en: 'Nose wrinkle',
    tone: 'amber',
    parts: [{ bs: 'noseSneerLeft', w: 0.5 }, { bs: 'noseSneerRight', w: 0.5 }],
    sides: { left: ['noseSneerLeft'], right: ['noseSneerRight'] },
    note: 'AU9 = mean(noseSneerLeft, noseSneerRight)。',
  },
  {
    code: 'AU12',
    name: '嘴角上扬',
    en: 'Lip corner puller',
    tone: 'blue',
    parts: [{ bs: 'mouthSmileLeft', w: 0.5 }, { bs: 'mouthSmileRight', w: 0.5 }],
    sides: { left: ['mouthSmileLeft'], right: ['mouthSmileRight'] },
    note: 'AU12 = mean(mouthSmileLeft, mouthSmileRight)。',
  },
  {
    code: 'AU14',
    name: '酒窝收紧',
    en: 'Dimpler',
    tone: 'blue',
    parts: [{ bs: 'mouthDimpleLeft', w: 0.5 }, { bs: 'mouthDimpleRight', w: 0.5 }],
    sides: { left: ['mouthDimpleLeft'], right: ['mouthDimpleRight'] },
    note: 'AU14 = mean(mouthDimpleLeft, mouthDimpleRight)。',
  },
  {
    code: 'AU15',
    name: '嘴角下拉',
    en: 'Lip corner depressor',
    tone: 'amber',
    parts: [{ bs: 'mouthFrownLeft', w: 0.5 }, { bs: 'mouthFrownRight', w: 0.5 }],
    sides: { left: ['mouthFrownLeft'], right: ['mouthFrownRight'] },
    note: 'AU15 = mean(mouthFrownLeft, mouthFrownRight)。',
  },
  {
    code: 'AU17',
    name: '下巴上抬',
    en: 'Chin raiser',
    tone: 'amber',
    parts: [{ bs: 'mouthShrugLower', w: 0.6 }, { bs: 'mouthClose', w: 0.4 }],
    note: 'AU17 = 0.6×mouthShrugLower + 0.4×mouthClose（下唇上耸与闭唇的加权和；52 通道无单独的颏肌通道）。',
  },
  {
    code: 'AU20',
    name: '唇拉伸',
    en: 'Lip stretcher',
    tone: 'amber',
    parts: [{ bs: 'mouthStretchLeft', w: 0.5 }, { bs: 'mouthStretchRight', w: 0.5 }],
    sides: { left: ['mouthStretchLeft'], right: ['mouthStretchRight'] },
    note: 'AU20 = mean(mouthStretchLeft, mouthStretchRight)。',
  },
  {
    code: 'AU23',
    name: '唇收拢',
    en: 'Lip tightener',
    tone: 'amber',
    mode: 'max',
    parts: [{ bs: 'mouthPucker', w: 1 }, { bs: 'mouthFunnel', w: 1 }],
    note: 'AU23 = max(mouthPucker, mouthFunnel)（两个通道描述同一次唇部收拢，取最大值避免重复计数）。',
  },
  {
    code: 'AU24',
    name: '唇压紧',
    en: 'Lip presser',
    tone: 'amber',
    parts: [{ bs: 'mouthPressLeft', w: 0.5 }, { bs: 'mouthPressRight', w: 0.5 }],
    sides: { left: ['mouthPressLeft'], right: ['mouthPressRight'] },
    note: 'AU24 = mean(mouthPressLeft, mouthPressRight)。',
  },
  {
    code: 'AU26',
    name: '张口',
    en: 'Jaw drop',
    tone: 'blue',
    parts: [{ bs: 'jawOpen', w: 1 }],
    note: 'AU26 = jawOpen。',
  },
  {
    code: 'AU45',
    name: '眨眼',
    en: 'Blink',
    tone: 'blue',
    parts: [{ bs: 'eyeBlinkLeft', w: 0.5 }, { bs: 'eyeBlinkRight', w: 0.5 }],
    sides: { left: ['eyeBlinkLeft'], right: ['eyeBlinkRight'] },
    note: 'AU45 = mean(eyeBlinkLeft, eyeBlinkRight)；用于眨眼频率统计，单独归类为「动作」而非「表情」。',
  },
];

export const AU_BY_CODE = Object.fromEntries(AU_DEFS.map((def) => [def.code, def]));

/* 需要参与「微表情 / 不对称 / 抑制」检测的表情 AU（不含 AU45 眨眼） */
export const EXPRESSION_AUS = AU_DEFS.filter((def) => def.code !== 'AU45').map((def) => def.code);

/* 拮抗对：主动 AU 抬升的同时，拮抗 AU 也抬升 → 抑制型表情 */
export const ANTAGONIST_PAIRS = [
  { agonist: 'AU12', antagonists: ['AU24', 'AU23'], label: '笑容被唇部压紧/收拢抵消' },
  { agonist: 'AU2', antagonists: ['AU4'], label: '外侧眉抬升被皱眉抵消' },
  { agonist: 'AU5', antagonists: ['AU7'], label: '睁眼被眼睑收紧抵消' },
  { agonist: 'AU6', antagonists: ['AU15'], label: '颊部上扬被嘴角下拉抵消' },
];

function read(bs, name) {
  const value = Number(bs?.[name]);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function auValue(def, bs) {
  const weighted = def.parts.reduce((sum, p) => sum + read(bs, p.bs) * p.w, 0);
  if (def.mode === 'max') {
    return Math.min(1, Math.max(...def.parts.map((p) => read(bs, p.bs))));
  }
  return Math.min(1, weighted);
}

function sideValue(channels, bs) {
  return Math.min(1, channels.reduce((sum, name) => sum + read(bs, name), 0) / channels.length);
}

function median(values) {
  const list = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!list.length) return 0;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

function quantile(values, q) {
  const list = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!list.length) return 0;
  const pos = (list.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return list[base + 1] !== undefined
    ? list[base] + rest * (list[base + 1] - list[base])
    : list[base];
}

/**
 * @param {object} face assets/features/interrogation.face.json
 * @returns {{step:number, fps:number, frames:Array, codes:string[], stats:object}}
 */
export function buildAUSeries(face) {
  const samples = Array.isArray(face?.samples) ? face.samples : [];
  const fps = Number(face?.fps) || 2;
  const step = 1 / fps;
  const frames = samples.map((sample, index) => {
    const bs = sample?.blendshapes || {};
    const values = {};
    const left = {};
    const right = {};
    AU_DEFS.forEach((def) => {
      values[def.code] = Number(auValue(def, bs).toFixed(4));
      if (def.sides) {
        left[def.code] = Number(sideValue(def.sides.left, bs).toFixed(4));
        right[def.code] = Number(sideValue(def.sides.right, bs).toFixed(4));
      }
    });
    return {
      index,
      t: Number.isFinite(sample?.t) ? sample.t : index * step,
      present: Boolean(sample?.present),
      confidence: Number(sample?.confidence) || 0,
      box: sample?.box || null,
      roll: Number.isFinite(sample?.roll) ? sample.roll : 0,
      values,
      left,
      right,
    };
  });

  const codes = AU_DEFS.map((def) => def.code);
  const stats = {};
  codes.forEach((code) => {
    const series = frames.filter((frame) => frame.present).map((frame) => frame.values[code]);
    stats[code] = {
      median: Number(median(series).toFixed(3)),
      p90: Number(quantile(series, 0.9).toFixed(3)),
      max: Number((series.length ? Math.max(...series) : 0).toFixed(3)),
      mean: Number((series.length ? series.reduce((a, b) => a + b, 0) / series.length : 0).toFixed(3)),
    };
  });

  return { step, fps, frames, codes, stats, detected: frames.filter((f) => f.present).length };
}

/* 映射表：给界面「AU 映射」面板直接渲染 */
export const AU_TABLE_ROWS = AU_DEFS.map((def) => ({
  code: def.code,
  name: def.name,
  en: def.en,
  tone: def.tone,
  formula: def.parts
    .map((p) => (def.parts.length > 1 ? `${p.w}×${p.bs}` : p.bs))
    .join(def.mode === 'max' ? ' , ' : ' + '),
  mode: def.mode === 'max' ? 'max' : 'sum',
  note: def.note,
}));

export { median, quantile };
