/* ==========================================================================
   模型设置（OpenAI 兼容接口）
   - 配置只保存在浏览器 localStorage，不上传、不写入日志
   - 仅在用户主动点击「生成解说」时调用；失败自动回退本地规则引擎
   ========================================================================== */

const STORAGE_KEY = 'interview-insight.model.v1';

const FORBIDDEN = ['说谎', '撒谎', '可信度', '测谎', '情绪识别', '微表情识别', '真伪'];

export function loadModelConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.endpoint || !parsed?.model) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveModelConfig({ endpoint, model, key }) {
  const config = {
    endpoint: String(endpoint || '').trim(),
    model: String(model || '').trim(),
    key: String(key || '').trim(),
    savedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  return config;
}

export function clearModelConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

export function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function endpointUrl(endpoint) {
  const base = endpoint.replace(/\/+$/, '');
  return /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
}

function hasForbidden(text) {
  return FORBIDDEN.some((word) => text.includes(word));
}

/**
 * 用 OpenAI 兼容接口改写逐段解说（保持条数与时间窗不变）。
 * 失败时抛出错误，由调用方回退本地规则引擎。
 */
export async function requestNarration(config, { context, lines, signal, timeoutMs = 25000 }) {
  if (!config?.endpoint || !config?.model) {
    throw new Error('未配置模型接口');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  const system = [
    '你是一个视频分析工具的中文解说撰稿器。',
    '只根据给定的描述性指标改写解说，每行一条，保持顺序与数量不变。',
    '禁止出现：说谎、撒谎、可信度、测谎、情绪识别、微表情识别、真伪。',
    '不要下判断、不要推测动机、不要使用第二人称。',
    '每条控制在 60 个汉字以内，保留数字与单位。',
    '只输出 JSON 数组，元素为字符串，不要输出其他内容。',
  ].join('\n');

  const user = JSON.stringify({
    title: context.clipTitle,
    duration: context.duration,
    metrics: context.metrics,
    lines: lines.map((line) => ({ start: line.start, end: line.end, text: line.text })),
  });

  try {
    const response = await fetch(endpointUrl(config.endpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.key ? { Authorization: `Bearer ${config.key}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`接口返回 ${response.status}`);
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content || '';
    const match = content.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('模型未返回 JSON 数组');
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed) || parsed.length !== lines.length) {
      throw new Error('模型返回条数与原稿不一致');
    }
    const texts = parsed.map((item) => String(item).trim());
    if (texts.some((text) => !text || hasForbidden(text))) {
      throw new Error('模型文本包含禁用表述或为空');
    }
    return texts;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
