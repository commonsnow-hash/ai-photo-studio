/* ==========================================================================
   模型设置页：本地保存 + 连通性测试（密钥不出本机）
   ========================================================================== */

import { mountChrome, showToast } from './common.js';
import {
  loadModelConfig, saveModelConfig, clearModelConfig, requestNarration,
} from './insight/model.js';

mountChrome('workspace');

const $ = (id) => document.getElementById(id);
const config = loadModelConfig();

if (config) {
  $('endpointInput').value = config.endpoint || '';
  $('modelInput').value = config.model || '';
  $('keyInput').value = config.key || '';
  $('statusText').textContent = '已配置';
  $('statusBox').textContent = `当前配置：${config.model} · ${config.endpoint}。密钥仅保存在本机 localStorage。`;
} else {
  $('statusText').textContent = '未配置';
}

$('saveBtn').addEventListener('click', () => {
  const endpoint = $('endpointInput').value.trim();
  const model = $('modelInput').value.trim();
  const key = $('keyInput').value.trim();
  if (!endpoint || !model) {
    showToast('请至少填写 Endpoint 与 Model。', 'warning');
    return;
  }
  saveModelConfig({ endpoint, model, key });
  $('statusText').textContent = '已配置';
  $('statusBox').textContent = `已保存：${model} · ${endpoint}。密钥仅保存在本机 localStorage，不会写入日志。`;
  showToast('模型配置已保存到本机', 'success');
});

$('clearBtn').addEventListener('click', () => {
  clearModelConfig();
  $('endpointInput').value = '';
  $('modelInput').value = '';
  $('keyInput').value = '';
  $('statusText').textContent = '未配置';
  $('statusBox').textContent = '已清除配置，解说将使用本地规则引擎生成。';
  showToast('已清除模型配置', 'success');
});

$('testBtn').addEventListener('click', async () => {
  const endpoint = $('endpointInput').value.trim();
  const model = $('modelInput').value.trim();
  const key = $('keyInput').value.trim();
  if (!endpoint || !model) {
    showToast('请先填写 Endpoint 与 Model。', 'warning');
    return;
  }
  $('testBtn').disabled = true;
  $('statusText').textContent = '测试中';
  const started = performance.now();
  try {
    const texts = await requestNarration(
      { endpoint, model, key },
      {
        context: { clipTitle: '连接测试', duration: 3, metrics: { note: 'connectivity-check' } },
        lines: [{ start: 0, end: 3, text: '连接测试：本条仅用于验证接口可用性。' }],
        timeoutMs: 20000,
      },
    );
    $('statusText').textContent = '连接可用';
    $('statusBox').textContent = `接口可用：${model} 返回 1 条文本，耗时 ${Math.round(performance.now() - started)} ms。文案：${texts[0]}`;
    showToast('接口连接成功', 'success');
  } catch (error) {
    $('statusText').textContent = '连接失败';
    $('statusBox').textContent = `接口调用失败：${error.message}。可继续使用本地规则引擎生成解说。`;
    showToast('接口调用失败，已保留本地规则引擎', 'warning');
  } finally {
    $('testBtn').disabled = false;
  }
});
