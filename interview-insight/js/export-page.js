/* ==========================================================================
   导出成片页
   合成 1920×1080 / 30fps 成片（原生 MediaRecorder），
   失败或不支持时降级为分镜帧 PNG 包 + 解说稿 Markdown。
   ========================================================================== */

import { getClip, buildSampleAnalysis } from './data.js';
import { mountChrome, showToast, escapeHtml } from './common.js';
import { loadSettings } from './store.js';
import { createComposer, detectRecordingSupport, FILM } from './export/composer.js';
import { buildNarration, narrationMarkdown, formatCs, narrationTokens } from './export/narration.js';
import { recordFilm } from './export/recorder.js';
import { buildZip } from './export/zip.js';
import {
  readSubtitleFile, loadTranscript, saveTranscript, clearTranscript, createRecognizer,
} from './subtitles.js';

mountChrome('workspace');

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const requested = params.get('clip');
const clip = getClip(requested) || getClip('sample-studio-01');
const settings = loadSettings();

const video = $('exportVideo');
const canvas = $('filmCanvas');

let analysis = null;
let narration = null;
let composer = null;
let support = null;
let objectUrl = null;
let recording = false;
let abortController = null;
let previewing = false;
let previewRaf = 0;
let filmUrl = null;
let lastFileName = '';
let transcript = null;
let recognizer = null;

$('backLink').href = `analysis.html?clip=${encodeURIComponent(clip.id)}&view=result`;
$('exportSub').innerHTML = `<span>${escapeHtml(clip.title)}</span><span class="dot" aria-hidden="true"></span><span>1920×1080 · 30fps</span>`;

boot().catch((error) => {
  setStatus('初始化失败');
  showError(`导出页初始化失败：${error.message}`);
  console.error(error);
});

async function boot() {
  support = detectRecordingSupport();
  renderSupport(support);

  analysis = await buildSampleAnalysis(clip, { granularity: settings.granularity || "standard" });
  narration = await buildNarration(analysis);
  renderNarration(narration);

  transcript = loadTranscript(clip.id);
  composer = createComposer({
    canvas,
    video,
    analysis,
    clip,
    narration,
    options: { rail: true, subtitles: true, transcript },
  });
  renderSubtitleStatus();

  const range = $('previewRange');
  range.max = String(analysis.duration);
  range.value = '0';

  await loadVideo(clip.video);
  composer.draw(0);
  updatePreviewTime(0);
  setStatus('就绪');
  $('previewTime').textContent = `${formatCs(0)} / ${formatCs(analysis.duration)}`;

  bindEvents();
  $('exportStart').disabled = !support.ok;
  if (!support.ok) {
    $('fallbackBlock').hidden = false;
    $('fallbackReason').textContent = `${support.reason} 可以改用降级路线：导出关键帧 PNG 与解说稿 Markdown。`;
  }
}

function renderSupport(info) {
  const tag = $('formatTag');
  if (info.ok) {
    tag.textContent = info.mp4 ? 'MP4 · H.264' : 'WebM · VP9';
    if (!info.mp4) {
      const notice = $('supportNotice');
      notice.hidden = false;
      notice.className = 'export-notice is-warn';
      notice.innerHTML = '<strong>当前浏览器不支持 MP4 录制，将导出 WebM。</strong> 目标格式为 WebM（VP9 + Opus），可在剪辑软件中转码；画面与音轨规格不变。';
    }
    return;
  }
  tag.textContent = '不可录制';
  const notice = $('supportNotice');
  notice.hidden = false;
  notice.className = 'export-notice is-warn';
  notice.innerHTML = `<strong>当前浏览器无法直接录制成片。</strong> ${escapeHtml(info.reason)} 已启用分镜帧 PNG + 解说稿 Markdown 的降级导出。`;
}

async function loadVideo(url) {
  const blob = await fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  const src = blob ? URL.createObjectURL(blob) : url;
  if (blob) objectUrl = src;
  await new Promise((resolve) => {
    const done = () => resolve();
    video.addEventListener('loadedmetadata', done, { once: true });
    video.addEventListener('error', done, { once: true });
    window.setTimeout(done, 6000);
    video.src = src;
    video.load();
  });
  if (!video.duration || Number.isNaN(video.duration)) {
    throw new Error('样片视频加载失败，请检查 assets/ 下的样片文件是否完整。');
  }
}

