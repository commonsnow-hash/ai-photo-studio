/* ==========================================================================
   表达信号台 · Mock 数据层
   所有样片、人物与数值均为虚构演示数据，不来自真实人物或真实模型。
   ========================================================================== */

export const DEMO_LABEL = '技术演示 · 虚构样片';
export const DEMO_DISCLAIMER =
  '本页仅对面部动作与语音特征做描述性统计，不判断真伪、动机或人格，不构成事实判断。';

export const EVENT_TYPES = {
  brow_raise: { label: '挑眉', icon: 'trend-up' },
  lip_corner_up: { label: '嘴角上扬', icon: 'smile' },
  gaze_shift: { label: '视线偏移', icon: 'eye-off' },
  brow_furrow: { label: '眉心收紧', icon: 'focus' },
  lip_press: { label: '抿唇', icon: 'minus-circle' },
  blink_rate: { label: '眨眼频次上升', icon: 'activity' },
  head_tilt: { label: '头部侧倾', icon: 'rotate' },
};

export const METRICS = {
  pitch: { label: '音高', unit: 'Hz', short: '音高', color: 'var(--sig-pitch)' },
  speed: { label: '语速', unit: '字/秒', short: '语速', color: 'var(--sig-speed)' },
  energy: { label: '能量', unit: '0–1', short: '能量', color: 'var(--sig-energy)' },
  pause: { label: '停顿', unit: '秒 / 6s', short: '停顿', color: 'var(--sig-pause)' },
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
  '面部动作与语音特征只描述可观察到的信号，不能等同于内心状态、情绪真假或表述真实性。',
  '镜头角度、光线、遮挡、剪辑、设备、语言与文化差异、个体表达习惯都会影响数值。',
  '样片人物与剧情均为虚构，数值由本地 Mock 数据集生成，未调用任何真实模型。',
  '不得将本报告用于审讯、招聘、保险、司法、内容审核等对个人产生实质影响的决策。',
  '如需用于研究，请先完成设备校准、基线采集与伦理审查，并保留人工复核环节。',
];

export const PIPELINE = [
  '音轨分离与降噪（16 kHz，演示管线）',
  '说话人分段（能量变化 + 声纹聚类，演示）',
  '面部关键点与动作单元（演示）',
  '声学特征：基频 F0、语速、RMS 能量、停顿',
  '按 2 秒窗口聚合表达波动并可视化',
];

const DEFAULT_VOICE = { basePitch: 118, baseSpeed: 4.3, baseEnergy: 0.52 };

const EV = (t, type, intensity, dur, note) => ({ t, type, intensity, dur, note });

