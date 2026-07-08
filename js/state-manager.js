/**
 * AI Photo Studio - State Manager
 * 全局状态管理：持久化、订阅、页面间同步、Undo/Redo
 * 注意: Mock数据已迁移到 mock-data.js
 */

const StateManager = (() => {
  const STORAGE_KEY = 'ai-studio-demo-state-v2';
  const DEBOUNCE_MS = 500;

  let state = {};
  const subscribers = new Map();
  let persistTimer = null;

  // =====================
  // 初始默认状态
  // =====================
  const defaultState = {
    culling: {
      engineState: 'IDLE',
      currentPhase: null,
      selectedPreset: 'wedding',
      selectRatio: 0.3,
      images: [],
      selectedCount: 0,
      stats: {
        total: 152,
        selected: 45,
        rejected: 87,
        selectRatio: 0.3
      }
    },
    arena: {
      groups: [],
      currentGroupIndex: 0,
      currentPairIndex: 0,
      winners: [],
      losers: [],
      undoStack: [],
      redoStack: [],
      totalGroups: 12,
      progress: 0
    },
    retouch: {
      currentImageId: null,
      params: {
        smoothStrength: 0.5,
        whitenStrength: 0.2,
        blemishSensitivity: 0.5,
        enhanceSharpness: 0.4,
        codeformerFidelity: 0.7,
        wbTemperature: 0,
        wbTint: 0
      },
      steps: {
        blemish: true,
        smooth: true,
        whiten: true,
        enhance: true,
        wb: false,
        splitTone: false
      },
      compareMode: 'side-by-side'
    },
    color: {
      algorithm: 'auto',
      sourceImageId: null,
      referenceImageId: null,
      params: {
        strength: 0.7,
        skinProtect: 0.6,
        neutralProtect: 0.4,
        localConsistency: 0.5,
        preserveHighlights: true,
        preserveShadows: true,
        latticeSize: 33
      },
      showRoi: false,
      auditLog: []
    },
    workflow: {
      engineState: 'IDLE',
      config: {
        enableCulling: false,
        enableArena: true,
        enableRetouch: true,
        enableColor: true,
        enableLut: true
      },
      stages: {
        scan: { status: 'waiting', progress: 0, elapsed: 0 },
        cull: { status: 'waiting', progress: 0, elapsed: 0 },
        arena: { status: 'waiting', progress: 0, elapsed: 0 },
        decode: { status: 'waiting', progress: 0, elapsed: 0 },
        retouch: { status: 'waiting', progress: 0, elapsed: 0 },
        color: { status: 'waiting', progress: 0, elapsed: 0 },
        render: { status: 'waiting', progress: 0, elapsed: 0 },
        lut: { status: 'waiting', progress: 0, elapsed: 0 }
      },
      stats: {
        total: 45,
        success: 0,
        failed: 0,
        skipped: 0
      },
      results: [],
      failures: [],
      currentImageIndex: 0
    },
    workflowImages: {
      culling: [],
      arena: [],
      retouch: [],
      color: []
    },
    ui: {
      currentPage: 'culling',
      toasts: []
    }
  };

  // =====================
  // 内部工具函数
  // =====================
  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => deepClone(item));
    const result = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        result[key] = deepClone(obj[key]);
      }
    }
    return result;
  }

  function getNestedValue(obj, path) {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (current === undefined || current === null) return undefined;
      current = current[key];
    }
    return current;
  }

  function setNestedValue(obj, path, value) {
    const keys = path.split('.');
    let current = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (current[keys[i]] === undefined) {
        current[keys[i]] = {};
      }
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;
  }

  function notifySubscribers(path, newValue, oldValue) {
    subscribers.forEach((callback, subscriberPath) => {
      if (path.startsWith(subscriberPath) || subscriberPath === '*') {
        try {
          callback(newValue, oldValue, path);
        } catch (e) {
          console.error('State subscriber error:', e);
        }
      }
    });
  }

  function schedulePersist() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persist();
    }, DEBOUNCE_MS);
  }

  // =====================
  // 持久化
  // =====================
  function persist() {
    try {
      const dataToSave = {
        culling: {
          selectedPreset: state.culling.selectedPreset,
          selectRatio: state.culling.selectRatio,
          images: state.culling.images.map(img => ({
            id: img.id,
            selected: img.selected,
            starred: img.starred,
            rejected: img.rejected || false
          }))
        },
        arena: {
          winners: state.arena.winners.map(w => w.id),
          losers: state.arena.losers.map(l => l.id),
          currentGroupIndex: state.arena.currentGroupIndex,
          progress: state.arena.progress
        },
        retouch: {
          params: state.retouch.params,
          steps: state.retouch.steps
        },
        color: {
          algorithm: state.color.algorithm,
          params: state.color.params
        },
        workflow: {
          config: state.workflow.config
        },
        workflowImages: {
          culling: state.workflowImages.culling.map(img => img.id),
          arena: state.workflowImages.arena.map(img => img.id),
          retouch: state.workflowImages.retouch.map(img => img.id),
          color: state.workflowImages.color.map(img => img.id)
        }
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      return true;
    } catch (e) {
      console.warn('State persist failed:', e);
      return false;
    }
  }

  function restore() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return false;

      const data = JSON.parse(saved);

      if (data.culling) {
        if (data.culling.selectedPreset) state.culling.selectedPreset = data.culling.selectedPreset;
        if (data.culling.selectRatio !== undefined) state.culling.selectRatio = data.culling.selectRatio;
      }

      if (data.retouch && data.retouch.params) {
        Object.assign(state.retouch.params, data.retouch.params);
      }
      if (data.retouch && data.retouch.steps) {
        Object.assign(state.retouch.steps, data.retouch.steps);
      }

      if (data.color) {
        if (data.color.algorithm) state.color.algorithm = data.color.algorithm;
        if (data.color.params) Object.assign(state.color.params, data.color.params);
      }

      if (data.workflow && data.workflow.config) {
        Object.assign(state.workflow.config, data.workflow.config);
      }

      if (data.workflowImages) {
        if (data.workflowImages.culling && Array.isArray(data.workflowImages.culling)) {
          state.workflowImages.culling = data.workflowImages.culling.map(id => ({ id }));
        }
        if (data.workflowImages.arena && Array.isArray(data.workflowImages.arena)) {
          state.workflowImages.arena = data.workflowImages.arena.map(id => ({ id }));
        }
        if (data.workflowImages.retouch && Array.isArray(data.workflowImages.retouch)) {
          state.workflowImages.retouch = data.workflowImages.retouch.map(id => ({ id }));
        }
        if (data.workflowImages.color && Array.isArray(data.workflowImages.color)) {
          state.workflowImages.color = data.workflowImages.color.map(id => ({ id }));
        }
      }

      return true;
    } catch (e) {
      console.warn('State restore failed:', e);
      return false;
    }
  }

  function reset() {
    state = deepClone(defaultState);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    notifySubscribers('*', state, null);
  }

  // =====================
  // 公开 API
  // =====================
  function get(path = '*') {
    if (path === '*') return deepClone(state);
    const value = getNestedValue(state, path);
    return deepClone(value);
  }

  function set(path, value) {
    const oldValue = deepClone(getNestedValue(state, path));
    setNestedValue(state, path, deepClone(value));
    notifySubscribers(path, deepClone(value), oldValue);
    schedulePersist();
  }

  function update(path, updater) {
    const current = getNestedValue(state, path);
    const oldValue = deepClone(current);
    const newValue = updater(current);
    setNestedValue(state, path, deepClone(newValue));
    notifySubscribers(path, deepClone(newValue), oldValue);
    schedulePersist();
    return newValue;
  }

  function subscribe(path, callback) {
    subscribers.set(path, callback);
    return () => subscribers.delete(path);
  }

  function unsubscribe(path) {
    subscribers.delete(path);
  }

  // =====================
  // 图片相关便捷方法
  // =====================
  function setImages(images) {
    state.culling.images = deepClone(images);
    state.culling.stats.total = images.length;
    state.culling.selectedCount = images.filter(i => i.selected).length;
    notifySubscribers('culling.images', deepClone(images), null);
    schedulePersist();
  }

  function getImageById(id) {
    return state.culling.images.find(img => img.id === id);
  }

  function toggleImageSelection(imageId) {
    const img = state.culling.images.find(i => i.id === imageId);
    if (!img) return;
    const oldSelected = img.selected;
    img.selected = !img.selected;
    state.culling.selectedCount = state.culling.images.filter(i => i.selected).length;
    notifySubscribers('culling.images', deepClone(state.culling.images), null);
    notifySubscribers('culling.selectedCount', state.culling.selectedCount, state.culling.selectedCount - (oldSelected ? 1 : -1));
    schedulePersist();
  }

  function toggleImageStar(imageId) {
    const img = state.culling.images.find(i => i.id === imageId);
    if (!img) return;
    img.starred = !img.starred;
    notifySubscribers('culling.images', deepClone(state.culling.images), null);
    schedulePersist();
  }

  function getSelectedImages() {
    return state.culling.images.filter(img => img.selected);
  }

  // =====================
  // Culling 配置（预设 + 选取比例）
  // =====================
  function setCullingPreset(presetId) {
    if (!presetId) return false;
    const oldValue = state.culling.selectedPreset;
    state.culling.selectedPreset = presetId;
    notifySubscribers('culling.selectedPreset', presetId, oldValue);
    schedulePersist();
    return true;
  }

  function setSelectRatio(ratio) {
    const value = Math.min(Math.max(parseFloat(ratio) || 0, 0), 1);
    const oldValue = state.culling.selectRatio;
    state.culling.selectRatio = value;
    notifySubscribers('culling.selectRatio', value, oldValue);
    schedulePersist();
    return value;
  }

  function getSelectRatio() {
    return state.culling.selectRatio;
  }

  // =====================
  // 跨页数据传递
  // =====================
  function setCurrentImage(imageId) {
    state.retouch.currentImageId = imageId;
    state.color.sourceImageId = imageId;
    notifySubscribers('retouch.currentImageId', imageId, null);
    notifySubscribers('color.sourceImageId', imageId, null);
  }

  function getCurrentImage() {
    const id = state.retouch.currentImageId;
    if (id) return getImageById(id);
    return state.culling.images[0] || null;
  }

  function setArenaWinners(images) {
    state.arena.winners = deepClone(images);
    notifySubscribers('arena.winners', deepClone(images), null);
    schedulePersist();
  }

  function setArenaLosers(images) {
    state.arena.losers = deepClone(images);
    notifySubscribers('arena.losers', deepClone(images), null);
    schedulePersist();
  }

  // =====================
  // Workflow 阶段图片管理（统一跨页数据接口）
  // =====================
  const VALID_STAGES = ['culling', 'arena', 'retouch', 'color'];

  /**
   * 设置某工作流阶段的图片数据
   * @param {'culling'|'arena'|'retouch'|'color'} stage - 工作流阶段
   * @param {Array} images - 图片数组
   */
  function setWorkflowImages(stage, images) {
    if (!VALID_STAGES.includes(stage)) {
      console.warn(`Invalid workflow stage: ${stage}`);
      return false;
    }
    const oldValue = deepClone(state.workflowImages[stage]);
    state.workflowImages[stage] = deepClone(images);
    notifySubscribers(`workflowImages.${stage}`, deepClone(images), oldValue);
    schedulePersist();
    return true;
  }

  /**
   * 获取某工作流阶段的图片数据
   * @param {'culling'|'arena'|'retouch'|'color'} stage - 工作流阶段
   * @returns {Array} 图片数组
   */
  function getWorkflowImages(stage) {
    if (!VALID_STAGES.includes(stage)) {
      console.warn(`Invalid workflow stage: ${stage}`);
      return [];
    }
    return deepClone(state.workflowImages[stage] || []);
  }

  /**
   * 从 sessionStorage 恢复工作流状态
   * 目标页加载时调用，自动恢复前一页面传递的图片数据
   * @param {string} stage - 当前页面阶段（culling/arena/retouch/color）
   * @returns {Array} 恢复的图片数组
   */
  function restoreWorkflowState(stage) {
    if (!VALID_STAGES.includes(stage)) {
      return [];
    }

    // 如果 StateManager 已有数据，直接返回
    const existingImages = state.workflowImages[stage];
    if (existingImages && existingImages.length > 0) {
      return deepClone(existingImages);
    }

    // 从 sessionStorage 获取数据
    const stageKeys = {
      culling: ['colorGradedImages', 'cullingImages'],
      arena: ['selectedImages'],
      retouch: ['winners'],
      color: ['retouchedImages']
    };

    const keys = stageKeys[stage] || [];
    for (const key of keys) {
      try {
        const dataStr = sessionStorage.getItem(key);
        if (dataStr) {
          const data = JSON.parse(dataStr);
          if (Array.isArray(data) && data.length > 0) {
            // 同步到 StateManager
            state.workflowImages[stage] = deepClone(data);
            notifySubscribers(`workflowImages.${stage}`, deepClone(data), []);
            schedulePersist();
            return deepClone(data);
          }
        }
      } catch (e) {
        console.warn(`Failed to restore workflow state for ${stage} from ${key}:`, e);
      }
    }

    return [];
  }

  // =====================
  // 审计日志
  // =====================
  function addAuditLog(entry) {
    const logEntry = {
      timestamp: Date.now(),
      ...entry
    };
    state.color.auditLog.unshift(logEntry);
    if (state.color.auditLog.length > 50) {
      state.color.auditLog = state.color.auditLog.slice(0, 50);
    }
    notifySubscribers('color.auditLog', deepClone(state.color.auditLog), null);
  }

  // =====================
  // 项目上下文
  // =====================
  const PROJECT_CONTEXT_KEY = 'ai-studio-current-project-id-v1';
  let currentProjectId = null;

  /**
   * 设置当前项目 ID
   * @param {string} projectId - 项目 ID
   */
  function setCurrentProjectId(projectId) {
    currentProjectId = projectId;
    try {
      if (projectId) {
        localStorage.setItem(PROJECT_CONTEXT_KEY, projectId);
      } else {
        localStorage.removeItem(PROJECT_CONTEXT_KEY);
      }
    } catch (e) {
      console.warn('Failed to save project context:', e);
    }
    notifySubscribers('projectContext.currentProjectId', projectId, null);
  }

  /**
   * 获取当前项目 ID
   * @returns {string|null} 当前项目 ID
   */
  function getCurrentProjectId() {
    return currentProjectId;
  }

  // =====================
  // 项目设置应用
  // =====================

  /**
   * 将项目设置应用到 state 中
   * @param {Object} project - 项目对象
   * @param {Object} project.settings - 项目设置
   * @param {string} [project.settings.cullingPreset] - 选片预设
   * @param {Object} [project.settings.retouchParams] - 精修参数
   * @param {string} [project.settings.colorPreset] - 调色预设
   * @param {Object} [project.settings.colorParams] - 调色参数
   */
  function applyProjectSettings(project) {
    if (!project || !project.settings) return;
    if (!state.culling) state.culling = deepClone(defaultState.culling);
    if (!state.retouch) state.retouch = deepClone(defaultState.retouch);
    if (!state.color) state.color = deepClone(defaultState.color);

    const settings = project.settings;

    if (settings.cullingPreset !== undefined) {
      state.culling.selectedPreset = settings.cullingPreset;
      notifySubscribers('culling.selectedPreset', settings.cullingPreset, null);
    }

    if (settings.retouchParams && typeof settings.retouchParams === 'object') {
      Object.assign(state.retouch.params, settings.retouchParams);
      notifySubscribers('retouch.params', deepClone(state.retouch.params), null);
    }

    if (settings.colorPreset !== undefined) {
      state.color.preset = settings.colorPreset;
      notifySubscribers('color.preset', settings.colorPreset, null);
    }

    if (settings.colorParams && typeof settings.colorParams === 'object') {
      Object.assign(state.color.params, settings.colorParams);
      notifySubscribers('color.params', deepClone(state.color.params), null);
    }

    schedulePersist();
  }

  // =====================
  // 跨页同步
  // =====================
  let crossPageSyncEnabled = false;

  function handleStorageEvent(e) {
    if (e.key !== STORAGE_KEY) return;
    if (!e.newValue) return;

    try {
      const newData = JSON.parse(e.newValue);
      const oldState = deepClone(state);

      if (newData.culling) {
        if (newData.culling.selectedPreset !== undefined) {
          state.culling.selectedPreset = newData.culling.selectedPreset;
        }
        if (newData.culling.selectRatio !== undefined) {
          state.culling.selectRatio = newData.culling.selectRatio;
        }
      }

      if (newData.retouch && newData.retouch.params) {
        Object.assign(state.retouch.params, newData.retouch.params);
      }
      if (newData.retouch && newData.retouch.steps) {
        Object.assign(state.retouch.steps, newData.retouch.steps);
      }

      if (newData.color) {
        if (newData.color.algorithm) state.color.algorithm = newData.color.algorithm;
        if (newData.color.params) Object.assign(state.color.params, newData.color.params);
      }

      if (newData.workflow && newData.workflow.config) {
        Object.assign(state.workflow.config, newData.workflow.config);
      }

      if (newData.workflowImages) {
        if (newData.workflowImages.culling && Array.isArray(newData.workflowImages.culling)) {
          state.workflowImages.culling = newData.workflowImages.culling.map(id => ({ id }));
        }
        if (newData.workflowImages.arena && Array.isArray(newData.workflowImages.arena)) {
          state.workflowImages.arena = newData.workflowImages.arena.map(id => ({ id }));
        }
        if (newData.workflowImages.retouch && Array.isArray(newData.workflowImages.retouch)) {
          state.workflowImages.retouch = newData.workflowImages.retouch.map(id => ({ id }));
        }
        if (newData.workflowImages.color && Array.isArray(newData.workflowImages.color)) {
          state.workflowImages.color = newData.workflowImages.color.map(id => ({ id }));
        }
      }

      notifySubscribers('*', deepClone(state), oldState);
    } catch (err) {
      console.warn('Cross-page sync failed:', err);
    }
  }

  function enableCrossPageSync() {
    if (crossPageSyncEnabled) return;
    window.addEventListener('storage', handleStorageEvent);
    crossPageSyncEnabled = true;
  }

  function disableCrossPageSync() {
    if (!crossPageSyncEnabled) return;
    window.removeEventListener('storage', handleStorageEvent);
    crossPageSyncEnabled = false;
  }

  // =====================
  // 初始化
  // =====================
  function init(initialImages) {
    state = deepClone(defaultState);
    if (initialImages && initialImages.length > 0) {
      state.culling.images = deepClone(initialImages);
      state.culling.stats.total = initialImages.length;
      state.culling.selectedCount = initialImages.filter(i => i.selected).length;
    }
    restore();

    try {
      const savedProjectId = localStorage.getItem(PROJECT_CONTEXT_KEY);
      if (savedProjectId) {
        currentProjectId = savedProjectId;
      }
    } catch (e) {
      console.warn('Failed to restore project context:', e);
    }

    enableCrossPageSync();
  }

  return {
    // 现有 API
    init,
    get,
    set,
    update,
    subscribe,
    unsubscribe,
    persist,
    restore,
    reset,
    setImages,
    getImageById,
    toggleImageSelection,
    toggleImageStar,
    getSelectedImages,
    getSelectedCount: () => state.culling.selectedCount,
    setCullingPreset,
    setSelectRatio,
    getSelectRatio,
    setCurrentImage,
    getCurrentImage,
    setArenaWinners,
    setArenaLosers,
    addAuditLog,
    defaultState: () => deepClone(defaultState),

    // 新增 API: Workflow 阶段图片管理（统一跨页数据接口）
    setWorkflowImages,
    getWorkflowImages,
    restoreWorkflowState,

    // 新增 API: 预设管理 (使用 mock-data.js 的 presets)
    getPreset: (presetId) => {
      const presetList = window.presets || [];
      return presetList.find(p => p.id === presetId) || presetList[0] || null;
    },
    getAllPresets: () => [...(window.presets || [])],

    // 新增 API: Mock 数据生成 (委托给 mock-data.js)
    generateMockImages: (count) => {
      if (typeof window.generateMockImages === 'function') {
        return window.generateMockImages(count);
      }
      return [];
    },
    getSampleImage: (index) => {
      if (typeof window.getSampleImage === 'function') {
        return window.getSampleImage(index);
      }
      const samples = window.sampleImages || [];
      return samples[index % samples.length] || null;
    },

    // 新增 API: 样本图片
    getSampleImages: () => [...(window.sampleImages || [])],

    // 新增 API: 项目上下文
    setCurrentProjectId,
    getCurrentProjectId,

    // 新增 API: 项目设置
    applyProjectSettings,

    // 新增 API: 跨页同步
    enableCrossPageSync,
    disableCrossPageSync
  };
})();

window.StateManager = StateManager;