function renderNarration(data) {
  $('narrationTag').textContent = data.providerLabel || (data.modelUsed ? `模型生成 · ${data.provider.replace(/^model:/, '')}` : '本地规则生成 · 无 TTS');
  $('narrationList').innerHTML = data.lines.map((line) => {
    const text = narrationTokens(line)
      .map((token) => (token.em ? `<em>${escapeHtml(token.text)}</em>` : escapeHtml(token.text)))
      .join('');
    return `<li class="narration-item">
      <span class="narration-time">${formatCs(line.start)}</span>
      <span class="narration-text">${text}</span>
    </li>`;
  }).join('');
}

function bindEvents() {
  document.querySelectorAll('input[name="layout"]').forEach((input) => {
    input.addEventListener('change', () => {
      composer.setOptions({ rail: input.value === 'rail' });
      redraw();
    });
  });

  $('subtitleToggle').addEventListener('change', (event) => {
    composer.setOptions({ subtitles: event.target.checked });
    redraw();
  });

  $('previewPlay').addEventListener('click', togglePreview);
  $('previewRange').addEventListener('input', (event) => {
    if (previewing) stopPreview();
    const t = Number(event.target.value);
    video.currentTime = Math.min(t, analysis.duration - 0.05);
    composer.draw(t);
    updatePreviewTime(t);
  });

  video.addEventListener('ended', stopPreview);
  video.addEventListener('seeked', () => {
    if (!previewing && !recording) composer.draw(video.currentTime);
  });
  video.addEventListener('loadeddata', () => {
    if (!recording) composer.draw(Number($('previewRange').value) || 0);
  });

  $('exportStart').addEventListener('click', startExport);
  $('exportCancel').addEventListener('click', () => {
    abortController?.abort();
  });
  $('exportAgain').addEventListener('click', () => {
    $('exportResult').hidden = true;
    $('exportStart').hidden = false;
    $('exportStart').disabled = false;
    $('exportError').hidden = true;
    composer.draw(0);
    updatePreviewTime(0);
  });
  $('fallbackBtn').addEventListener('click', exportStoryboard);

  // 字幕轨
  $('importSubtitleBtn').addEventListener('click', () => $('subtitleFile').click());
  $('subtitleFile').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const cues = await readSubtitleFile(file);
      if (!cues.length) {
        showToast('未解析到字幕条目，请检查文件格式。', 'warning');
        return;
      }
      transcript = { source: 'file', name: file.name, cues };
      saveTranscript(clip.id, transcript);
      composer.setOptions({ transcript });
      renderSubtitleStatus();
      redraw();
      showToast(`已导入 ${cues.length} 条字幕`, 'success');
    } catch (error) {
      showToast(`导入失败：${error.message}`, 'warning');
    } finally {
      event.target.value = '';
    }
  });
  $('clearSubtitleBtn').addEventListener('click', () => {
    clearTranscript(clip.id);
    transcript = null;
    composer.setOptions({ transcript: null });
    renderSubtitleStatus();
    redraw();
  });
  $('speechBtn').addEventListener('click', toggleSpeech);
}

function renderSubtitleStatus() {
  const tag = $('subtitleTag');
  const box = $('subtitleStatus');
  if (!tag || !box) return;
  if (transcript?.cues?.length) {
    tag.textContent = transcript.source === 'speech' ? '语音识别' : '导入字幕';
    box.textContent = `已载入 ${transcript.cues.length} 条字幕${transcript.name ? `（${transcript.name}）` : ''}，预览与成片使用这条真实字幕轨。`;
    return;
  }
  if (analysis.script) {
    tag.textContent = '合成脚本';
    box.textContent = '当前使用合成样片的脚本原话，画面标注为「合成脚本」；导入 SRT/VTT 后可替换为真实字幕，未提供时显示「未提供转写」。';
    return;
  }
  tag.textContent = '未提供转写';
  box.textContent = '未提供转写：本素材没有字幕来源，画面原话轨显示「未提供转写」而不是编造台词。';
}