export const CLIPS = [
  {
    id: 'sample-founder',
    eyebrow: '样片 01 · 虚构人物',
    title: '从实验室到产品：一次创始人长访谈',
    guest: '受访者 A（虚构）',
    host: '主持人 Q',
    duration: 402,
    topic: '创业 / 产品判断',
    record: '演示数据 · 6 分 42 秒',
    summary:
      '这段 6 分 42 秒的访谈中，表达波动主要集中在三个位置：01:03–01:12 的语速回落与视线偏移、01:56–02:06 的音高抬升与眉心收紧、04:15–04:36 的 1.9 秒长停顿。它们所在的语境分别是话题转换、观点强调与长句组织。以上均为面部与语音信号的描述性统计，不构成对表述真实性或个人状态的判断。',
    observations: [
      { t: 63, text: '语速由 4.6 字/秒降至 3.4 字/秒，并伴随约 1.4 秒的视线偏移；12 秒后恢复到基线。' },
      { t: 118, text: '基频在 6 秒内由约 116Hz 升至 138Hz，眉部同时抬起；该段为观点强调句。' },
      { t: 264, text: '检测到 1.9 秒停顿，为全段最长；停顿前后语速变化约 1.8 字/秒。' },
      { t: 342, text: '音高在 8 秒内波动约 22Hz，视线离开镜头约 1.8 秒；语境为回顾早期决策。' },
    ],
    voice: { basePitch: 118, baseSpeed: 4.3, baseEnergy: 0.52 },
    tensionBase: 52,
    integrity: 93,
    segments: [
      { start: 0, end: 18, speaker: '主持人 Q', role: 'host', label: '开场', caption: '今天想请你从最早的那个实验讲起。' },
      { start: 18, end: 74, speaker: '受访者 A', role: 'guest', label: '起点', caption: '最开始其实只是一个小实验，没有完整计划。' },
      { start: 74, end: 96, speaker: '主持人 Q', role: 'host', label: '追问', caption: '那时候你们怎么判断这件事值得继续？' },
      { start: 96, end: 168, speaker: '受访者 A', role: 'guest', label: '判断', caption: '我很确定的一点是，这件事不能只靠热情。' },
      { start: 168, end: 188, speaker: '主持人 Q', role: 'host', label: '转折', caption: '有没有一个时刻，你开始怀疑这个方向？' },
      { start: 188, end: 286, speaker: '受访者 A', role: 'guest', label: '低谷', caption: '如果重来一次，我可能会更早承认自己不知道。' },
      { start: 286, end: 308, speaker: '主持人 Q', role: 'host', label: '追问', caption: '那段低谷里，团队是怎么撑过来的？' },
      { start: 308, end: 402, speaker: '受访者 A', role: 'guest', label: '回望', caption: '很多决定当时看起来是偶然的，后来才有解释。' },
    ],
    events: [
      EV(32, 'brow_raise', 0.58, 1.2, '眉部抬起约 1.2 秒，出现在一句长句的停顿之后。'),
      EV(47, 'lip_corner_up', 0.42, 1.6, '单侧嘴角上扬约 1.6 秒，幅度较轻；语境为团队经历回顾。'),
      EV(63, 'gaze_shift', 0.66, 1.4, '视线短暂离开镜头约 1.4 秒，随后回到原方向。'),
      EV(102, 'brow_furrow', 0.71, 1.8, '眉心区域收紧约 1.8 秒，出现在主持人追问之后。'),
      EV(118, 'brow_raise', 0.63, 1.1, '双侧眉部抬起约 1.1 秒，与音高抬升同时出现。'),
      EV(139, 'lip_press', 0.55, 0.9, '双唇收紧约 0.9 秒，随后出现 0.8 秒停顿。'),
      EV(151, 'gaze_shift', 0.49, 1.2, '视线向画面右下偏移约 1.2 秒，未见明显头部转动。'),
      EV(203, 'blink_rate', 0.52, 6, '6 秒窗口内眨眼频次高于该段个人基线，仅记录频次变化。'),
      EV(219, 'lip_corner_up', 0.74, 2.0, '双侧嘴角上扬约 2.0 秒，语音能量同步上升。'),
      EV(236, 'head_tilt', 0.46, 2.4, '头部侧倾约 2.4 秒，出现在听取提问时。'),
      EV(258, 'brow_furrow', 0.68, 1.5, '眉心收紧约 1.5 秒，紧接一段 1.9 秒的长停顿。'),
      EV(271, 'lip_press', 0.61, 1.3, '双唇收紧约 1.3 秒，停顿结束后语速回升。'),
      EV(318, 'brow_raise', 0.57, 1.0, '眉部抬起约 1.0 秒，语境为回顾早期决策。'),
      EV(342, 'gaze_shift', 0.72, 1.8, '视线离开镜头约 1.8 秒，同期音高波动增大。'),
      EV(361, 'lip_corner_up', 0.5, 1.2, '嘴角轻微上扬约 1.2 秒，语境为对未来的描述。'),
      EV(384, 'blink_rate', 0.44, 6, '眨眼频次在 6 秒窗口内小幅上升，幅度接近基线噪声。'),
    ],
    highlights: [
      {
        start: 63, end: 72, impact: 16, title: '视线偏移与语速回落',
        tags: ['视线偏移', '语速 ↓'],
        voice: { pitch: -8, speed: -1.2, energy: -0.06, pause: 0.9 },
        quote: '我们当时其实没有一个特别完整的计划。',
        summary: '视线短暂离开镜头，语速从约 4.6 降至 3.4 字/秒，约 12 秒后回到基线。可能与组织表述或话题转换有关，仅作描述性提示。',
      },
      {
        start: 116, end: 126, impact: 18, title: '音高抬升与眉心收紧',
        tags: ['音高 ↑', '眉心收紧'],
        voice: { pitch: 18, speed: 0.5, energy: 0.12, pause: -0.1 },
        quote: '我很确定的一点是，这件事不能只靠热情。',
        summary: '基频在 6 秒内抬升，眉部同时抬起；所在句为观点强调。声音与面部变化同步出现，需结合语义理解。',
      },
      {
        start: 215, end: 226, impact: 12, title: '能量抬升与嘴角上扬',
        tags: ['能量 ↑', '嘴角上扬'],
        voice: { pitch: 6, speed: 0.6, energy: 0.18, pause: -0.15 },
        quote: '那段时间大家是真的开心，虽然也很累。',
        summary: '语音能量与嘴角上扬同时出现，该段话题转向团队日常。数值变化幅度中等。',
      },
      {
        start: 255, end: 276, impact: 26, title: '长停顿与语速下降',
        tags: ['停顿 1.9s', '语速 ↓'],
        voice: { pitch: -6, speed: -1.5, energy: -0.1, pause: 1.6 },
        quote: '如果重来一次……我可能会更早承认自己不知道。',
        summary: '全段最长停顿，持续约 1.9 秒；停顿前后语速变化约 1.8 字/秒。长停顿常见于长句组织、回忆检索或话题切换。',
      },
      {
        start: 338, end: 350, impact: 15, title: '音高波动与视线偏移',
        tags: ['音高波动', '视线偏移'],
        voice: { pitch: 11, speed: 0.2, energy: 0.04, pause: 0.3 },
        quote: '很多决定当时看起来是偶然的。',
        summary: '音高在 8 秒内波动约 22Hz，视线离开镜头约 1.8 秒。该段为回望式叙述，波动幅度中等偏高。',
      },
    ],
  },
  {
    id: 'sample-researcher',
    eyebrow: '样片 02 · 虚构人物',
    title: '研究者的日常：方法、直觉与取舍',
    guest: '受访者 B（虚构）',
    host: '主持人 Q',
    duration: 335,
    topic: '研究方法 / 职业选择',
    record: '演示数据 · 5 分 35 秒',
    summary:
      '这段访谈的表达波动整体处于中等水平，较明显的三个时段分布在 00:58–01:08、01:58–02:08 与 04:10–04:22。前两段伴随音高抬升与视线变化，最后一段出现较长停顿与眨眼频次变化。所有数值均为演示数据，只描述可观察信号。',
    observations: [
      { t: 58, text: '视线离开镜头约 1.5 秒，同期语速由 4.4 降至 3.5 字/秒。' },
      { t: 121, text: '基频在 7 秒内抬升约 14Hz，眉部与唇部动作先后出现。' },
      { t: 252, text: '检测到约 1.6 秒停顿，眨眼频次在该窗口内高于基线。' },
    ],
    voice: { basePitch: 126, baseSpeed: 4.1, baseEnergy: 0.5 },
    tensionBase: 47,
    integrity: 90,
    segments: [
      { start: 0, end: 16, speaker: '主持人 Q', role: 'host', label: '开场', caption: '先聊聊你最近在做的研究。' },
      { start: 16, end: 88, speaker: '受访者 B', role: 'guest', label: '转向', caption: '我一开始并没有决定要做研究。' },
      { start: 88, end: 104, speaker: '主持人 Q', role: 'host', label: '追问', caption: '是什么让你改变了方向？' },
      { start: 104, end: 196, speaker: '受访者 B', role: 'guest', label: '方法', caption: '方法本身会改变你看到的问题。' },
      { start: 196, end: 214, speaker: '主持人 Q', role: 'host', label: '追问', caption: '那你怎么判断一个方法够不够好？' },
      { start: 214, end: 335, speaker: '受访者 B', role: 'guest', label: '日常', caption: '有些选择，当时并没有那么清楚。' },
    ],
    events: [
      EV(22, 'brow_raise', 0.51, 1.1, '眉部抬起约 1.1 秒，出现在开场后的第一个停顿。'),
      EV(41, 'lip_corner_up', 0.44, 1.4, '单侧嘴角上扬约 1.4 秒，幅度较轻。'),
      EV(58, 'gaze_shift', 0.58, 1.5, '视线离开镜头约 1.5 秒，随后回到原方向。'),
      EV(96, 'brow_furrow', 0.62, 1.6, '眉心收紧约 1.6 秒，出现在主持人追问之后。'),
      EV(121, 'lip_press', 0.49, 0.9, '双唇收紧约 0.9 秒，紧接音高抬升。'),
      EV(143, 'brow_raise', 0.56, 1.0, '双侧眉部抬起约 1.0 秒。'),
      EV(167, 'gaze_shift', 0.61, 1.3, '视线向画面左侧偏移约 1.3 秒。'),
      EV(205, 'head_tilt', 0.43, 2.2, '头部侧倾约 2.2 秒，出现在听取提问时。'),
      EV(231, 'lip_corner_up', 0.66, 1.8, '嘴角上扬约 1.8 秒，语音能量同步上升。'),
      EV(252, 'blink_rate', 0.47, 6, '6 秒窗口内眨眼频次高于基线。'),
      EV(274, 'brow_furrow', 0.59, 1.4, '眉心收紧约 1.4 秒，紧接语速下降。'),
      EV(301, 'gaze_shift', 0.53, 1.2, '视线短暂离开镜头约 1.2 秒。'),
      EV(319, 'lip_corner_up', 0.48, 1.1, '嘴角轻微上扬约 1.1 秒。'),
    ],
    highlights: [
      {
        start: 56, end: 68, impact: 16, title: '视线偏移与短暂停顿', tags: ['视线偏移', '语速 ↓'],
        voice: { pitch: -7, speed: -1.0, energy: -0.05, pause: 1.1 },
        quote: '我没有一开始就决定做研究。',
        summary: '视线离开镜头约 1.5 秒，语速小幅下降；可能与措辞调整有关，不指向任何心理结论。',
      },
      {
        start: 118, end: 130, impact: 18, title: '音高抬升与抿唇', tags: ['音高 ↑', '抿唇'],
        voice: { pitch: 15, speed: 0.4, energy: 0.1, pause: 0.2 },
        quote: '方法本身会改变你看到的问题。',
        summary: '基频抬升约 14Hz，双唇收紧动作先于音高变化出现；所在句为方法论的强调。',
      },
      {
        start: 248, end: 262, impact: 22, title: '长停顿与眨眼变化', tags: ['停顿 1.6s', '眨眼频次 ↑'],
        voice: { pitch: -5, speed: -1.3, energy: -0.1, pause: 1.5 },
        quote: '有些选择，当时并没有那么清楚。',
        summary: '约 1.6 秒停顿，眨眼频次在该窗口内高于基线；仅记录变化，不推断原因。',
      },
    ],
  },
  {
    id: 'sample-designer',
    eyebrow: '样片 03 · 虚构人物',
    title: '设计复盘：在限制里做选择',
    guest: '受访者 C（虚构）',
    host: '主持人 Q',
    duration: 288,
    topic: '设计决策 / 团队协作',
    record: '演示数据 · 4 分 48 秒',
    summary:
      '这段 4 分 48 秒的复盘访谈中，表达波动整体偏低到中等，较明显的时段出现在 00:55–01:06、02:00–02:12 与 02:48–03:00。变化以视线偏移与语速下降为主，未出现持续的高波动段落。数值仅用于演示信息呈现方式。',
    observations: [
      { t: 57, text: '视线向画面下方偏移约 1.2 秒，语速下降约 0.8 字/秒。' },
      { t: 124, text: '眉部抬起约 1.0 秒，语音能量小幅上升。' },
      { t: 171, text: '检测到约 1.2 秒停顿，前后语速变化约 1.1 字/秒。' },
    ],
    voice: { basePitch: 132, baseSpeed: 4.5, baseEnergy: 0.54 },
    tensionBase: 38,
    integrity: 95,
    segments: [
      { start: 0, end: 14, speaker: '主持人 Q', role: 'host', label: '开场', caption: '这次复盘想从最难的那个决定说起。' },
      { start: 14, end: 92, speaker: '受访者 C', role: 'guest', label: '限制', caption: '限制一直都在，关键是怎么排序。' },
      { start: 92, end: 108, speaker: '主持人 Q', role: 'host', label: '追问', caption: '你当时放弃的是什么？' },
      { start: 108, end: 214, speaker: '受访者 C', role: 'guest', label: '取舍', caption: '我们放弃了一个看起来更完整的方向。' },
      { start: 214, end: 230, speaker: '主持人 Q', role: 'host', label: '追问', caption: '团队当时怎么接受这个决定？' },
      { start: 230, end: 288, speaker: '受访者 C', role: 'guest', label: '复盘', caption: '现在回看，那次取舍是对的。' },
    ],
    events: [
      EV(24, 'brow_raise', 0.47, 1.0, '眉部抬起约 1.0 秒，出现在开场提问后。'),
      EV(39, 'lip_corner_up', 0.52, 1.5, '嘴角上扬约 1.5 秒，幅度中等。'),
      EV(57, 'gaze_shift', 0.55, 1.2, '视线向画面下方偏移约 1.2 秒。'),
      EV(78, 'brow_furrow', 0.58, 1.3, '眉心收紧约 1.3 秒，紧接一个短停顿。'),
      EV(98, 'head_tilt', 0.41, 2.0, '头部侧倾约 2.0 秒，出现在听取追问时。'),
      EV(124, 'lip_press', 0.5, 0.8, '双唇收紧约 0.8 秒，随后语速回升。'),
      EV(146, 'brow_raise', 0.54, 1.0, '眉部抬起约 1.0 秒，语音能量同步小幅上升。'),
      EV(171, 'gaze_shift', 0.6, 1.4, '视线离开镜头约 1.4 秒，伴随 1.2 秒停顿。'),
      EV(198, 'lip_corner_up', 0.63, 1.7, '嘴角上扬约 1.7 秒，语境为团队接受决定。'),
      EV(226, 'blink_rate', 0.45, 6, '6 秒窗口内眨眼频次小幅上升。'),
      EV(248, 'brow_furrow', 0.56, 1.2, '眉心收紧约 1.2 秒。'),
      EV(266, 'gaze_shift', 0.49, 1.1, '视线短暂偏移约 1.1 秒。'),
    ],
    highlights: [
      {
        start: 55, end: 66, impact: 15, title: '视线偏移与语速下降', tags: ['视线偏移', '语速 ↓'],
        voice: { pitch: -6, speed: -0.9, energy: -0.04, pause: 0.8 },
        quote: '限制一直都在，关键是怎么排序。',
        summary: '视线向下偏移约 1.2 秒，语速下降约 0.8 字/秒；属于轻度的表达节奏变化。',
      },
      {
        start: 120, end: 132, impact: 17, title: '能量上升与抿唇', tags: ['能量 ↑', '抿唇'],
        voice: { pitch: 9, speed: 0.3, energy: 0.12, pause: 0.1 },
        quote: '我们放弃了一个看起来更完整的方向。',
        summary: '语音能量小幅上升，双唇收紧动作随后出现；数值变化中等，需结合语义理解。',
      },
      {
        start: 168, end: 180, impact: 20, title: '停顿与视线偏移', tags: ['停顿 1.2s', '视线偏移'],
        voice: { pitch: -4, speed: -1.1, energy: -0.06, pause: 1.2 },
        quote: '那次取舍，其实没有人能保证是对的。',
        summary: '约 1.2 秒停顿，同期视线离开镜头约 1.4 秒；是全段最明显的一处节奏变化。',
      },
    ],
  },
];

