/**
 * AI Photo Studio - Workflow Engine Module (Enhanced)
 * 批量工作流引擎模块：P0-P6 七阶段流水线、批量处理、进度追踪、结果管理
 */

const WorkflowEngine = (() => {

  const STAGES = [
    { id: 'scan', name: '扫描解码', shortName: 'P0', description: '扫描文件夹、RAW解码', weight: 0.05 },
    { id: 'cull', name: '智能选片', shortName: 'P1', description: 'AI自动选片过滤', weight: 0.15 },
    { id: 'arena', name: '照片去重', shortName: 'P2', description: '相似照片去重筛选', weight: 0.12 },
    { id: 'decode', name: '高清解码', shortName: 'P3', description: '全分辨率RAW解码', weight: 0.08 },
    { id: 'retouch', name: '照片精修', shortName: 'P4', description: '11步AI精修管线', weight: 0.25 },
    { id: 'color', name: 'AI调色', shortName: 'P5', description: '颜色转移、风格匹配', weight: 0.20 },
    { id: 'render', name: '渲染输出', shortName: 'P6', description: '格式转换、导出', weight: 0.15 }
  ];

  const ENGINE_STATES = {
    IDLE: 'IDLE',
    RUNNING: 'RUNNING',
    PAUSED: 'PAUSED',
    COMPLETED: 'COMPLETED',
    ERROR: 'ERROR',
    CANCELLED: 'CANCELLED'
  };

  const defaultConfig = {
    selectRatio: 0.7,
    preset: 'wedding',
    enableArena: true,
    enableRetouch: true,
    enableColor: true,
    retouchPreset: 'natural',
    colorPreset: 'auto'
  };

  let config = { ...defaultConfig };
  let engineState = ENGINE_STATES.IDLE;
  let stages = {};
  let stats = { total: 0, success: 0, failed: 0, skipped: 0 };
  let images = {
    all: [],
    selected: [],
    winners: [],
    decoded: [],
    retouched: [],
    colorGraded: [],
    final: []
  };
  let failures = [];
  let currentStageId = null;
  let currentImageIndex = 0;
  let overallProgress = 0;
  let startTime = null;
  let elapsedTime = 0;

  let callbacks = {
    onProgress: null,
    onStageChange: null,
    onComplete: null,
    onError: null
  };

  // =====================
  // 初始化
  // =====================
  function initStages() {
    stages = {};
    STAGES.forEach(stage => {
      stages[stage.id] = {
        id: stage.id,
        name: stage.name,
        shortName: stage.shortName,
        status: 'waiting',
        progress: 0,
        elapsed: 0,
        itemsTotal: 0,
        itemsDone: 0,
        itemsFailed: 0
      };
    });
  }

  // =====================
  // 公开 API
  // =====================
  function getStages() {
    return STAGES.map(stage => ({
      ...stage,
      ...stages[stage.id]
    }));
  }

  function getStage(stageId) {
    return stages[stageId] || null;
  }

  function getConfig() {
    return { ...config };
  }

  function setConfig(newConfig) {
    config = { ...config, ...newConfig };
    return { ...config };
  }

  function getStats() {
    return { ...stats };
  }

  function getImages(category = 'all') {
    return images[category] ? [...images[category]] : [];
  }

  function getFailures() {
    return [...failures];
  }

  function getState() {
    return {
      engineState,
      currentStageId,
      currentImageIndex,
      overallProgress,
      elapsed: startTime ? (Date.now() - startTime) / 1000 : elapsedTime
    };
  }

  function getCurrentStage() {
    return currentStageId ? STAGES.find(s => s.id === currentStageId) : null;
  }

  function calculateOverallProgress() {
    let totalWeight = 0;
    let completedWeight = 0;

    STAGES.forEach(stage => {
      const stageState = stages[stage.id];
      totalWeight += stage.weight;

      if (stageState.status === 'completed') {
        completedWeight += stage.weight;
      } else if (stageState.status === 'running') {
        completedWeight += stage.weight * (stageState.progress / 100);
      }
    });

    return totalWeight > 0 ? (completedWeight / totalWeight) * 100 : 0;
  }

  // =====================
  // 回调设置
  // =====================
  function onProgress(callback) {
    callbacks.onProgress = callback;
  }

  function onStageChange(callback) {
    callbacks.onStageChange = callback;
  }

  function onComplete(callback) {
    callbacks.onComplete = callback;
  }

  function onError(callback) {
    callbacks.onError = callback;
  }

  // =====================
  // 阶段控制
  // =====================
  function updateStageProgress(stageId, progress, itemsDone = null) {
    if (!stages[stageId]) return;

    stages[stageId].progress = Math.min(100, Math.max(0, progress));
    if (itemsDone !== null) {
      stages[stageId].itemsDone = itemsDone;
    }

    overallProgress = calculateOverallProgress();

    if (callbacks.onProgress) {
      callbacks.onProgress({
        stage: stageId,
        stageProgress: stages[stageId].progress,
        overallProgress,
        currentImageIndex: stages[stageId].itemsDone,
        totalImages: stages[stageId].itemsTotal,
        stats: { ...stats }
      });
    }
  }

  function startStage(stageId, totalItems) {
    currentStageId = stageId;
    const stage = stages[stageId];
    stage.status = 'running';
    stage.progress = 0;
    stage.itemsTotal = totalItems;
    stage.itemsDone = 0;
    stage.itemsFailed = 0;
    stage.startTime = Date.now();

    if (callbacks.onStageChange) {
      callbacks.onStageChange(stageId, 'start', STAGES.find(s => s.id === stageId));
    }

    updateStageProgress(stageId, 0, 0);
  }

  function completeStage(stageId, successItems, failedItems) {
    const stage = stages[stageId];
    if (!stage) return;

    stage.status = 'completed';
    stage.progress = 100;
    stage.itemsDone = successItems;
    stage.itemsFailed = failedItems;
    stage.elapsed = (Date.now() - stage.startTime) / 1000;

    overallProgress = calculateOverallProgress();

    if (callbacks.onStageChange) {
      callbacks.onStageChange(stageId, 'complete', STAGES.find(s => s.id === stageId));
    }

    if (callbacks.onProgress) {
      callbacks.onProgress({
        stage: stageId,
        stageProgress: 100,
        overallProgress,
        stats: { ...stats }
      });
    }
  }

  // =====================
  // P0: 扫描解码阶段
  // =====================
  async function runScanStage(files) {
    const stageId = 'scan';
    startStage(stageId, files.length);

    const processedImages = [];

    for (let i = 0; i < files.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(30 + Math.random() * 50);

      const file = files[i];

      let previewUrl = '';
      let loadFailed = false;
      let failReason = '';
      let isRaw = false;

      try {
        if (!file || typeof file !== 'object') {
          loadFailed = true;
          failReason = '无效的文件对象';
        } else if (file instanceof File || file instanceof Blob) {
          previewUrl = URL.createObjectURL(file);
          isRaw = FileManager.isRawFile(file.name);
        } else if (file._src || file.src) {
          previewUrl = file._src || file.src;
          isRaw = FileManager.isRawFile(file.name || '');
        } else {
          loadFailed = true;
          failReason = '无效的文件对象';
        }
      } catch (e) {
        loadFailed = true;
        failReason = '文件加载失败: ' + (e.message || '未知错误');
      }

      const imgData = {
        id: `wf-${Date.now()}-${i}`,
        filename: file?.name || `unknown-${i}`,
        file: file,
        previewUrl: previewUrl,
        size: file?.size || 0,
        isRaw: isRaw,
        width: null,
        height: null
      };

      if (!loadFailed && !isRaw && previewUrl) {
        try {
          const dimensions = await loadImageDimensions(previewUrl);
          imgData.width = dimensions.width;
          imgData.height = dimensions.height;
        } catch (e) {}
      }

      const randomFailed = isRaw && Math.random() < 0.03;
      if (loadFailed || randomFailed) {
        failures.push({
          imageId: imgData.id,
          filename: imgData.filename,
          stage: stageId,
          reason: failReason || ['文件损坏', '格式不支持', '读取超时'][Math.floor(Math.random() * 3)],
          timestamp: Date.now()
        });
      } else {
        processedImages.push(imgData);
      }

      updateStageProgress(stageId, ((i + 1) / files.length) * 100, i + 1);
    }

    stats.total = files.length;
    stats.failed = failures.length;
    stats.success = processedImages.length;

    images.all = processedImages;
    completeStage(stageId, processedImages.length, failures.length);

    return processedImages;
  }

  // =====================
  // P1: 智能选片阶段
  // =====================
  async function runCullStage(imageList) {
    const stageId = 'cull';
    startStage(stageId, imageList.length);

    const selected = [];
    const rejected = [];

    for (let i = 0; i < imageList.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(50 + Math.random() * 80);

      const img = imageList[i];
      const score = 0.3 + Math.random() * 0.7;
      const threshold = 1 - config.selectRatio;
      const isSelected = score > threshold;

      img.score = parseFloat(score.toFixed(2));
      img.qualityScore = parseFloat((score - 0.1 + Math.random() * 0.2).toFixed(2));
      img.faceScore = parseFloat((score + Math.random() * 0.1).toFixed(2));
      img.aestheticScore = parseFloat((score - 0.15 + Math.random() * 0.3).toFixed(2));
      img.selected = isSelected;
      img.groupId = Math.floor(Math.random() * (imageList.length * config.selectRatio / 4));

      if (isSelected) {
        selected.push(img);
      } else {
        rejected.push(img);
      }

      updateStageProgress(stageId, ((i + 1) / imageList.length) * 100, i + 1);
    }

    selected.sort((a, b) => b.score - a.score);

    images.selected = selected;
    stats.success = selected.length;
    completeStage(stageId, selected.length, 0);

    return selected;
  }

  // =====================
  // P2: 照片去重阶段
  // =====================
  async function runArenaStage(imageList) {
    const stageId = 'arena';
    startStage(stageId, imageList.length);

    const groups = createArenaGroups(imageList);
    const winners = [];
    let processed = 0;
    const totalComparisons = groups.reduce((sum, g) => sum + Math.floor(g.images.length / 2), 0);

    for (let g = 0; g < groups.length; g++) {
      const group = groups[g];
      let groupImages = [...group.images].sort((a, b) => b.score - a.score);
      const keepCount = Math.max(2, Math.ceil(groupImages.length * 0.6));

      let round = 0;
      while (groupImages.length > keepCount) {
        while (engineState === ENGINE_STATES.PAUSED) {
          await sleep(100);
        }
        if (engineState !== ENGINE_STATES.RUNNING) return null;

        await sleep(80 + Math.random() * 120);

        const nextRound = [];
        for (let i = 0; i < groupImages.length; i += 2) {
          if (i + 1 < groupImages.length) {
            const a = groupImages[i];
            const b = groupImages[i + 1];
            const winner = a.score >= b.score ? a : b;
            const loser = a.score < b.score ? a : b;
            nextRound.push(winner);
            loser.arenaLoser = true;
            loser.arenaRound = `${g + 1}-${round + 1}`;
            processed++;
          } else {
            nextRound.push(groupImages[i]);
          }
        }
        groupImages = nextRound;
        round++;
        updateStageProgress(stageId, Math.min(100, (processed / totalComparisons) * 100), processed);
      }

      groupImages.forEach(img => {
        img.arenaWinner = true;
        img.arenaGroup = g;
        winners.push(img);
      });
    }

    images.winners = winners;
    stats.success = winners.length;
    completeStage(stageId, winners.length, 0);

    return winners;
  }

  function createArenaGroups(imageList) {
    const groupCount = Math.max(2, Math.floor(imageList.length / 5));
    const groups = [];
    const shuffled = [...imageList].sort(() => Math.random() - 0.5);

    for (let i = 0; i < groupCount; i++) {
      const groupImages = [];
      const start = Math.floor(i * shuffled.length / groupCount);
      const end = Math.floor((i + 1) * shuffled.length / groupCount);
      for (let j = start; j < end; j++) {
        groupImages.push(shuffled[j]);
      }
      if (groupImages.length > 0) {
        groups.push({ id: i, images: groupImages });
      }
    }

    return groups;
  }

  // =====================
  // P3: 高清解码阶段
  // =====================
  async function runDecodeStage(imageList) {
    const stageId = 'decode';
    startStage(stageId, imageList.length);

    const decoded = [];

    for (let i = 0; i < imageList.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(60 + Math.random() * 100);

      const img = imageList[i];
      img.decoded = true;
      img.decodedSize = img.size * (2 + Math.random() * 3);
      decoded.push(img);

      updateStageProgress(stageId, ((i + 1) / imageList.length) * 100, i + 1);
    }

    images.decoded = decoded;
    stats.success = decoded.length;
    completeStage(stageId, decoded.length, 0);

    return decoded;
  }

  // =====================
  // P4: 照片精修阶段
  // =====================
  async function runRetouchStage(imageList) {
    const stageId = 'retouch';
    startStage(stageId, imageList.length);

    const retouched = [];

    for (let i = 0; i < imageList.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(150 + Math.random() * 200);

      const img = imageList[i];
      img.retouched = true;
      img.retouchSteps = {
        blemish: true,
        smooth: true,
        whiten: true,
        enhance: true,
        wb: Math.random() > 0.5,
        splitTone: Math.random() > 0.7
      };
      img.retouchParams = {
        smoothStrength: 0.4 + Math.random() * 0.3,
        whitenStrength: 0.2 + Math.random() * 0.2,
        blemishSensitivity: 0.5 + Math.random() * 0.3
      };
      retouched.push(img);

      updateStageProgress(stageId, ((i + 1) / imageList.length) * 100, i + 1);
    }

    images.retouched = retouched;
    stats.success = retouched.length;
    completeStage(stageId, retouched.length, 0);

    return retouched;
  }

  // =====================
  // P5: AI 调色阶段
  // =====================
  async function runColorStage(imageList) {
    const stageId = 'color';
    startStage(stageId, imageList.length);

    const colorGraded = [];
    const styles = ['warm_portrait', 'cinematic', 'clean', 'film', 'auto'];

    for (let i = 0; i < imageList.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(100 + Math.random() * 150);

      const img = imageList[i];
      img.colorGraded = true;
      img.colorStyle = styles[Math.floor(Math.random() * styles.length)];
      img.colorStrength = 0.6 + Math.random() * 0.3;
      img.skinProtect = 0.5 + Math.random() * 0.3;
      colorGraded.push(img);

      updateStageProgress(stageId, ((i + 1) / imageList.length) * 100, i + 1);
    }

    images.colorGraded = colorGraded;
    stats.success = colorGraded.length;
    completeStage(stageId, colorGraded.length, 0);

    return colorGraded;
  }

  // =====================
  // P6: 渲染输出阶段
  // =====================
  async function runRenderStage(imageList) {
    const stageId = 'render';
    startStage(stageId, imageList.length);

    const finalImages = [];

    for (let i = 0; i < imageList.length; i++) {
      while (engineState === ENGINE_STATES.PAUSED) {
        await sleep(100);
      }
      if (engineState !== ENGINE_STATES.RUNNING) return null;

      await sleep(80 + Math.random() * 120);

      const img = imageList[i];
      img.rendered = true;
      img.outputFormat = 'JPG';
      img.outputQuality = 95;
      img.outputSize = img.size * (0.8 + Math.random() * 0.4);
      finalImages.push(img);

      updateStageProgress(stageId, ((i + 1) / imageList.length) * 100, i + 1);
    }

    images.final = finalImages;
    stats.success = finalImages.length;
    stats.failed = failures.length;
    stats.skipped = stats.total - stats.success - stats.failed;
    completeStage(stageId, finalImages.length, 0);

    return finalImages;
  }

  // =====================
  // 主流程
  // =====================
  async function start(files, options = {}) {
    if (engineState === ENGINE_STATES.RUNNING) {
      return false;
    }

    reset();
    engineState = ENGINE_STATES.RUNNING;
    startTime = Date.now();
    failures = [];

    if (options.config) {
      config = { ...defaultConfig, ...options.config };
    }
    if (options.onProgress) callbacks.onProgress = options.onProgress;
    if (options.onStageChange) callbacks.onStageChange = options.onStageChange;
    if (options.onComplete) callbacks.onComplete = options.onComplete;
    if (options.onError) callbacks.onError = options.onError;

    const validFiles = (files || []).filter(f => f && typeof f === 'object');

    try {
      let currentImages;

      // P0: 扫描解码
      currentImages = await runScanStage(validFiles);
      if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');

      // P1: 智能选片
      currentImages = await runCullStage(currentImages);
      if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');

      // P2: 照片去重
      if (config.enableArena && currentImages.length > 1) {
        currentImages = await runArenaStage(currentImages);
        if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');
      }

      // P3: 高清解码
      currentImages = await runDecodeStage(currentImages);
      if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');

      // P4: 照片精修
      if (config.enableRetouch) {
        currentImages = await runRetouchStage(currentImages);
        if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');
      }

      // P5: AI 调色
      if (config.enableColor) {
        currentImages = await runColorStage(currentImages);
        if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');
      }

      // P6: 渲染输出
      currentImages = await runRenderStage(currentImages);
      if (!currentImages || engineState !== ENGINE_STATES.RUNNING) throw new Error('流程被中断');

      engineState = ENGINE_STATES.COMPLETED;
      elapsedTime = (Date.now() - startTime) / 1000;

      if (callbacks.onComplete) {
        callbacks.onComplete({
          success: true,
          stats: { ...stats },
          images: { ...images },
          failures: [...failures],
          elapsed: elapsedTime
        });
      }

      return true;
    } catch (e) {
      if (engineState === ENGINE_STATES.CANCELLED) {
        return false;
      }
      engineState = ENGINE_STATES.ERROR;
      elapsedTime = startTime ? (Date.now() - startTime) / 1000 : 0;

      if (callbacks.onError) {
        callbacks.onError(e);
      }
      throw e;
    }
  }

  function pause() {
    if (engineState !== ENGINE_STATES.RUNNING) return false;
    engineState = ENGINE_STATES.PAUSED;
    return true;
  }

  function resume() {
    if (engineState !== ENGINE_STATES.PAUSED) return false;
    engineState = ENGINE_STATES.RUNNING;
    return true;
  }

  function cancel() {
    if (engineState === ENGINE_STATES.RUNNING || engineState === ENGINE_STATES.PAUSED) {
      engineState = ENGINE_STATES.CANCELLED;
      return true;
    }
    return false;
  }

  function reset() {
    initStages();
    stats = { total: 0, success: 0, failed: 0, skipped: 0 };
    images = {
      all: [],
      selected: [],
      winners: [],
      decoded: [],
      retouched: [],
      colorGraded: [],
      final: []
    };
    failures = [];
    currentStageId = null;
    currentImageIndex = 0;
    overallProgress = 0;
    startTime = null;
    elapsedTime = 0;
    engineState = ENGINE_STATES.IDLE;
    callbacks = {
      onProgress: null,
      onStageChange: null,
      onComplete: null,
      onError: null
    };
  }

  // =====================
  // 工具函数
  // =====================
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function loadImageDimensions(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = reject;
      img.src = src;
    });
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  // 初始化
  initStages();

  return {
    STAGES,
    ENGINE_STATES,
    defaultConfig,
    getStages,
    getStage,
    getConfig,
    setConfig,
    getStats,
    getImages,
    getFailures,
    getState,
    getCurrentStage,
    calculateOverallProgress,
    onProgress,
    onStageChange,
    onComplete,
    onError,
    start,
    pause,
    resume,
    cancel,
    reset,
    formatTime
  };
})();

window.WorkflowEngine = WorkflowEngine;