async function toggleSpeech() {
  if (recognizer) {
    const cues = recognizer.stop();
    recognizer = null;
    $('speechBtn').textContent = '浏览器转写';
    stopPreview();
    $('speechNote').hidden = true;
    if (cues.length) {
      transcript = { source: 'speech', name: '浏览器语音识别', cues };
      saveTranscript(clip.id, transcript);
      composer.setOptions({ transcript });
      renderSubtitleStatus();
      redraw();
      showToast(`转写完成：${cues.length} 条`, 'success');
    } else {
      showToast('未获得识别结果（需麦克风权限与网络）。', 'warning');
    }
    return;
  }
  const instance = createRecognizer({
    lang: 'zh-CN',
    onError: (code) => showToast(`语音识别不可用：${code}`, 'warning'),
  });
  if (!instance) {
    $('speechNote').hidden = false;
    $('speechNote').textContent = '当前浏览器不支持 SpeechRecognition；可改用导入 SRT/VTT。';
    return;
  }
  recognizer = instance;
  $('speechBtn').textContent = '停止转写';
  $('speechNote').hidden = false;
  $('speechNote').textContent = '转写使用浏览器语音识别：需要麦克风权限与网络，识别的是本机麦克风采集到的声音（请外放样片原声），不保证准确率。';
  try {
    instance.start();
    video.muted = false;
    video.currentTime = 0;
    await video.play();
  } catch (error) {
    showToast(`无法开始转写：${error.message}`, 'warning');
  }
}

function redraw() {
  composer.draw(previewing ? video.currentTime : Number($('previewRange').value) || 0);
}

function togglePreview() {
  if (previewing) {
    stopPreview();
    return;
  }
  const start = Number($('previewRange').value) || 0;
  previewing = true;
  $('previewPlay').innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 5v14"/><path d="M16 5v14"/></svg>';
  $('previewPlay').setAttribute('aria-label', '暂停预览');
  video.muted = true;
  video.currentTime = start >= analysis.duration - 0.1 ? 0 : start;
  video.play().catch(() => stopPreview());
  const tick = () => {
    if (!previewing) return;
    const t = Math.min(analysis.duration, video.currentTime);
    composer.draw(t);
    $('previewRange').value = String(t);
    updatePreviewTime(t);
    previewRaf = requestAnimationFrame(tick);
  };
  tick();
}

function stopPreview() {
  previewing = false;
  cancelAnimationFrame(previewRaf);
  video.pause();
  $('previewPlay').innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m7 4 13 8-13 8V4z"/></svg>';
  $('previewPlay').setAttribute('aria-label', '播放预览');
}

function updatePreviewTime(t) {
  $('previewTime').textContent = `${formatCs(t)} / ${formatCs(analysis.duration)}`;
}

function setStatus(text) {
  $('statusText').textContent = text;
}

function showError(message) {
  const box = $('exportError');
  box.hidden = false;
  box.innerHTML = `<strong>导出未完成。</strong> ${escapeHtml(message)}`;
}

function setLocked(locked) {
  recording = locked;
  document.querySelectorAll('input[name="layout"]').forEach((input) => { input.disabled = locked; });
  $('subtitleToggle').disabled = locked;
  $('exportStart').disabled = locked;
  $('previewPlay').disabled = locked;
  $('fallbackBtn').disabled = locked;
}

/* ==========================================================================
   录制
   ========================================================================== */