/* ==========================================================================
   Deterministic helpers
   ========================================================================== */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gauss(t, center, width) {
  const d = t - center;
  return Math.exp(-(d * d) / (2 * width * width));
}

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function std(arr) {
  const m = avg(arr);
  return Math.sqrt(avg(arr.map((v) => (v - m) ** 2)));
}

function quantile(arr, q) {
  const sorted = [...arr].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

/* ==========================================================================
   Mock analysis builder
   ========================================================================== */

export function buildAnalysis(clip, { createdAt = new Date().toISOString(), granularity = 'standard' } = {}) {
  const step = granularity === 'fine' ? 1 : 2;
  const voiceProfile = { ...DEFAULT_VOICE, ...(clip.voice || {}) };
  const events = clip.events.map((e, i) => ({
    ...e,
    id: `ev-${clip.id}-${i + 1}`,
    label: EVENT_TYPES[e.type].label,
    end: e.t + e.dur,
  }));
  const highlights = clip.highlights.map((h, i) => ({
    ...h,
    id: `hl-${clip.id}-${i + 1}`,
    center: (h.start + h.end) / 2,
  }));

  const rnd = seeded(hashString(clip.id));
  const n = Math.floor(clip.duration / step) + 1;
  const pitch = [];
  const speed = [];
  const energy = [];
  const tension = [];

  for (let i = 0; i < n; i += 1) {
    const t = i * step;
    let p = voiceProfile.basePitch
      + 7 * Math.sin(t / 9.5)
      + 4 * Math.sin(t / 3.4 + 1.1)
      + (rnd() - 0.5) * 5;
    let s = voiceProfile.baseSpeed
      + 0.32 * Math.sin(t / 11 + 0.4)
      + (rnd() - 0.5) * 0.22;
    let e = voiceProfile.baseEnergy
      + 0.06 * Math.sin(t / 7.5)
      + (rnd() - 0.5) * 0.05;

    highlights.forEach((h) => {
      const v = h.voice || {};
      p += (v.pitch || 0) * gauss(t, h.center, 10);
      s += (v.speed || 0) * gauss(t, h.center, 11);
      e += (v.energy || 0) * gauss(t, h.center, 11);
    });

    pitch.push(Math.round(clamp(p, 72, 205) * 10) / 10);
    speed.push(Math.round(clamp(s, 1.8, 6.4) * 100) / 100);
    energy.push(Math.round(clamp(e, 0.16, 0.95) * 1000) / 1000);

    let v = (clip.tensionBase || 46)
      + 3.5 * Math.sin(t / 23 + 0.6)
      + (rnd() - 0.5) * 2.5;
    highlights.forEach((h) => {
      v += h.impact * gauss(t, h.center, 11);
    });
    events.forEach((ev) => {
      v += ev.intensity * 3.2 * gauss(t, ev.t + ev.dur / 2, 4);
    });
    tension.push(Math.round(clamp(v, 6, 96)));
  }

  const pauseStep = 6;
  const pauseN = Math.floor(clip.duration / pauseStep) + 1;
  const pauseValues = [];
  for (let i = 0; i < pauseN; i += 1) {
    const t = i * pauseStep;
    let p = 0.28 + 0.12 * Math.sin(t / 13) + rnd() * 0.18;
    highlights.forEach((h) => {
      p += (h.voice?.pause || 0) * gauss(t, h.center, 9);
    });
    pauseValues.push(Math.round(clamp(p, 0.1, 2.4) * 10) / 10);
  }

  const mean = avg(tension);
  const p90 = quantile(tension, 0.9);
  const peak = Math.max(...tension);
  const peakAt = Math.round(tension.indexOf(peak) * step);
  const overall = Math.round(mean * 0.45 + p90 * 0.55);
  const band = bandOf(overall);

  const face = Math.round(clamp(avg(events.map((e) => e.intensity)) * 100, 20, 96));
  const voice = Math.round(clamp(44 + std(pitch) * 2.1 + std(speed) * 10, 20, 96));
  const rhythm = Math.round(clamp(46 + avg(pauseValues) * 9 + std(speed) * 8, 20, 96));

  const highDuration = tension.filter((v) => v >= 70).length * step;

  const segments = clip.segments.map((seg) => {
    const values = [];
    for (let t = seg.start; t < seg.end; t += step) {
      const idx = Math.min(tension.length - 1, Math.round(t / step));
      values.push(tension[idx]);
    }
    return { ...seg, tension: Math.round(avg(values)) };
  });

  highlights.forEach((h) => {
    const values = [];
    for (let t = h.start; t <= h.end; t += step) {
      const idx = Math.min(tension.length - 1, Math.round(t / step));
      values.push(tension[idx]);
    }
    h.localTension = Math.round(avg(values));
  });

  const observations = clip.observations
    ? clip.observations
    : highlights.slice(0, 3).map((h) => ({
        t: h.start,
        text: `${formatTime(h.start)}–${formatTime(h.end)}：${h.tags.join('、')}，该时段局部表达波动为 ${h.localTension}。`,
      }));

  return {
    id: `an-${clip.id}-${Date.now().toString(36)}-${Math.floor(Math.random() * 4096).toString(36)}`,
    clipId: clip.id,
    clipTitle: clip.title,
    guest: clip.guest,
    host: clip.host,
    duration: clip.duration,
    topic: clip.topic,
    createdAt,
    mode: clip.mode || 'sample',
    demo: true,
    granularity,
    overall,
    band,
    stats: {
      mean: Math.round(mean),
      p90: Math.round(p90),
      peak,
      peakAt,
      highDuration,
      highRatio: Math.round((highDuration / clip.duration) * 100),
    },
    dimensions: {
      face: { label: '面部活动', value: face, note: '基于面部标记的出现频次与强度' },
      voice: { label: '语音起伏', value: voice, note: '基于音高与语速的标准差' },
      rhythm: { label: '节奏变化', value: rhythm, note: '基于停顿时长与语速波动' },
    },
    signalIntegrity: clip.integrity || 92,
    segments,
    events,
    highlights,
    voice: {
      step,
      pauseStep,
      pitch,
      speed,
      energy,
      pause: pauseValues,
    },
    tension,
    summary: clip.summary,
    observations,
    caveats: CAVEATS,
  };
}

export function makeUploadClip(name) {
  const safeName = (name || '本地访谈素材').replace(/[<>]/g, '');
  return {
    id: 'upload',
    mode: 'upload',
    eyebrow: '本地上传 · 未上传服务器',
    title: safeName,
    guest: '上传素材',
    host: '未识别',
    duration: 246,
    topic: '本地视频 · 演示分析',
    record: '本地预览 · 4 分 06 秒（演示时长）',
    tensionBase: 44,
    integrity: 88,
    voice: { basePitch: 122, baseSpeed: 4.2, baseEnergy: 0.5 },
    summary:
      '这是对本地素材生成的演示分析。系统未读取视频内容，也没有调用真实模型；下方曲线与标记来自固定 Mock 数据集，仅用于展示时间轴、详情与报告交互。请勿据此对任何人物做判断。',
    observations: [
      { t: 62, text: '演示数据：视线偏移约 1.3 秒，语速同步下降。' },
      { t: 138, text: '演示数据：音高抬升约 12Hz，眉部动作同时出现。' },
      { t: 204, text: '演示数据：检测到约 1.4 秒停顿，为本地片段中最长。' },
    ],
    segments: [
      { start: 0, end: 20, speaker: '说话人 1', role: 'host', label: '开场', caption: '（本地素材未转写，此处为演示字幕）' },
      { start: 20, end: 96, speaker: '说话人 2', role: 'guest', label: '叙述', caption: '（演示字幕）先从这个项目最早的版本说起。' },
      { start: 96, end: 116, speaker: '说话人 1', role: 'host', label: '追问', caption: '（演示字幕）当时最大的限制是什么？' },
      { start: 116, end: 198, speaker: '说话人 2', role: 'guest', label: '展开', caption: '（演示字幕）我们花了很多时间在取舍上。' },
      { start: 198, end: 246, speaker: '说话人 2', role: 'guest', label: '收束', caption: '（演示字幕）现在回看，有些选择仍然成立。' },
    ],
    events: [
      EV(34, 'brow_raise', 0.5, 1.2, '演示标记：眉部抬起约 1.2 秒。'),
      EV(62, 'gaze_shift', 0.57, 1.3, '演示标记：视线离开镜头约 1.3 秒。'),
      EV(88, 'lip_corner_up', 0.46, 1.4, '演示标记：嘴角轻微上扬约 1.4 秒。'),
      EV(112, 'brow_furrow', 0.6, 1.5, '演示标记：眉心收紧约 1.5 秒。'),
      EV(138, 'brow_raise', 0.62, 1.2, '演示标记：眉部抬起与音高变化同时出现。'),
      EV(156, 'lip_press', 0.52, 1.0, '演示标记：双唇收紧约 1.0 秒。'),
      EV(180, 'gaze_shift', 0.54, 1.2, '演示标记：视线短暂偏移约 1.2 秒。'),
      EV(204, 'blink_rate', 0.48, 6, '演示标记：6 秒窗口内眨眼频次上升。'),
      EV(222, 'head_tilt', 0.42, 2.0, '演示标记：头部侧倾约 2.0 秒。'),
    ],
    highlights: [
      {
        start: 60, end: 72, impact: 16, title: '视线偏移与语速下降', tags: ['视线偏移', '语速 ↓'],
        voice: { pitch: -6, speed: -0.9, energy: -0.05, pause: 1.0 },
        quote: '（演示字幕）我们花了很多时间在取舍上。',
        summary: '演示数据：视线偏移约 1.3 秒，语速小幅下降；仅用于展示描述性提示的写法。',
      },
      {
        start: 134, end: 146, impact: 18, title: '音高抬升与挑眉', tags: ['音高 ↑', '挑眉'],
        voice: { pitch: 12, speed: 0.3, energy: 0.1, pause: 0.2 },
        quote: '（演示字幕）当时我们并没有更好的答案。',
        summary: '演示数据：音高抬升约 12Hz，眉部动作同时出现。数值不代表任何心理状态。',
      },
      {
        start: 200, end: 214, impact: 20, title: '停顿与眨眼变化', tags: ['停顿 1.4s', '眨眼 ↑'],
        voice: { pitch: -5, speed: -1.1, energy: -0.08, pause: 1.3 },
        quote: '（演示字幕）现在回看，有些选择仍然成立。',
        summary: '演示数据：约 1.4 秒停顿，眨眼频次在该窗口内上升；仅作节奏描述。',
      },
    ],
  };
}

export function formatTime(seconds, withMs = false) {
  const safe = Math.max(0, Math.round(seconds * 10) / 10);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (!withMs) return base;
  const ms = Math.round((safe % 1) * 10);
  return `${base}.${ms}`;
}

export function getClip(clipId, uploadName) {
  if (clipId === 'upload') return makeUploadClip(uploadName);
  return CLIPS.find((c) => c.id === clipId) || CLIPS[0];
}
