/**
 * AI Photo Studio - Culling Engine Module
 * 选片引擎模块：7阶段管线、预设管理、评分算法
 */

const CullingEngine = (() => {

  const PHASES = [
    { id: 'decode', name: '扫描解码', description: 'RAW 解码、元数据提取' },
    { id: 'prescreen', name: '初筛过滤', description: '曝光、模糊、构图初筛' },
    { id: 'face', name: '人脸检测', description: '人脸数量、表情、清晰度' },
    { id: 'depthQuality', name: '画质评分', description: '锐度、噪点、动态范围' },
    { id: 'dedup', name: '去重分组', description: '感知哈希、相似组聚类' },
    { id: 'aesthetic', name: '美学评分', description: '构图、色彩、光影' },
    { id: 'rank', name: '综合排名', description: '加权计算、最终排序' }
  ];

  const PRESETS = {
    wedding: {
      id: 'wedding',
      name: '婚礼跟拍',
      description: '保留仪式、情感、细节',
      weights: { quality: 0.25, face: 0.35, uniqueness: 0.15, aesthetic: 0.25 },
      config: {
        blurThreshold: 0.4,
        minFaceAreaRatio: 0.05,
        earThreshold: 0.3,
        useDLQuality: true,
        useAesthetic: true,
        hashThreshold: 0.85,
        selectRatio: 0.3,
        minKeep: 30,
        starBoost: 0.1
      }
    },
    portrait: {
      id: 'portrait',
      name: '人像写真',
      description: '优选表情、构图、光线',
      weights: { quality: 0.3, face: 0.4, uniqueness: 0.1, aesthetic: 0.2 },
      config: {
        blurThreshold: 0.35,
        minFaceAreaRatio: 0.1,
        earThreshold: 0.25,
        useDLQuality: true,
        useAesthetic: true,
        hashThreshold: 0.8,
        selectRatio: 0.25,
        minKeep: 20,
        starBoost: 0.15
      }
    },
    event: {
      id: 'event',
      name: '活动记录',
      description: '覆盖场景、人物、关键时刻',
      weights: { quality: 0.2, face: 0.25, uniqueness: 0.3, aesthetic: 0.25 },
      config: {
        blurThreshold: 0.5,
        minFaceAreaRatio: 0.03,
        earThreshold: 0.4,
        useDLQuality: true,
        useAesthetic: true,
        hashThreshold: 0.9,
        selectRatio: 0.35,
        minKeep: 50,
        starBoost: 0.08
      }
    }
  };

  let isRunning = false;
  let currentPhase = 0;
  let phaseProgress = 0;
  let progressCallback = null;
  let completeCallback = null;

  function getPhases() {
    return PHASES.map(p => ({ ...p }));
  }

  function getPresets() {
    return Object.values(PRESETS);
  }

  function getPreset(presetId) {
    return PRESETS[presetId] || PRESETS.wedding;
  }

  function calculateCompositeScore(image, presetId = 'wedding') {
    const preset = getPreset(presetId);
    const w = preset.weights;

    const quality = image.qualityScore || 0.8;
    const face = image.faceScore || 0.8;
    const uniqueness = image.uniqueness || 0.7;
    const aesthetic = image.aestheticScore || 0.75;

    let score = quality * w.quality + face * w.face + uniqueness * w.uniqueness + aesthetic * w.aesthetic;

    if (image.starred) {
      score += preset.config.starBoost;
    }

    return Math.min(Math.max(score, 0), 1);
  }

  function rankImages(images, presetId = 'wedding') {
    return images
      .map(img => ({
        ...img,
        score: calculateCompositeScore(img, presetId)
      }))
      .sort((a, b) => b.score - a.score)
      .map((img, index) => ({ ...img, rank: index + 1 }));
  }

  function autoSelect(images, presetId = 'wedding') {
    const preset = getPreset(presetId);
    const ranked = rankImages(images, presetId);
    const selectCount = Math.max(
      Math.floor(ranked.length * preset.config.selectRatio),
      preset.config.minKeep
    );

    return ranked.map((img, index) => ({
      ...img,
      selected: index < selectCount
    }));
  }

  function simulatePhase(phaseIndex, images, presetId) {
    return new Promise((resolve) => {
      const phase = PHASES[phaseIndex];
      const duration = 300 + Math.random() * 400;
      const startTime = Date.now();

      function step() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        phaseProgress = progress;

        if (progressCallback) {
          progressCallback(phaseIndex, progress, phase);
        }

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          images.forEach(img => {
            if (!img.phaseResults) img.phaseResults = {};
            switch (phase.id) {
              case 'decode':
                img.phaseResults.decode = { pass: true, detail: 'RAW 14bit 解码完成' };
                break;
              case 'prescreen':
                const passPre = img.qualityScore > 0.5;
                img.phaseResults.prescreen = { pass: passPre, detail: passPre ? '曝光正常' : '曝光异常' };
                break;
              case 'face':
                const faceCount = Math.floor(Math.random() * 4) + 1;
                img.phaseResults.face = { pass: true, detail: `${faceCount} 人检测` };
                break;
              case 'depthQuality':
                const passQ = img.qualityScore > 0.6;
                img.phaseResults.depthQuality = {
                  pass: passQ,
                  detail: `锐度 ${(img.qualityScore * 0.9 + 0.1).toFixed(2)}`
                };
                break;
              case 'dedup':
                img.phaseResults.dedup = { pass: true, detail: '唯一' };
                break;
              case 'aesthetic':
                const passA = img.aestheticScore > 0.6;
                img.phaseResults.aesthetic = { pass: passA, detail: passA ? '构图良好' : '构图一般' };
                break;
              case 'rank':
                img.phaseResults.rank = { pass: true, detail: `#${img.rank || 1}` };
                break;
            }
          });
          resolve(images);
        }
      }

      step();
    });
  }

  async function run(images, presetId = 'wedding', callbacks = {}) {
    if (isRunning) return null;

    isRunning = true;
    currentPhase = 0;
    phaseProgress = 0;
    progressCallback = callbacks.onProgress;
    completeCallback = callbacks.onComplete;

    let processedImages = [...images];

    if (callbacks.onStart) callbacks.onStart();

    try {
      for (let i = 0; i < PHASES.length; i++) {
        currentPhase = i;
        if (i === 5) {
          processedImages = rankImages(processedImages, presetId);
        }
        if (i === PHASES.length - 1) {
          processedImages = autoSelect(processedImages, presetId);
        }
        processedImages = await simulatePhase(i, processedImages, presetId);
      }

      isRunning = false;
      if (completeCallback) completeCallback(processedImages);
      return processedImages;
    } catch (e) {
      isRunning = false;
      if (callbacks.onError) callbacks.onError(e);
      throw e;
    }
  }

  function getStatus() {
    return {
      isRunning,
      currentPhase,
      phaseProgress,
      phaseName: PHASES[currentPhase]?.name || null
    };
  }

  function batchSelectByScore(images, threshold) {
    return images.map(img => ({
      ...img,
      selected: img.score >= threshold
    }));
  }

  function selectAll(images) {
    return images.map(img => ({ ...img, selected: true }));
  }

  function deselectAll(images) {
    return images.map(img => ({ ...img, selected: false }));
  }

  function invertSelection(images) {
    return images.map(img => ({ ...img, selected: !img.selected }));
  }

  function selectStarred(images) {
    return images.map(img => ({ ...img, selected: img.starred }));
  }

  return {
    PHASES,
    PRESETS,
    getPhases,
    getPresets,
    getPreset,
    calculateCompositeScore,
    rankImages,
    autoSelect,
    run,
    getStatus,
    batchSelectByScore,
    selectAll,
    deselectAll,
    invertSelection,
    selectStarred
  };
})();

window.CullingEngine = CullingEngine;