async function startExport() {
  if (recording) return;
  stopPreview();
  $('exportError').hidden = true;
  $('exportResult').hidden = true;
  $('exportStart').hidden = true;
  $('exportProgress').hidden = false;
  $('progressFill').style.width = '0%';
  $('progressBar').setAttribute('aria-valuenow', '0');
  $('progressText').textContent = '准备录制…';
  setStatus('录制中');
  setLocked(true);

  abortController = new AbortController();
  const startedAt = Date.now();

  try {
    const result = await recordFilm({
      canvas,
      video,
      composer,
      closingSec: FILM.closing,
      signal: abortController.signal,
      onProgress: ({ percent, stage }) => {
        $('progressFill').style.width = `${percent}%`;
        $('progressBar').setAttribute('aria-valuenow', String(percent));
        $('progressText').textContent = `${stage} · ${percent}%`;
      },
    });

    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const layout = composer.getOptions().rail ? 'rail' : 'stage';
    lastFileName = `interview-insight-${clip.id}-${layout}-${stamp}.${result.format}`;
    if (filmUrl) URL.revokeObjectURL(filmUrl);
    filmUrl = URL.createObjectURL(result.blob);

    const resultVideo = $('resultVideo');
    resultVideo.src = filmUrl;
    const download = $('downloadFilm');
    download.href = filmUrl;
    download.download = lastFileName;
    download.textContent = `下载成片（${result.format.toUpperCase()}）`;

    const sizeMB = (result.blob.size / (1024 * 1024)).toFixed(1);
    const mime = result.mime || '';
    const audioCodec = /opus/i.test(mime) ? 'Opus' : (/mp4a/i.test(mime) ? 'AAC' : '未知');
    const videoCodec = /vp9/i.test(mime) ? 'VP9' : (/vp8/i.test(mime) ? 'VP8' : 'H.264');
    const formatLabel = result.format === 'mp4'
      ? `MP4 · ${videoCodec} + ${audioCodec} 音轨`
      : `WebM · ${videoCodec} + ${audioCodec} 音轨`;
    const compatNote = result.format === 'mp4' && audioCodec === 'Opus'
      ? ['兼容', 'MP4 容器内为 Opus 音轨（Chrome 原生录制限制）；Safari / QuickTime 可能无法播放声音，可在剪辑软件转码为 AAC。']
      : null;
    $('resultMeta').innerHTML = [
      ['文件', escapeHtml(lastFileName)],
      ['格式', escapeHtml(formatLabel)],
      ['画面', '1920×1080 · 30fps'],
      ['时长', `${result.total.toFixed(1)} 秒（片段 ${result.duration.toFixed(1)}s + 免责页 ${FILM.closing}s）`],
      ['音轨', result.hasAudio ? `样片原声（${audioCodec} 128kbps）` : '未附加音轨'],
      ['大小', `${sizeMB} MB`],
      ['耗时', `${((Date.now() - startedAt) / 1000).toFixed(1)} 秒`],
      ...(compatNote ? [compatNote] : []),
    ].map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');
    if (compatNote) {
      window.setTimeout(() => {
        const rows = $('resultMeta').querySelectorAll('div');
        const last = rows[rows.length - 1];
        if (last) last.style.color = 'var(--text-tertiary)';
      }, 0);
    }

    $('exportProgress').hidden = true;
    $('exportResult').hidden = false;
    composer.draw(Number($('previewRange').value) || 0);
    $('exportStart').hidden = false;
    $('exportStart').disabled = false;
    setStatus('导出完成');
    showToast(`成片已生成：${result.format.toUpperCase()}`, 'success');
    if (!result.hasAudio) showError('成片未包含音轨，请尝试使用 Chrome / Edge 重新导出。');
  } catch (error) {
    if (error?.name === 'AbortError') {
      $('progressText').textContent = '已取消';
      setStatus('已取消');
      window.setTimeout(() => { $('exportProgress').hidden = true; }, 600);
      if (support.ok) $('exportStart').disabled = false;
      $('exportStart').hidden = false;
      return;
    }
    $('exportProgress').hidden = true;
    setStatus('导出失败');
    showError(`${error.message} 可尝试重新导出，或使用下方分镜包降级导出。`);
    $('fallbackBlock').hidden = false;
    $('fallbackReason').textContent = '录制失败时会自动提供降级路线：导出关键帧 PNG 与解说稿 Markdown。';
    $('exportStart').hidden = false;
    if (support.ok) $('exportStart').disabled = false;
  } finally {
    setLocked(false);
    abortController = null;
  }
}

