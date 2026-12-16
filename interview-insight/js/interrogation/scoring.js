/* ==========================================================================
   微表情测谎模拟器 · 确定性规则评分（虚构演示）
   --------------------------------------------------------------------------
   重要：这里的 0–100 指数只是规则模拟，不是测谎结果，不代表真实说谎概率。
   四个分项各 0–25，全部由 actions.js / micro.js 真实检出的读数按
   线性或分段映射得到；没有随机数，同一份特征文件永远得到同一组分数。

   分项与映射（每个分项的构成在界面上逐条展示）：
   ① 表情不一致 expr
      = 5 × 微表情数(≤3 个) + 3 × 左右不对称数(≤2 个) + 4 × 抑制型数(≤2 个)，封顶 25
   ② 压力反应 stress
      = 音高抬升(max(0,Δ%)×0.25, ≤8)
      + 音量下降(max(0,−ΔdB)×1.2, ≤6)
      + 语速变化(|Δ%|/40×4, ≤4)
      + 嘴部紧张抬升(max(0,Δ×40), ≤4)
      + 低头倾向(max(0,Δ%)×0.6, ≤3)，封顶 25
   ③ 回避 avoid
      = 视线偏移(max(0,Δ)×120, ≤10)
      + 头部偏离(min(rollDev/12,1)×7, ≤7)
      + 回答前停顿(min(dur/1.2,1)×5, ≤5)
      + 眨眼频率偏离(min(|Δ次/分|/20,1)×3, ≤3)，封顶 25
   ④ 基线偏离 baseline
      = 25 × mean(以下 8 项的归一化值，各项封顶 1)
        |笑容Δ|/0.20、|皱眉Δ|/0.20、|roll SD Δ|/1.5、|音高Δ%|/20、
        |音量ΔdB|/6、|语速Δ%|/30、|嘴部紧张Δ|/0.12、|视线Δ|/0.20
   指数 = ①+②+③+④，四舍五入到整数，范围 0–100。
   等级：0–34 低 / 35–59 中 / 60–100 高；无论落在哪一档，都固定显示「需复核」。
   ========================================================================== */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

export const SUB_SCORES = [
  { key: 'expr', label: '表情不一致', max: 25, note: '由微表情、左右不对称、抑制型表情的数量与强度构成' },
  { key: 'stress', label: '压力反应', max: 25, note: '由音高、音量、语速、嘴部紧张与低头倾向的偏离构成' },
  { key: 'avoid', label: '回避', max: 25, note: '由视线偏移、头部偏离、回答前停顿与眨眼频率偏离构成' },
  { key: 'baseline', label: '基线偏离', max: 25, note: '由 8 个读数相对本段基线的归一化偏离均值构成' },
];

export const LEVELS = [
  { key: 'low', label: '低', min: 0, max: 34, tone: 'low' },
  { key: 'mid', label: '中', min: 35, max: 59, tone: 'mid' },
  { key: 'high', label: '高', min: 60, max: 100, tone: 'high' },
];

export function levelOf(index) {
  return LEVELS.find((level) => index >= level.min && index <= level.max) || LEVELS[2];
}

function part(key, label, value, max, detail) {
  return { key, label, value: round(value, 2), max, detail };
}

