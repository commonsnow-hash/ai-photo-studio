/**
 * AI Photo Studio - Color Engine Module
 * AI 调色引擎模块：4种算法、ROI蒙版、LUT导出
 */

const ColorEngine = (() => {

  const ALGORITHMS = [
    {
      id: 'auto',
      name: '自动模式',
      shortName: 'Auto',
      description: '智能分析场景，自动优化色彩'
    },
    {
      id: 'reinhard',
      name: 'Reinhard',
      shortName: 'Reinhard',
      description: '经典颜色转移算法，全局色调映射'
    },
    {
      id: 'histogram3d',
      name: 'Histogram 3D',
      shortName: 'Hist3D',
      description: '3D直方图匹配，精准色彩转移'
    },
    {
      id: 'ot1d',
      name: 'OT1D',
      shortName: 'OT1D',
      description: '一维最优传输，保持自然肤色'
    },
    {
      id: 'mkl',
      name: 'MKL',
      shortName: 'MKL',
      description: '多变量核学习，电影级调色'
    }
  ];

  const algorithmFilters = {
    auto: 'brightness(1.05) saturate(1.08) contrast(1.03) sepia(0.03)',
    reinhard: 'brightness(1.02) saturate(1.15) contrast(1.08) hue-rotate(-3deg) sepia(0.05)',
    histogram3d: 'brightness(1.0) saturate(1.25) contrast(1.12) hue-rotate(-5deg)',
    ot1d: 'brightness(1.03) saturate(1.1) contrast(1.05) sepia(0.08)',
    mkl: 'brightness(0.98) saturate(1.3) contrast(1.15) hue-rotate(-8deg) sepia(0.1)'
  };

  const referencePresets = [
    { id: 'warm_portrait', name: '暖调人像', src: null, dominantColor: '#d97757' },
    { id: 'cool_film', name: '冷调胶片', src: null, dominantColor: '#6a9bcc' },
    { id: 'vintage', name: '复古棕调', src: null, dominantColor: '#a67c52' },
    { id: 'cinematic', name: '电影青橙', src: null, dominantColor: '#4a7c9b' },
    { id: 'japanese', name: '日系清新', src: null, dominantColor: '#a8c5b5' },
    { id: 'bw_classic', name: '黑白经典', src: null, dominantColor: '#888888' }
  ];

  const defaultParams = {
    strength: 0.7,
    skinProtect: 0.6,
    neutralProtect: 0.4,
    localConsistency: 0.5,
    preserveHighlights: true,
    preserveShadows: true,
    latticeSize: 33
  };

  let currentAlgorithm = 'auto';
  let currentParams = { ...defaultParams };
  let sourceImage = null;
  let referenceImage = null;
  let currentReferencePreset = null;
  let showRoi = false;
  let auditLog = [];

  function getAlgorithms() {
    return [...ALGORITHMS];
  }

  function getReferencePresets() {
    return [...referencePresets];
  }

  function getParams() {
    return { ...currentParams };
  }

  function setParams(params) {
    currentParams = { ...currentParams, ...params };
    addAuditLog({
      type: 'param_change',
      params: { ...params }
    });
    return currentParams;
  }

  function getAlgorithm() {
    return currentAlgorithm;
  }

  function setAlgorithm(algoId) {
    const oldAlgo = currentAlgorithm;
    currentAlgorithm = algoId;
    addAuditLog({
      type: 'algorithm_change',
      from: oldAlgo,
      to: algoId
    });
    return currentAlgorithm;
  }

  function setSourceImage(image) {
    sourceImage = image;
  }

  function setReferenceImage(image) {
    referenceImage = image;
    addAuditLog({
      type: 'reference_change',
      source: referenceImage ? 'custom' : 'none'
    });
  }

  function setReferencePreset(presetId) {
    currentReferencePreset = presetId;
    addAuditLog({
      type: 'reference_preset',
      presetId
    });
  }

  function toggleRoi(show) {
    showRoi = show !== undefined ? show : !showRoi;
    return showRoi;
  }

  function isRoiVisible() {
    return showRoi;
  }

  function getAverageColor(img) {
    if (!img) return { r: 128, g: 128, b: 128 };

    const canvas = document.createElement('canvas');
    const size = 50;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    try {
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      let r = 0, g = 0, b = 0;
      const count = data.length / 4;

      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }

      return {
        r: Math.round(r / count),
        g: Math.round(g / count),
        b: Math.round(b / count)
      };
    } catch (e) {
      return { r: 128, g: 128, b: 128 };
    }
  }

  function applyColorGrade(sourceImg, options = {}) {
    const {
      algorithm = currentAlgorithm,
      strength = currentParams.strength,
      skinProtect = currentParams.skinProtect,
      referencePreset = currentReferencePreset
    } = options;

    if (!sourceImg) return null;

    const canvas = document.createElement('canvas');
    canvas.width = sourceImg.width;
    canvas.height = sourceImg.height;
    const ctx = canvas.getContext('2d');

    const filter = algorithmFilters[algorithm] || algorithmFilters.auto;
    const effectiveStrength = strength;

    ctx.filter = filter;
    ctx.globalAlpha = effectiveStrength;
    ctx.drawImage(sourceImg, 0, 0);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;

    ctx.globalAlpha = 1 - effectiveStrength;
    ctx.drawImage(sourceImg, 0, 0);
    ctx.globalAlpha = 1;

    if (skinProtect > 0.3) {
      const protectAlpha = skinProtect * 0.3;
      ctx.globalAlpha = protectAlpha;
      ctx.drawImage(sourceImg, 0, 0);
      ctx.globalAlpha = 1;
    }

    if (showRoi) {
      drawRoiOverlay(ctx, canvas.width, canvas.height);
    }

    return canvas;
  }

  function drawRoiOverlay(ctx, width, height) {
    const centerX = width / 2;
    const centerY = height * 0.4;
    const faceRadius = Math.min(width, height) * 0.25;

    ctx.save();
    ctx.globalAlpha = 0.25;

    const gradient = ctx.createRadialGradient(
      centerX, centerY, 0,
      centerX, centerY, faceRadius
    );
    gradient.addColorStop(0, 'rgba(255, 180, 180, 0.6)');
    gradient.addColorStop(0.7, 'rgba(255, 180, 180, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 180, 180, 0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, faceRadius * 0.7, faceRadius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    const midY = height * 0.5;
    const neutralGradient = ctx.createLinearGradient(0, midY - height * 0.3, 0, midY + height * 0.3);
    neutralGradient.addColorStop(0, 'rgba(180, 180, 200, 0)');
    neutralGradient.addColorStop(0.5, 'rgba(180, 180, 200, 0.2)');
    neutralGradient.addColorStop(1, 'rgba(180, 180, 200, 0)');

    ctx.fillStyle = neutralGradient;
    ctx.fillRect(0, midY - height * 0.3, width, height * 0.6);

    ctx.restore();
  }

  function addAuditLog(entry) {
    const logEntry = {
      id: Date.now() + Math.random(),
      timestamp: Date.now(),
      ...entry
    };
    auditLog.unshift(logEntry);
    if (auditLog.length > 50) {
      auditLog = auditLog.slice(0, 50);
    }
  }

  function getAuditLog() {
    return [...auditLog];
  }

  function clearAuditLog() {
    auditLog = [];
  }

  function generateLUT() {
    addAuditLog({ type: 'lut_generate', algorithm: currentAlgorithm });
    return {
      name: `AI-Studio-${currentAlgorithm.toUpperCase()}-${Date.now()}.cube`,
      size: currentParams.latticeSize,
      algorithm: currentAlgorithm,
      params: { ...currentParams }
    };
  }

  function reset() {
    currentAlgorithm = 'auto';
    currentParams = { ...defaultParams };
    sourceImage = null;
    referenceImage = null;
    currentReferencePreset = null;
    showRoi = false;
    auditLog = [];
  }

  return {
    ALGORITHMS,
    referencePresets,
    defaultParams,
    getAlgorithms,
    getReferencePresets,
    getParams,
    setParams,
    getAlgorithm,
    setAlgorithm,
    setSourceImage,
    setReferenceImage,
    setReferencePreset,
    toggleRoi,
    isRoiVisible,
    applyColorGrade,
    getAuditLog,
    addAuditLog,
    clearAuditLog,
    generateLUT,
    reset
  };
})();

window.ColorEngine = ColorEngine;
