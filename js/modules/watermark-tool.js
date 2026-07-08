/**
 * AI Photo Studio - Watermark Tool Module
 * 水印工具模块：文字水印、图片Logo、9宫格位置、平铺模式、Canvas合成、配置管理
 */

const WatermarkTool = (() => {

  const STORAGE_KEY = 'ai-studio-watermark-configs';

  const PLACEMENTS = [
    'top-left', 'top-center', 'top-right',
    'middle-left', 'center', 'middle-right',
    'bottom-left', 'bottom-center', 'bottom-right'
  ];

  const defaultConfig = {
    enabled: true,
    type: 'text',
    text: {
      content: '© 摄影师名字',
      fontFamily: 'Arial',
      fontSize: 24,
      color: '#ffffff',
      opacity: 0.6,
      rotation: 0,
      shadow: true
    },
    image: {
      src: '',
      scale: 0.15,
      opacity: 0.8
    },
    position: {
      placement: 'bottom-right',
      marginX: 20,
      marginY: 20
    },
    tile: {
      enabled: false,
      spacingX: 150,
      spacingY: 150,
      rotation: -30
    }
  };

  const imageCache = new Map();

  function getDefaultConfig() {
    return JSON.parse(JSON.stringify(defaultConfig));
  }

  function getPlacements() {
    return [...PLACEMENTS];
  }

  function deepMerge(target, source) {
    const result = { ...target };
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = deepMerge(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
    return result;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      if (imageCache.has(src)) {
        resolve(imageCache.get(src));
        return;
      }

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

  function calculatePosition(canvasWidth, canvasHeight, wmWidth, wmHeight, position) {
    const { placement, marginX, marginY } = position;
    let x, y;

    switch (placement) {
      case 'top-left':
        x = marginX;
        y = marginY;
        break;
      case 'top-center':
        x = (canvasWidth - wmWidth) / 2;
        y = marginY;
        break;
      case 'top-right':
        x = canvasWidth - wmWidth - marginX;
        y = marginY;
        break;
      case 'middle-left':
        x = marginX;
        y = (canvasHeight - wmHeight) / 2;
        break;
      case 'center':
        x = (canvasWidth - wmWidth) / 2;
        y = (canvasHeight - wmHeight) / 2;
        break;
      case 'middle-right':
        x = canvasWidth - wmWidth - marginX;
        y = (canvasHeight - wmHeight) / 2;
        break;
      case 'bottom-left':
        x = marginX;
        y = canvasHeight - wmHeight - marginY;
        break;
      case 'bottom-center':
        x = (canvasWidth - wmWidth) / 2;
        y = canvasHeight - wmHeight - marginY;
        break;
      case 'bottom-right':
      default:
        x = canvasWidth - wmWidth - marginX;
        y = canvasHeight - wmHeight - marginY;
        break;
    }

    return { x, y };
  }

  function measureText(ctx, textConfig) {
    ctx.font = `${textConfig.fontSize}px ${textConfig.fontFamily}`;
    const metrics = ctx.measureText(textConfig.content);
    return {
      width: metrics.width,
      height: textConfig.fontSize * 1.2
    };
  }

  function drawTextWatermark(ctx, textConfig, x, y, width, height) {
    ctx.save();
    ctx.globalAlpha = textConfig.opacity;
    ctx.font = `${textConfig.fontSize}px ${textConfig.fontFamily}`;
    ctx.fillStyle = textConfig.color;
    ctx.textBaseline = 'top';

    const centerX = x + width / 2;
    const centerY = y + height / 2;

    ctx.translate(centerX, centerY);
    ctx.rotate((textConfig.rotation * Math.PI) / 180);
    ctx.translate(-centerX, -centerY);

    if (textConfig.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
    }

    ctx.fillText(textConfig.content, x, y);
    ctx.restore();
  }

  function drawImageWatermark(ctx, img, imageConfig, x, y, width, height) {
    ctx.save();
    ctx.globalAlpha = imageConfig.opacity;
    ctx.drawImage(img, x, y, width, height);
    ctx.restore();
  }

  function drawTiledWatermark(ctx, canvasWidth, canvasHeight, config, drawFn) {
    const tile = config.tile;
    const spacingX = tile.spacingX;
    const spacingY = tile.spacingY;
    const rotation = (tile.rotation * Math.PI) / 180;

    const diagonal = Math.sqrt(canvasWidth * canvasWidth + canvasHeight * canvasHeight);
    const startX = -diagonal;
    const startY = -diagonal;
    const endX = canvasWidth + diagonal;
    const endY = canvasHeight + diagonal;

    ctx.save();
    ctx.translate(canvasWidth / 2, canvasHeight / 2);
    ctx.rotate(rotation);
    ctx.translate(-canvasWidth / 2, -canvasHeight / 2);

    for (let y = startY; y < endY; y += spacingY) {
      for (let x = startX; x < endX; x += spacingX) {
        drawFn(ctx, x, y);
      }
    }

    ctx.restore();
  }

  async function applyWatermark(sourceCanvas, config, options = {}) {
    const { preview = false } = options;

    if (!config.enabled) {
      return sourceCanvas;
    }

    const mergedConfig = deepMerge(getDefaultConfig(), config);

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = sourceCanvas.width;
    outputCanvas.height = sourceCanvas.height;
    const ctx = outputCanvas.getContext('2d');

    if (preview) {
      ctx.imageSmoothingEnabled = false;
    }

    ctx.drawImage(sourceCanvas, 0, 0);

    const drawWatermarkContent = async (ctx, offsetX = 0, offsetY = 0) => {
      if (mergedConfig.type === 'text' || mergedConfig.type === 'both') {
        const textSize = measureText(ctx, mergedConfig.text);
        const pos = mergedConfig.tile.enabled
          ? { x: offsetX, y: offsetY }
          : calculatePosition(
              outputCanvas.width,
              outputCanvas.height,
              textSize.width,
              textSize.height,
              mergedConfig.position
            );
        drawTextWatermark(
          ctx,
          mergedConfig.text,
          pos.x,
          pos.y,
          textSize.width,
          textSize.height
        );
      }

      if ((mergedConfig.type === 'image' || mergedConfig.type === 'both') && mergedConfig.image.src) {
        try {
          const img = await loadImage(mergedConfig.image.src);
          const imgWidth = img.width * mergedConfig.image.scale;
          const imgHeight = img.height * mergedConfig.image.scale;
          const pos = mergedConfig.tile.enabled
            ? { x: offsetX, y: offsetY }
            : calculatePosition(
                outputCanvas.width,
                outputCanvas.height,
                imgWidth,
                imgHeight,
                mergedConfig.position
              );
          drawImageWatermark(ctx, img, mergedConfig.image, pos.x, pos.y, imgWidth, imgHeight);
        } catch (e) {
          console.warn('Watermark image load failed:', e);
        }
      }
    };

    if (mergedConfig.tile.enabled) {
      let tileTextSize = null;
      let tileImage = null;
      let tileImgWidth = 0;
      let tileImgHeight = 0;

      if (mergedConfig.type === 'text' || mergedConfig.type === 'both') {
        tileTextSize = measureText(ctx, mergedConfig.text);
      }

      if ((mergedConfig.type === 'image' || mergedConfig.type === 'both') && mergedConfig.image.src) {
        try {
          tileImage = await loadImage(mergedConfig.image.src);
          tileImgWidth = tileImage.width * mergedConfig.image.scale;
          tileImgHeight = tileImage.height * mergedConfig.image.scale;
        } catch (e) {
          console.warn('Watermark image load failed:', e);
        }
      }

      const tileDrawFn = (ctx, x, y) => {
        if ((mergedConfig.type === 'text' || mergedConfig.type === 'both') && tileTextSize) {
          drawTextWatermark(
            ctx,
            mergedConfig.text,
            x,
            y,
            tileTextSize.width,
            tileTextSize.height
          );
        }
        if ((mergedConfig.type === 'image' || mergedConfig.type === 'both') && tileImage) {
          drawImageWatermark(
            ctx,
            tileImage,
            mergedConfig.image,
            x,
            y,
            tileImgWidth,
            tileImgHeight
          );
        }
      };

      drawTiledWatermark(ctx, outputCanvas.width, outputCanvas.height, mergedConfig, tileDrawFn);
    } else {
      await drawWatermarkContent(ctx);
    }

    return outputCanvas;
  }

  async function applyToImage(imageSrc, config, options = {}) {
    const img = await loadImage(imageSrc);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return applyWatermark(canvas, config, options);
  }

  function getConfigs() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch (e) {
      return {};
    }
  }

  function saveConfig(name, config) {
    const configs = getConfigs();
    configs[name] = JSON.parse(JSON.stringify(config));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
      return true;
    } catch (e) {
      console.warn('Failed to save watermark config:', e);
      return false;
    }
  }

  function loadConfig(name) {
    const configs = getConfigs();
    if (configs[name]) {
      return deepMerge(getDefaultConfig(), configs[name]);
    }
    return null;
  }

  function deleteConfig(name) {
    const configs = getConfigs();
    if (configs[name]) {
      delete configs[name];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
        return true;
      } catch (e) {
        console.warn('Failed to delete watermark config:', e);
        return false;
      }
    }
    return false;
  }

  function clearImageCache() {
    imageCache.clear();
  }

  return {
    PLACEMENTS,
    defaultConfig,
    getDefaultConfig,
    getPlacements,
    applyWatermark,
    applyToImage,
    saveConfig,
    loadConfig,
    getConfigs,
    deleteConfig,
    clearImageCache
  };
})();

window.WatermarkTool = WatermarkTool;