export function scoreQuestion(question, metrics, events) {
  const micro = events.filter((e) => e.kind === 'micro').length;
  const asym = events.filter((e) => e.kind === 'asymmetry').length;
  const suppressed = events.filter((e) => e.kind === 'suppressed').length;

  /* ① 表情不一致 */
  const exprMicro = Math.min(micro, 3) * 5;
  const exprAsym = Math.min(asym, 2) * 3;
  const exprSupp = Math.min(suppressed, 2) * 4;
  const expr = Math.min(25, exprMicro + exprAsym + exprSupp);

  /* ② 压力反应 */
  const pitchPart = Math.min(8, Math.max(0, metrics.pitchDeltaPct ?? 0) * 0.25);
  const volumePart = Math.min(6, Math.max(0, -(metrics.volumeDeltaDb ?? 0)) * 1.2);
  const ratePart = Math.min(4, (Math.abs(metrics.rateDeltaPct ?? 0) / 40) * 4);
  const mouthPart = Math.min(4, Math.max(0, metrics.mouthTensionDelta) * 40);
  const headPart = Math.min(3, Math.max(0, metrics.headDown ?? 0) * 0.6);
  const stress = Math.min(25, pitchPart + volumePart + ratePart + mouthPart + headPart);

  /* ③ 回避 */
  const gazePart = Math.min(10, Math.max(0, metrics.gazeDelta) * 120);
  const rollPart = Math.min(7, (metrics.rollDeviation / 12) * 7);
  const pausePart = metrics.pause ? Math.min(5, (metrics.pause.dur / 1.2) * 5) : 0;
  const blinkPart = Math.min(3, (Math.abs(metrics.blinkRateDelta ?? 0) / 20) * 3);
  const avoid = Math.min(25, gazePart + rollPart + pausePart + blinkPart);

  /* ④ 基线偏离 */
  const norms = [
    { label: '笑容均值', value: Math.abs(metrics.smileDelta) / 0.20, reading: `Δ ${round(metrics.smileDelta, 3)}` },
    { label: '皱眉均值', value: Math.abs(metrics.browFurrowDelta) / 0.20, reading: `Δ ${round(metrics.browFurrowDelta, 3)}` },
    { label: '头部 roll 标准差', value: Math.abs(metrics.rollStdDelta) / 1.5, reading: `Δ ${round(metrics.rollStdDelta, 2)}°` },
    { label: '音高中位数', value: Math.abs(metrics.pitchDeltaPct ?? 0) / 20, reading: `${metrics.pitchDeltaPct >= 0 ? '+' : ''}${metrics.pitchDeltaPct ?? 0}%` },
    { label: '音量中位数', value: Math.abs(metrics.volumeDeltaDb ?? 0) / 6, reading: `${metrics.volumeDeltaDb >= 0 ? '+' : ''}${metrics.volumeDeltaDb ?? 0} dB` },
    { label: '语速中位数', value: Math.abs(metrics.rateDeltaPct ?? 0) / 30, reading: `${metrics.rateDeltaPct >= 0 ? '+' : ''}${metrics.rateDeltaPct ?? 0}%` },
    { label: '嘴部紧张均值', value: Math.abs(metrics.mouthTensionDelta) / 0.12, reading: `Δ ${round(metrics.mouthTensionDelta, 3)}` },
    { label: '视线偏移均值', value: Math.abs(metrics.gazeDelta) / 0.20, reading: `Δ ${round(metrics.gazeDelta, 3)}` },
  ].map((item) => ({ ...item, value: clamp(item.value, 0, 1) }));
  const baseline = Math.min(25, (norms.reduce((sum, item) => sum + item.value, 0) / norms.length) * 25);

  const parts = [
    part('expr', '表情不一致', expr, 25, `微表情 ${micro} 个 · 不对称 ${asym} 个 · 抑制型 ${suppressed} 个`),
    part('stress', '压力反应', stress, 25, `音高 ${metrics.pitchDeltaPct ?? 0}% · 音量 ${metrics.volumeDeltaDb ?? 0} dB · 语速 ${metrics.rateDeltaPct ?? 0}%`),
    part('avoid', '回避', avoid, 25, `视线 Δ${round(metrics.gazeDelta, 3)} · 头部偏离 ${metrics.rollDeviation}°${metrics.pause ? ` · 停顿 ${metrics.pause.dur}s` : ''}`),
    part('baseline', '基线偏离', baseline, 25, `8 项归一化偏离均值 ${round(norms.reduce((sum, item) => sum + item.value, 0) / norms.length, 2)}`),
  ];

  const index = Math.round(clamp(expr + stress + avoid + baseline, 0, 100));
  const level = levelOf(index);

  const detailParts = [
    {
      key: 'expr', value: expr, max: 25,
      items: [
        { label: '微表情', count: micro, points: round(exprMicro, 1) },
        { label: '左右不对称', count: asym, points: round(exprAsym, 1) },
        { label: '抑制型表情', count: suppressed, points: round(exprSupp, 1) },
      ],
    },
    {
      key: 'stress', value: stress, max: 25,
      items: [
        { label: '音高抬升', count: `${metrics.pitchDeltaPct ?? 0}%`, points: round(pitchPart, 1) },
        { label: '音量下降', count: `${metrics.volumeDeltaDb ?? 0} dB`, points: round(volumePart, 1) },
        { label: '语速变化', count: `${metrics.rateDeltaPct ?? 0}%`, points: round(ratePart, 1) },
        { label: '嘴部紧张', count: `Δ${round(metrics.mouthTensionDelta, 3)}`, points: round(mouthPart, 1) },
        { label: '低头倾向', count: `${metrics.headDown ?? 0}%`, points: round(headPart, 1) },
      ],
    },
    {
      key: 'avoid', value: avoid, max: 25,
      items: [
        { label: '视线偏移', count: `Δ${round(metrics.gazeDelta, 3)}`, points: round(gazePart, 1) },
        { label: '头部偏离', count: `${metrics.rollDeviation}°`, points: round(rollPart, 1) },
        { label: '回答前停顿', count: metrics.pause ? `${metrics.pause.dur}s` : '未检出', points: round(pausePart, 1) },
        { label: '眨眼频率偏离', count: `${metrics.blinkRateDelta} 次/分`, points: round(blinkPart, 1) },
      ],
    },
    { key: 'baseline', value: baseline, max: 25, items: norms.map((n) => ({ label: n.label, count: n.reading, points: round(n.value * (25 / norms.length), 2) })) },
  ];

  const explanation = buildExplanation(question, metrics, events, index, level);

  return {
    questionId: question.id,
    index,
    level,
    needsReview: true,
    parts,
    detailParts,
    counts: { micro, asym, suppressed },
    explanation,
  };
}

