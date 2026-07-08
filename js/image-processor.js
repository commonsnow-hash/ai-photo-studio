/**
 * AI Photo Studio - Image Processor
 * Canvas 实时图像处理工具：精修、调色、滤镜效果
 */

const ImageProcessor = (() => {

  // 预加载图片缓存
  const imageCache = new Map();

  function loadImage(src) {
    if (imageCache.has(src)) {
      return Promise.resolve(imageCache.get(src));
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageCache.set(src, img);
        resolve(img);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // ========== 照片精修效果 ==========

  function applyRetouch(img, params = {}) {
    const {
      skinSmoothing = 0.5,
      whitening = 0.2,
      blemishRemoval = 0.5,
      codeformerFidelity = 0.7
    } = params;

    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');

    const blurRadius = skinSmoothing * 8;
    const brightness = 1 + whitening * 0.15;
    const saturate = 1 - whitening * 0.1;
    const contrast = 1 + blemishRemoval * 0.05;

    ctx.filter = `brightness(${brightness}) saturate(${saturate}) contrast(${contrast}) blur(${blurRadius}px)`;
    ctx.drawImage(img, 0, 0);

    const blurredCanvas = createCanvas(img.width, img.height);
    const blurredCtx = blurredCanvas.getContext('2d');
    blurredCtx.filter = `blur(${blurRadius * 1.5}px)`;
    blurredCtx.drawImage(canvas, 0, 0);

    ctx.globalAlpha = codeformerFidelity;
    ctx.filter = 'none';
    ctx.drawImage(img, 0, 0);
    ctx.globalAlpha = 1 - codeformerFidelity;
    ctx.drawImage(blurredCanvas, 0, 0);
    ctx.globalAlpha = 1;

    return canvas;
  }

  // ========== AI 调色效果 ==========

  const colorGradingPresets = {
    auto: {
      name: '自动模式',
      filter: 'brightness(1.05) saturate(1.05) contrast(1.05) sepia(0.05)',
      description: '智能分析，自动优化'
    },
    cinematic: {
      name: '电影感',
      filter: 'contrast(1.2) saturate(0.85) brightness(0.95) hue-rotate(-5deg) sepia(0.1)',
      description: '青橙色调，高对比'
    },
    japanese: {
      name: '日系小清新',
      filter: 'brightness(1.1) contrast(0.9) saturate(0.8) hue-rotate(5deg) sepia(0.05)',
      description: '柔和明亮，清新淡雅'
    },
    film: {
      name: '胶片质感',
      filter: 'contrast(1.1) saturate(0.9) sepia(0.15) brightness(0.98)',
      description: '复古胶片，颗粒感'
    },
    vibrant: {
      name: '色彩增强',
      filter: 'saturate(1.4) contrast(1.1) brightness(1.05)',
      description: '鲜艳饱满，色彩浓烈'
    },
    warm: {
      name: '暖调人像',
      filter: 'sepia(0.2) saturate(1.1) brightness(1.05) hue-rotate(-10deg)',
      description: '温暖柔和，肤色自然'
    },
    cool: {
      name: '冷调情绪',
      filter: 'hue-rotate(10deg) saturate(0.9) brightness(0.95) contrast(1.05)',
      description: '清冷高级，情绪感'
    },
    bw: {
      name: '黑白经典',
      filter: 'grayscale(1) contrast(1.15) brightness(1.05)',
      description: '经典黑白，质感十足'
    }
  };

  function applyColorGrading(img, algorithm = 'auto', strength = 0.7) {
    const preset = colorGradingPresets[algorithm] || colorGradingPresets.auto;
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');

    ctx.filter = preset.filter;
    ctx.globalAlpha = strength;
    ctx.drawImage(img, 0, 0);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;

    ctx.globalAlpha = 1 - strength;
    ctx.drawImage(img, 0, 0);
    ctx.globalAlpha = 1;

    return canvas;
  }

  // ========== 缩略图生成 ==========

  function createThumbnail(img, maxSize = 400) {
    const ratio = Math.min(maxSize / img.width, maxSize / img.height);
    const width = Math.floor(img.width * ratio);
    const height = Math.floor(img.height * ratio);
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  }

  // ========== 处理进度动画 ==========

  function simulateProcessing(canvas, img, duration = 2000, onProgress) {
    return new Promise((resolve) => {
      const ctx = canvas.getContext('2d');
      const startTime = Date.now();
      const totalHeight = canvas.height;

      function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const scanY = Math.floor(totalHeight * progress);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        ctx.fillStyle = 'rgba(212, 212, 216, 0.1)';
        ctx.fillRect(0, 0, canvas.width, scanY);

        ctx.strokeStyle = 'rgba(212, 212, 216, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, scanY);
        ctx.lineTo(canvas.width, scanY);
        ctx.stroke();

        if (onProgress) onProgress(progress);

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          resolve();
        }
      }

      requestAnimationFrame(animate);
    });
  }

  // ========== 批量处理模拟 ==========

  function processBatch(images, processor, onItemComplete) {
    return new Promise(async (resolve) => {
      const results = [];
      for (let i = 0; i < images.length; i++) {
        await new Promise(r => setTimeout(r, 200 + Math.random() * 300));
        const result = processor(images[i]);
        results.push(result);
        if (onItemComplete) onItemComplete(i, images.length, result);
      }
      resolve(results);
    });
  }

  return {
    loadImage,
    createCanvas,
    applyRetouch,
    applyColorGrading,
    colorGradingPresets,
    createThumbnail,
    simulateProcessing,
    processBatch,
    imageCache
  };
})();

window.ImageProcessor = ImageProcessor;