/* ==========================================================================
   降级：分镜帧 PNG + 解说稿 Markdown
   ========================================================================== */

async function exportStoryboard() {
  if (recording) return;
  stopPreview();
  setLocked(true);
  $('exportError').hidden = true;
  $('exportProgress').hidden = false;
  $('progressFill').style.width = '0%';
  $('progressText').textContent = '渲染分镜帧…';
  setStatus('生成分镜包');

  try {
    const frames = [];
    const times = [0];
    (analysis.highlights || []).forEach((h) => times.push(Math.min(analysis.duration - 0.1, h.center)));
    for (let i = 1; i <= 4; i += 1) times.push((analysis.duration * i) / 5);
    const unique = [...new Set(times.map((t) => Math.max(0, Math.min(analysis.duration - 0.1, Math.round(t * 100) / 100))))].sort((a, b) => a - b);

    for (let i = 0; i < unique.length; i += 1) {
      const t = unique[i];
      // eslint-disable-next-line no-await-in-loop
      await seekTo(t);
      composer.draw(t);
      // eslint-disable-next-line no-await-in-loop
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        frames.push({
          name: `frames/${String(i + 1).padStart(2, '0')}-${formatCs(t).replace(':', 'm')}s.png`,
          data: new Uint8Array(await blob.arrayBuffer()),
        });
      }
      const percent = Math.round(((i + 1) / (unique.length + 1)) * 100);
      $('progressFill').style.width = `${percent}%`;
      $('progressText').textContent = `渲染分镜帧 ${i + 1}/${unique.length} · ${percent}%`;
    }

    // 片尾免责页
    composer.draw(analysis.duration, { closing: true });
    const closingBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (closingBlob) {
      frames.push({ name: 'frames/99-closing.png', data: new Uint8Array(await closingBlob.arrayBuffer()) });
    }

    const markdown = narrationMarkdown(narration, {
      title: `${clip.title}（${clip.id}）`,
      duration: analysis.duration,
      synthetic: analysis.synthetic,
    });
    const reason = support.ok ? '录制失败后选择降级导出' : support.reason;
    const readme = [
      '访谈表达节奏观察 · 分镜包（降级导出）',
      '',
      `片名：${clip.title}`,
      `时长：${analysis.duration.toFixed(1)} 秒 + 3 秒免责页`,
      `规格：1920×1080 · ${unique.length + 1} 张关键帧 PNG（无音轨）`,
      '',
      `降级原因：${reason}`,
      '',
      '说明：本包不含视频与音频，仅含关键帧与解说稿；如需成片请在支持 MediaRecorder 的',
      'Chromium 浏览器中重新导出，或把 frames/ 序列与样片原声导入剪辑软件合成。',
      '',
      '技术演示，不构成事实判断。',
    ].join('\n');

    const zip = buildZip([
      ...frames,
      { name: 'narration.md', data: new TextEncoder().encode(markdown) },
      { name: 'README.txt', data: new TextEncoder().encode(readme) },
    ]);

    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    lastFileName = `interview-insight-${clip.id}-storyboard-${stamp}.zip`;
    const url = URL.createObjectURL(zip);
    const link = document.createElement('a');
    link.href = url;
    link.download = lastFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);

    $('progressFill').style.width = '100%';
    $('progressText').textContent = `分镜包已生成：${frames.length} 张 PNG + 解说稿`;
    setStatus('分镜包已生成');
    showToast('分镜包已开始下载', 'success');
    window.setTimeout(() => { $('exportProgress').hidden = true; }, 1600);
  } catch (error) {
    $('exportProgress').hidden = true;
    setStatus('降级导出失败');
    showError(`分镜包生成失败：${error.message}`);
  } finally {
    setLocked(false);
  }
}

function seekTo(t) {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - t) < 0.02 && video.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = t;
    window.setTimeout(done, 1500);
  });
}

window.addEventListener('beforeunload', (event) => {
  if (recording) {
    event.preventDefault();
    event.returnValue = '正在导出成片，离开会中断录制。';
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
});
