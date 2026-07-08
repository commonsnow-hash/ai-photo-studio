/**
 * AI Photo Studio - Data Bridge
 * 统一跨页数据传递 - 使用 sessionStorage + 统一前缀
 */

const DataBridge = (() => {
  const PREFIX = 'ai-studio_';

  /**
   * 设置数据
   * @param {string} key - 数据键名
   * @param {*} data - 数据值
   * @param {object} options - 选项
   * @param {boolean} options.persist - 是否持久化到 localStorage
   */
  function set(key, data, options = {}) {
    const storageKey = PREFIX + key;
    const serialized = JSON.stringify(data);

    try {
      if (options.persist) {
        localStorage.setItem(storageKey, serialized);
      } else {
        sessionStorage.setItem(storageKey, serialized);
      }
      return true;
    } catch (e) {
      console.warn(`DataBridge.set failed for ${key}:`, e);
      return false;
    }
  }

  /**
   * 获取数据
   * @param {string} key - 数据键名
   * @param {boolean} fromPersist - 是否从 localStorage 获取
   * @returns {*} 数据值
   */
  function get(key, fromPersist = false) {
    const storageKey = PREFIX + key;

    try {
      // 优先从 sessionStorage 获取
      let data = sessionStorage.getItem(storageKey);

      // 如果 sessionStorage 没有，且指定从持久化存储获取
      if (!data && fromPersist) {
        data = localStorage.getItem(storageKey);
      }

      if (data === null) {
        return null;
      }

      return JSON.parse(data);
    } catch (e) {
      console.warn(`DataBridge.get failed for ${key}:`, e);
      return null;
    }
  }

  /**
   * 移除数据
   * @param {string} key - 数据键名
   * @param {boolean} fromPersist - 是否同时从 localStorage 移除
   */
  function remove(key, fromPersist = false) {
    const storageKey = PREFIX + key;

    try {
      sessionStorage.removeItem(storageKey);
      if (fromPersist) {
        localStorage.removeItem(storageKey);
      }
      return true;
    } catch (e) {
      console.warn(`DataBridge.remove failed for ${key}:`, e);
      return false;
    }
  }

  /**
   * 页面跳转
   * @param {string} url - 目标 URL
   * @param {Array|object} options - 跳转时保留的数据键（不带前缀），或选项对象
   * @param {Array} options.keepKeys - 保留的数据键列表
   * @param {boolean} options.saveWorkflow - 是否自动保存工作流状态（默认 true）
   * @param {string} options.fromStage - 来源阶段（culling/arena/retouch/color）
   * @param {string} options.toStage - 目标阶段（culling/arena/retouch/color）
   */
  function navigate(url, options = []) {
    let keepKeys = [];
    let saveWorkflow = true;
    let fromStage = null;
    let toStage = null;

    if (Array.isArray(options)) {
      keepKeys = options;
    } else if (typeof options === 'object') {
      keepKeys = options.keepKeys || [];
      saveWorkflow = options.saveWorkflow !== false;
      fromStage = options.fromStage || null;
      toStage = options.toStage || null;
    }

    if (saveWorkflow && window.StateManager && typeof StateManager.persist === 'function') {
      StateManager.persist();
    }

    if (fromStage && toStage && window.StateManager) {
      if (typeof StateManager.set === 'function') {
        StateManager.set('ui.currentPage', toStage);
      }
    }

    const tempData = {};
    keepKeys.forEach(key => {
      const data = get(key);
      if (data !== null) {
        tempData[PREFIX + key] = data;
      }
    });

    const workflowKeys = ['selectedImages', 'winners', 'retouchedImages', 'colorGradedImages', 'cullingImages'];
    workflowKeys.forEach(key => {
      const data = get(key);
      if (data !== null) {
        tempData[PREFIX + key] = data;
      }
    });

    clearSession();

    Object.entries(tempData).forEach(([k, v]) => {
      try {
        sessionStorage.setItem(k, JSON.stringify(v));
      } catch (e) {}
    });

    window.location.href = url;
  }

  /**
   * 清除所有数据
   * @param {boolean} includePersist - 是否包含持久化数据
   */
  function clearAll(includePersist = false) {
    clearSession();
    if (includePersist) {
      clearPersist();
    }
  }

  /**
   * 清除 sessionStorage 中的数据
   */
  function clearSession() {
    const keysToRemove = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => sessionStorage.removeItem(key));
  }

  /**
   * 清除 localStorage 中的数据
   */
  function clearPersist() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }

  /**
   * 获取所有已存储的键
   * @param {boolean} includePersist - 是否包含持久化键
   * @returns {Array} 键列表（不带前缀）
   */
  function getAllKeys(includePersist = false) {
    const keys = [];

    // 从 sessionStorage 获取
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(PREFIX)) {
        keys.push(key.substring(PREFIX.length));
      }
    }

    // 从 localStorage 获取（去重）
    if (includePersist) {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(PREFIX)) {
          const cleanKey = key.substring(PREFIX.length);
          if (!keys.includes(cleanKey)) {
            keys.push(cleanKey);
          }
        }
      }
    }

    return keys;
  }

  /**
   * 导出所有数据
   * @param {boolean} includePersist - 是否包含持久化数据
   * @returns {object} 导出的数据对象
   */
  function exportAll(includePersist = false) {
    const data = {};
    const keys = getAllKeys(includePersist);

    keys.forEach(key => {
      data[key] = get(key, includePersist);
    });

    return data;
  }

  /**
   * 导入数据
   * @param {object} data - 要导入的数据对象
   * @param {boolean} toPersist - 是否持久化
   */
  function importAll(data, toPersist = false) {
    Object.entries(data).forEach(([key, value]) => {
      set(key, value, { persist: toPersist });
    });
  }

  /**
   * 从 StateManager 和 sessionStorage 恢复工作流状态
   * 目标页加载时调用，自动恢复前一页面传递的图片数据
   * @param {string} stage - 当前页面阶段（culling/arena/retouch/color）
   * @returns {Array} 恢复的图片数组
   */
  function restoreWorkflowState(stage) {
    if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
      const images = StateManager.getWorkflowImages(stage);
      if (images && images.length > 0) {
        return images;
      }
    }

    const stageKeys = {
      culling: ['colorGradedImages', 'cullingImages'],
      arena: ['selectedImages'],
      retouch: ['winners'],
      color: ['retouchedImages']
    };

    const keys = stageKeys[stage] || [];
    for (const key of keys) {
      const data = get(key);
      if (data && Array.isArray(data) && data.length > 0) {
        if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
          StateManager.setWorkflowImages(stage, data);
        }
        return data;
      }
    }

    const legacyKey = `workflow.${stage}.images`;
    try {
      const stored = sessionStorage.getItem(legacyKey);
      if (stored) {
        const payload = JSON.parse(stored);
        const images = payload.images || [];
        if (images.length > 0) {
          if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
            StateManager.setWorkflowImages(stage, images);
          }
          return images;
        }
      }
    } catch (e) {}

    return [];
  }

  // 导出 API
  return {
    set,
    get,
    remove,
    navigate,
    clearAll,
    clearSession,
    clearPersist,
    getAllKeys,
    exportAll,
    importAll,
    restoreWorkflowState,

    // 便捷方法 - 与 StateManager 集成
    // 写入时同时写入 sessionStorage 和 StateManager
    // 读取时优先从 StateManager 读取，后备 sessionStorage
    setSelectedImages: (images) => {
      const result = set('selectedImages', images);
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages('arena', images);
      }
      return result;
    },
    getSelectedImages: () => {
      if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
        const images = StateManager.getWorkflowImages('arena');
        if (images && images.length > 0) {
          return images;
        }
      }
      return get('selectedImages');
    },

    setWinners: (winners) => {
      const result = set('winners', winners);
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages('retouch', winners);
      }
      return result;
    },
    getWinners: () => {
      if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
        const images = StateManager.getWorkflowImages('retouch');
        if (images && images.length > 0) {
          return images;
        }
      }
      return get('winners');
    },

    setRetouchedImages: (images) => {
      const result = set('retouchedImages', images);
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages('color', images);
      }
      return result;
    },
    getRetouchedImages: () => {
      if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
        const images = StateManager.getWorkflowImages('color');
        if (images && images.length > 0) {
          return images;
        }
      }
      return get('retouchedImages');
    },

    setColorGradedImages: (images) => {
      const result = set('colorGradedImages', images);
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages('culling', images);
      }
      return result;
    },
    getColorGradedImages: () => {
      if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
        const images = StateManager.getWorkflowImages('culling');
        if (images && images.length > 0) {
          return images;
        }
      }
      return get('colorGradedImages');
    },

    setCurrentImages: (images) => set('currentImages', images),
    getCurrentImages: () => get('currentImages'),

    // Workflow 阶段图片管理 - 统一接口
    setWorkflowImages: (stage, images) => {
      const stageKeys = {
        culling: 'cullingImages',
        arena: 'selectedImages',
        retouch: 'winners',
        color: 'retouchedImages'
      };
      const key = stageKeys[stage] || `workflow.${stage}.images`;
      const result = set(key, images);
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages(stage, images);
      }
      return result;
    },
    getWorkflowImages: (stage) => {
      if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
        const images = StateManager.getWorkflowImages(stage);
        if (images && images.length > 0) {
          return images;
        }
      }
      const stageKeys = {
        culling: 'cullingImages',
        arena: 'selectedImages',
        retouch: 'winners',
        color: 'retouchedImages'
      };
      const key = stageKeys[stage] || `workflow.${stage}.images`;
      return get(key);
    },

    PREFIX
  };
})();

// 导出到全局
window.DataBridge = DataBridge;
