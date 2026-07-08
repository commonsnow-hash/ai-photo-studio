/**
 * AI Photo Studio - Image Data Utils
 * 统一图片数据格式和跨页传递工具
 */

const ImageDataUtils = (() => {

  const VERSION = 1;

  function create(raw, index = 0) {
    const now = Date.now();
    return {
      id: `img-${now}-${index}`,
      filename: raw.filename || `image-${index}.png`,
      src: raw.src || raw.imagePath || raw.previewUrl || '',
      previewUrl: raw.previewUrl || null,
      score: raw.score != null ? raw.score : null,
      metadata: {
        width: raw.width || raw.metadata?.width || null,
        height: raw.height || raw.metadata?.height || null,
        size: raw.size || raw.metadata?.size || null
      },
      status: 'pending',
      errorMessage: null
    };
  }

  function toTransfer(img) {
    return {
      id: img.id,
      filename: img.filename,
      src: img.src,
      score: img.score,
      metadata: { ...img.metadata },
      status: img.status,
      errorMessage: img.errorMessage
    };
  }

  function batchToTransfer(images) {
    return images.map(img => toTransfer(img));
  }

  async function fromTransfer(data) {
    const img = {
      ...data,
      previewUrl: null,
      status: data.status || 'pending',
      errorMessage: null
    };

    if (!data || typeof data !== 'object') {
      img.status = 'error';
      img.errorMessage = '无效的图片数据';
      return img;
    }

    if (data.src && !data.src.startsWith('blob:')) {
      try {
        const response = await fetch(data.src);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const blob = await response.blob();
        img.previewUrl = URL.createObjectURL(blob);
        if (!img.metadata || typeof img.metadata !== 'object') {
          img.metadata = {};
        }
        if (!img.metadata.size) {
          img.metadata.size = blob.size;
        }
      } catch (e) {
        console.warn('Failed to load image from src:', data.src, e);
        img.status = 'error';
        img.errorMessage = '图片加载失败';
      }
    } else if (data.previewUrl && typeof data.previewUrl === 'string') {
      img.previewUrl = data.previewUrl;
    } else if (data.src && typeof data.src === 'string' && data.src.startsWith('blob:')) {
      img.previewUrl = data.src;
      if (!img.imagePath) img.imagePath = data.src;
    }

    if (!img.previewUrl) {
      img.status = 'pending';
    }

    return img;
  }

  async function batchFromTransfer(dataList) {
    const results = [];
    for (let i = 0; i < dataList.length; i++) {
      const img = await fromTransfer(dataList[i]);
      results.push(img);
    }
    return results;
  }

  function validate(data) {
    const errors = [];
    if (!data || typeof data !== 'object') {
      errors.push('数据不是对象');
      return { valid: false, errors };
    }
    if (!data.id) errors.push('缺少 id 字段');
    if (!data.filename) errors.push('缺少 filename 字段');
    if (!data.src) errors.push('缺少 src 字段');
    if (!data.status) errors.push('缺少 status 字段');
    if (!['pending', 'processing', 'done', 'error'].includes(data.status)) {
      errors.push(`无效的 status 值: ${data.status}`);
    }
    return {
      valid: errors.length === 0,
      errors
    };
  }

  function saveToStorage(key, images) {
    try {
      const transferData = batchToTransfer(images);
      const payload = {
        version: VERSION,
        images: transferData,
        savedAt: Date.now()
      };
      sessionStorage.setItem(key, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.error('Failed to save images to storage:', e);
      if (window.UI && UI.showToast) {
        UI.showToast('存储空间不足，数据可能丢失', 'warning');
      }
      return false;
    }
  }

  async function loadFromStorage(key) {
    try {
      const stored = sessionStorage.getItem(key);
      if (!stored) return { images: [], version: null };

      const payload = JSON.parse(stored);
      if (payload.version !== VERSION) {
        console.warn(`Data version mismatch: expected ${VERSION}, got ${payload.version}`);
      }

      const images = await batchFromTransfer(payload.images || []);
      return {
        images,
        version: payload.version,
        savedAt: payload.savedAt
      };
    } catch (e) {
      console.error('Failed to load images from storage:', e);
      if (window.UI && UI.showToast) {
        UI.showToast('数据解析失败，已加载示例数据', 'warning');
      }
      return { images: [], version: null, error: e };
    }
  }

  function createDefaultImage(src, index = 0) {
    return create({
      src: src,
      filename: src.split('/').pop() || `image-${index}.png`
    }, index);
  }

  return {
    VERSION,
    create,
    toTransfer,
    batchToTransfer,
    fromTransfer,
    batchFromTransfer,
    validate,
    saveToStorage,
    loadFromStorage,
    createDefaultImage
  };

})();

if (typeof window !== 'undefined') {
  window.ImageDataUtils = ImageDataUtils;
}
