/**
 * AI Photo Studio - Retouch Engine Module
 * 照片精修引擎模块：11步管线、参数管理、Canvas效果
 */

const RetouchEngine = (() => {

  const RETOUCH_STEPS = [
    { id: 'import', name: '导入原图', description: 'RAW解码、色彩空间转换', alwaysOn: true },
    { id: 'blemish', name: '去瑕疵', description: '痘痘、斑点、皱纹检测与去除', paramKey: 'blemishSensitivity' },
    { id: 'skin_smooth', name: '磨皮', description: '皮肤纹理平滑、毛孔细化', paramKey: 'smoothStrength' },
    { id: 'whitening', name: '美白', description: '肤色提亮、均匀肤色', paramKey: 'whitenStrength' },
    { id: 'face_enhance', name: '人脸增强', description: '眼睛、嘴唇、眉毛细节增强', paramKey: 'enhanceSharpness' },
    { id: 'codeformer', name: 'CodeFormer', description: 'AI人脸修复、保真度调节', paramKey: 'codeformerFidelity' },
    { id: 'white_balance', name: '白平衡', description: '色温、色调校正', paramKey: 'wbTemperature' },
    { id: 'exposure', name: '曝光调整', description: '亮度、对比度、高光阴影' },
    { id: 'color_correct', name: '色彩校正', description: '饱和度、色相、HSL调整' },
    { id: 'sharpness', name: '锐化', description: '细节增强、边缘锐化' },
    { id: 'split_tone', name: '分离色调', description: '高光阴影染色、电影感' }
  ];

  const defaultParams = {
    blemishSensitivity: 0.5,
    smoothStrength: 0.5,
    whitenStrength: 0.2,
    enhanceSharpness: 0.4,
    codeformerFidelity: 0.7,
    wbTemperature: 0,
    wbTint: 0,
    exposure: 0,
    contrast: 0,
    saturation: 0,
    sharpness: 0.3,
    splitToneStrength: 0
  };

  const defaultSteps = {
    import: true,
    blemish: true,
    skin_smooth: true,
    whitening: true,
    face_enhance: true,
    codeformer: true,
    white_balance: false,
    exposure: false,
    color_correct: false,
    sharpness: true,
    split_tone: false
  };

  let currentParams = { ...defaultParams };
  let currentSteps = { ...defaultSteps };
  let currentImage = null;
  let stepResults = {};

  function getSteps() {
    return RETOUCH_STEPS.map(s => ({
      ...s,
      enabled: currentSteps[s.id] !== false
    }));
  }

  function getParams() {
    return { ...currentParams };
  }

  function setParams(params) {
    currentParams = { ...currentParams, ...params };
    return currentParams;
  }

  function toggleStep(stepId, enabled) {
    if (currentSteps[stepId] !== undefined) {
      currentSteps[stepId] = enabled;
    }
    return currentSteps[stepId];
  }

  function isStepEnabled(stepId) {
    return currentSteps[stepId] !== false;
  }

  function setImage(image) {
    currentImage = image;
    stepResults = {};
  }

  function getStepOrder() {
    return RETOUCH_STEPS.filter(s => isStepEnabled(s.id)).map(s => s.id);
  }

  function applyStep(canvas, stepId) {
    if (!canvas || !currentImage) return canvas;

    const ctx = canvas.getContext('2d');
    const params = currentParams;

    switch (stepId) {
      case 'import':
        ctx.drawImage(currentImage, 0, 0);
        break;

      case 'blemish': {
        const strength = params.blemishSensitivity || 0.5;
        const blurRadius = strength * 4;
        ctx.filter = `blur(${blurRadius}px) contrast(${1 + strength * 0.1})`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'skin_smooth': {
        const strength = params.smoothStrength || 0.5;
        const blurRadius = strength * 8;
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');

        tempCtx.filter = `blur(${blurRadius}px)`;
        tempCtx.drawImage(canvas, 0, 0);

        ctx.globalAlpha = 1 - strength * 0.6;
        ctx.drawImage(tempCanvas, 0, 0);
        ctx.globalAlpha = 1;
        break;
      }

      case 'whitening': {
        const strength = params.whitenStrength || 0.2;
        const brightness = 1 + strength * 0.2;
        const saturate = 1 - strength * 0.15;
        ctx.filter = `brightness(${brightness}) saturate(${saturate})`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'face_enhance': {
        const strength = params.enhanceSharpness || 0.4;
        const contrast = 1 + strength * 0.2;
        const saturate = 1 + strength * 0.1;
        ctx.filter = `contrast(${contrast}) saturate(${saturate})`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'codeformer': {
        const fidelity = params.codeformerFidelity || 0.7;
        const blurRadius = (1 - fidelity) * 6;
        const brightness = 1 + (1 - fidelity) * 0.05;

        if (fidelity < 0.9) {
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = canvas.width;
          tempCanvas.height = canvas.height;
          const tempCtx = tempCanvas.getContext('2d');

          tempCtx.filter = `blur(${blurRadius}px) brightness(${brightness})`;
          tempCtx.drawImage(canvas, 0, 0);

          ctx.globalAlpha = 1 - fidelity * 0.5;
          ctx.drawImage(tempCanvas, 0, 0);
          ctx.globalAlpha = 1;
        }
        break;
      }

      case 'white_balance': {
        const temp = params.wbTemperature || 0;
        const tint = params.wbTint || 0;
        const rScale = 1 + temp * 0.3;
        const bScale = 1 - temp * 0.3;
        const gScale = 1 + tint * 0.2;
        ctx.filter = `sepia(${Math.abs(temp) * 0.2}) hue-rotate(${temp * -20}deg) saturate(1.1)`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'exposure': {
        const exp = params.exposure || 0;
        const cont = params.contrast || 0;
        const brightness = 1 + exp * 0.3;
        const contrast = 1 + cont * 0.3;
        ctx.filter = `brightness(${brightness}) contrast(${contrast})`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'color_correct': {
        const sat = params.saturation || 0;
        const saturate = 1 + sat * 0.5;
        ctx.filter = `saturate(${saturate})`;
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
        break;
      }

      case 'sharpness': {
        const strength = params.sharpness || 0.3;
        if (strength > 0.1) {
          ctx.filter = `contrast(${1 + strength * 0.3})`;
          ctx.drawImage(canvas, 0, 0);
          ctx.filter = 'none';
        }
        break;
      }

      case 'split_tone': {
        const strength = params.splitToneStrength || 0;
        if (strength > 0) {
          ctx.globalAlpha = strength * 0.3;
          ctx.fillStyle = '#d97757';
          ctx.globalCompositeOperation = 'overlay';
          ctx.fillRect(0, 0, canvas.width, canvas.height * 0.5);
          ctx.fillStyle = '#6a9bcc';
          ctx.fillRect(0, canvas.height * 0.5, canvas.width, canvas.height * 0.5);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }
        break;
      }
    }

    return canvas;
  }

  function process(image) {
    if (image) setImage(image);
    if (!currentImage) return null;

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;

    const enabledSteps = getStepOrder();
    stepResults = {};

    for (const stepId of enabledSteps) {
      applyStep(canvas, stepId);
      stepResults[stepId] = canvas.toDataURL('image/jpeg', 0.8);
    }

    return canvas;
  }

  function processToDataURL(image) {
    const canvas = process(image);
    return canvas ? canvas.toDataURL('image/jpeg', 0.9) : null;
  }

  function getStepResult(stepId) {
    return stepResults[stepId] || null;
  }

  function reset() {
    currentParams = { ...defaultParams };
    currentSteps = { ...defaultSteps };
    stepResults = {};
  }

  function resetParams() {
    currentParams = { ...defaultParams };
    return currentParams;
  }

  return {
    RETOUCH_STEPS,
    defaultParams,
    defaultSteps,
    getSteps,
    getParams,
    setParams,
    toggleStep,
    isStepEnabled,
    setImage,
    process,
    processToDataURL,
    getStepResult,
    reset,
    resetParams
  };
})();

window.RetouchEngine = RetouchEngine;