function buildExplanation(question, metrics, events, index, level) {
  const lines = [];
  const window = `${question.answerStart.toFixed(1)}–${question.answerEnd.toFixed(1)}s`;
  const countText = `微表情 ${events.filter((e) => e.kind === 'micro').length} 个、左右不对称 ${events.filter((e) => e.kind === 'asymmetry').length} 个、抑制型 ${events.filter((e) => e.kind === 'suppressed').length} 个`;
  lines.push(`${question.id} 回答段（${window}）检出${countText}；这些是画面 blendshape 的读数，只描述可见动作。`);
  const pitchText = metrics.pitchDeltaPct === null
    ? '音高基线不可用'
    : `基频中位数 ${metrics.pitch} Hz，比基线 ${metrics.pitchDeltaPct >= 0 ? '高' : '低'} ${Math.abs(metrics.pitchDeltaPct)}%`;
  const volumeText = metrics.volumeDeltaDb === null
    ? '音量基线不可用'
    : `音量中位数 ${metrics.volume} dBFS，比基线${metrics.volumeDeltaDb >= 0 ? '高' : '低'} ${Math.abs(metrics.volumeDeltaDb)} dB`;
  const gazeText = `视线侧向偏移均值 ${metrics.gazeLateral}，头部 roll 最大偏离 ${metrics.rollDeviation}°`;
  lines.push(`${pitchText}；${volumeText}；${gazeText}。`);
  lines.push(`按固定规则折算：模拟指数 ${index}（${level.label}）。指数由四项真实读数映射而来，仅用于演示呈现方式，需人工复核，不代表真实说谎概率。`);
  return lines;
}

export function aggregate(scores) {
  if (!scores.length) {
    return {
      index: 0,
      level: levelOf(0),
      needsReview: true,
      parts: SUB_SCORES.map((sub) => part(sub.key, sub.label, 0, 25, '无数据')),
      detailParts: [],
      explanation: [],
    };
  }
  const mean = (key) => scores.reduce((sum, score) => sum + (score.parts.find((p) => p.key === key)?.value || 0), 0) / scores.length;
  const parts = SUB_SCORES.map((sub) => part(sub.key, sub.label, mean(sub.key), sub.max, `5 问等权平均`));
  const index = Math.round(clamp(parts.reduce((sum, p) => sum + p.value, 0), 0, 100));
  const level = levelOf(index);
  return {
    index,
    level,
    needsReview: true,
    parts,
    detailParts: [],
    explanation: [
      `综合模拟指数由 5 个问题等权平均：${scores.map((s) => `${s.questionId} ${s.index}`).join(' / ')}。`,
      `四个分项为 5 问均值；等级 ${level.label}，固定标注「需复核」。`,
      '该指数只用于演示规则如何把读数折算成分数，不代表真实说谎概率，也不构成对任何人的判断。',
    ],
  };
}

export function levelTone(index) {
  return levelOf(index).tone;
}
