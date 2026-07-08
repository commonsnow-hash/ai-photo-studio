/**
 * AI Photo Studio - Project Manager
 * 项目管理模块：CRUD、导入导出、批量操作、回收站、置顶收藏、工作流进度
 */

const ProjectManager = (() => {
  const STORAGE_KEY = 'ai-studio-projects-v1';
  const CURRENT_KEY = 'ai-studio-current-project-v1';

  /**
   * 项目状态常量
   * @readonly
   * @enum {string}
   */
  const PROJECT_STATUS = {
    ACTIVE: 'active',
    COMPLETED: 'completed',
    ARCHIVED: 'archived',
    TRASHED: 'trashed'
  };

  /**
   * 项目类型常量
   * @readonly
   * @enum {string}
   */
  const PROJECT_TYPES = {
    WEDDING: 'wedding',
    PORTRAIT: 'portrait',
    EVENT: 'event',
    COMMERCIAL: 'commercial',
    OTHER: 'other'
  };

  /**
   * 工作流阶段
   * @readonly
   * @enum {string}
   */
  const WORKFLOW_STAGES = {
    IMPORT: 'import',
    CULLING: 'culling',
    ARENA: 'arena',
    RETOUCH: 'retouch',
    COLOR: 'color',
    DELIVERY: 'delivery'
  };

  let projects = [];
  let currentProjectId = null;
  const subscribers = new Set();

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

  function generateId() {
    return 'proj-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);
  }

  function defaultWorkflowProgress() {
    return {
      import: 0,
      culling: 0,
      arena: 0,
      retouch: 0,
      color: 0,
      delivery: 0
    };
  }

  // =====================
  // 持久化
  // =====================

  function loadFromStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        projects = JSON.parse(saved);
      }
      const current = localStorage.getItem(CURRENT_KEY);
      if (current) {
        currentProjectId = current;
      }
    } catch (e) {
      console.error('Failed to load projects:', e);
      projects = [];
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch (e) {
      console.error('Failed to save projects:', e);
    }
  }

  function saveCurrentToStorage() {
    try {
      if (currentProjectId) {
        localStorage.setItem(CURRENT_KEY, currentProjectId);
      } else {
        localStorage.removeItem(CURRENT_KEY);
      }
    } catch (e) {
      console.error('Failed to save current project:', e);
    }
  }

  function notify() {
    subscribers.forEach(cb => {
      try { cb(getState()); } catch (e) { console.error(e); }
    });
  }

  // =====================
  // 初始化
  // =====================

  /**
   * 初始化 ProjectManager，从 localStorage 加载数据
   */
  function init() {
    loadFromStorage();
    initSampleData();
    if (!currentProjectId && projects.length > 0) {
      const activeProjects = projects.filter(p => p.status !== PROJECT_STATUS.TRASHED);
      if (activeProjects.length > 0) {
        currentProjectId = activeProjects[0].id;
        saveCurrentToStorage();
      }
    }
  }

  /**
   * 初始化示例项目数据（仅在没有任何项目时创建）
   */
  function initSampleData() {
    const allProjects = projects.filter(p => p.status !== PROJECT_STATUS.TRASHED);
    if (allProjects.length > 0) {
      upgradeExistingProjects();
      return;
    }

    const sampleProjects = [
      {
        name: '张晨 & 李薇 婚礼跟拍',
        client: '张晨先生',
        type: PROJECT_TYPES.WEDDING,
        status: PROJECT_STATUS.ACTIVE,
        photoCount: 586,
        keepers: 128,
        tags: ['婚纱', '户外', '森系'],
        coverImage: '../assets/samples/photo-01.png',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/samples/photo-${String(i + 1).padStart(2, '0')}.png`),
        settings: {
          cullingPreset: 'score-based',
          retouchParams: {
            smoothStrength: 0.6,
            whitenStrength: 0.5,
            blemishSensitivity: 0.4,
            enhanceSharpness: 0.3,
            codeformerFidelity: 0.8,
            wbTemperature: 0.15,
            wbTint: 0.05
          },
          colorPreset: 'warm',
          colorParams: {
            strength: 0.6,
            skinProtect: 0.8,
            neutralProtect: 0.3,
            localConsistency: 0.6
          }
        }
      },
      {
        name: '王小姐 个人写真',
        client: '王雨桐',
        type: PROJECT_TYPES.PORTRAIT,
        status: PROJECT_STATUS.COMPLETED,
        photoCount: 245,
        keepers: 45,
        tags: ['人像', '室内', '复古'],
        coverImage: '../assets/projects/portrait-wang/portrait-01.jpg',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/portrait-wang/portrait-${String(i + 1).padStart(2, '0')}.jpg`),
        settings: {
          cullingPreset: 'portrait-optimized',
          retouchParams: {
            smoothStrength: 0.8,
            whitenStrength: 0.7,
            blemishSensitivity: 0.6,
            enhanceSharpness: 0.2,
            codeformerFidelity: 0.9,
            wbTemperature: -0.1,
            wbTint: 0
          },
          colorPreset: 'soft',
          colorParams: {
            strength: 0.4,
            skinProtect: 0.9,
            neutralProtect: 0.5,
            localConsistency: 0.8
          }
        }
      },
      {
        name: '2026 春季新品发布会',
        client: '风尚服饰有限公司',
        type: PROJECT_TYPES.COMMERCIAL,
        status: PROJECT_STATUS.ACTIVE,
        photoCount: 892,
        keepers: 210,
        tags: ['商业', '活动', '时装'],
        coverImage: '../assets/projects/event-2026-spring/event-01.jpg',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/event-2026-spring/event-${String(i + 1).padStart(2, '0')}.jpg`),
        settings: {
          cullingPreset: 'commercial',
          retouchParams: {
            smoothStrength: 0.3,
            whitenStrength: 0.4,
            blemishSensitivity: 0.3,
            enhanceSharpness: 0.7,
            codeformerFidelity: 0.6,
            wbTemperature: 0,
            wbTint: 0
          },
          colorPreset: 'vibrant',
          colorParams: {
            strength: 0.8,
            skinProtect: 0.5,
            neutralProtect: 0.2,
            localConsistency: 0.4
          }
        }
      }
    ];

    sampleProjects.forEach(p => {
      const project = createProjectInternal({
        name: p.name,
        client: p.client,
        type: p.type,
        tags: p.tags,
        coverImage: p.coverImage,
        imageLibrary: p.imageLibrary,
        settings: p.settings
      });
      updateStatsInternal(project.id, { photoCount: p.photoCount, keepers: p.keepers });
      if (p.status !== PROJECT_STATUS.ACTIVE) {
        updateProjectInternal(project.id, { status: p.status });
      }
    });

    saveToStorage();
  }

  /**
   * 升级现有项目数据（补充缺失字段）
   */
  function upgradeExistingProjects() {
    let needsSave = false;
    const projectUpgradeMap = {
      '张晨 & 李薇 婚礼跟拍': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/samples/photo-${String(i + 1).padStart(2, '0')}.png`),
        coverImage: '../assets/samples/photo-01.png',
        settings: {
          cullingPreset: 'score-based',
          retouchParams: {
            smoothStrength: 0.6,
            whitenStrength: 0.5,
            blemishSensitivity: 0.4,
            enhanceSharpness: 0.3,
            codeformerFidelity: 0.8,
            wbTemperature: 0.15,
            wbTint: 0.05
          },
          colorPreset: 'warm',
          colorParams: {
            strength: 0.6,
            skinProtect: 0.8,
            neutralProtect: 0.3,
            localConsistency: 0.6
          }
        }
      },
      '王小姐 个人写真': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/portrait-wang/portrait-${String(i + 1).padStart(2, '0')}.jpg`),
        coverImage: '../assets/projects/portrait-wang/portrait-01.jpg',
        settings: {
          cullingPreset: 'portrait-optimized',
          retouchParams: {
            smoothStrength: 0.8,
            whitenStrength: 0.7,
            blemishSensitivity: 0.6,
            enhanceSharpness: 0.2,
            codeformerFidelity: 0.9,
            wbTemperature: -0.1,
            wbTint: 0
          },
          colorPreset: 'soft',
          colorParams: {
            strength: 0.4,
            skinProtect: 0.9,
            neutralProtect: 0.5,
            localConsistency: 0.8
          }
        }
      },
      '2026 春季新品发布会': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/event-2026-spring/event-${String(i + 1).padStart(2, '0')}.jpg`),
        coverImage: '../assets/projects/event-2026-spring/event-01.jpg',
        settings: {
          cullingPreset: 'commercial',
          retouchParams: {
            smoothStrength: 0.3,
            whitenStrength: 0.4,
            blemishSensitivity: 0.3,
            enhanceSharpness: 0.7,
            codeformerFidelity: 0.6,
            wbTemperature: 0,
            wbTint: 0
          },
          colorPreset: 'vibrant',
          colorParams: {
            strength: 0.8,
            skinProtect: 0.5,
            neutralProtect: 0.2,
            localConsistency: 0.4
          }
        }
      }
    };

    projects.forEach(p => {
      const upgrade = projectUpgradeMap[p.name];
      if (!upgrade) return;

      let needsUpgrade = false;

      // 强制覆盖 imageLibrary 和 coverImage
      p.imageLibrary = upgrade.imageLibrary;
      p.coverImage = upgrade.coverImage;
      needsUpgrade = true;

      // 升级 settings（如果不存在或缺少关键字段）
      if (!p.settings || !p.settings.retouchParams || !p.settings.colorParams) {
        p.settings = p.settings || {};
        if (!p.settings.cullingPreset) p.settings.cullingPreset = upgrade.settings.cullingPreset;
        if (!p.settings.retouchParams) p.settings.retouchParams = upgrade.settings.retouchParams;
        if (!p.settings.colorPreset) p.settings.colorPreset = upgrade.settings.colorPreset;
        if (!p.settings.colorParams) p.settings.colorParams = upgrade.settings.colorParams;
        needsUpgrade = true;
      }

      if (needsUpgrade) {
        p.updatedAt = Date.now();
        needsSave = true;
      }
    });

    if (needsSave) {
      saveToStorage();
    }
  }

  /**
   * 内部创建项目（不触发通知，用于初始化）
   */
  function createProjectInternal(data) {
    const now = Date.now();
    const project = {
      id: generateId(),
      name: data.name || '未命名项目',
      client: data.client || '',
      type: data.type || PROJECT_TYPES.OTHER,
      description: data.description || '',
      createdAt: now,
      updatedAt: now,
      status: PROJECT_STATUS.ACTIVE,
      pinned: false,
      photoCount: 0,
      keepers: 0,
      coverImage: data.coverImage || '',
      settings: data.settings || {
        cullingPreset: 'wedding',
        retouchParams: {},
        colorPreset: 'cinematic'
      },
      tags: data.tags || [],
      imageLibrary: data.imageLibrary || [],
      workflowProgress: defaultWorkflowProgress()
    };
    projects.unshift(project);
    return project;
  }

  /**
   * 内部更新统计数据（不触发通知，用于初始化）
   */
  function updateStatsInternal(id, { photoCount, keepers } = {}) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    if (photoCount !== undefined) projects[idx].photoCount = photoCount;
    if (keepers !== undefined) projects[idx].keepers = keepers;
    return projects[idx];
  }

  /**
   * 内部更新项目（不触发通知，用于初始化）
   */
  function updateProjectInternal(id, updates) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    projects[idx] = { ...projects[idx], ...updates, updatedAt: Date.now() };
    return projects[idx];
  }

  /**
   * 订阅状态变化
   * @param {Function} callback - 回调函数
   * @returns {Function} 取消订阅函数
   */
  function subscribe(callback) {
    subscribers.add(callback);
    return () => subscribers.delete(callback);
  }

  // =====================
  // CRUD 操作
  // =====================

  /**
   * 创建新项目
   * @param {Object} data - 项目数据
   * @param {string} data.name - 项目名称
   * @param {string} [data.client] - 客户名称
   * @param {string} [data.type] - 项目类型
   * @param {string} [data.description] - 项目描述
   * @param {string[]} [data.tags] - 标签数组
   * @param {string} [data.coverImage] - 封面图片
   * @param {Object} [data.settings] - 项目设置
   * @returns {Object} 创建的项目对象
   */
  function createProject(data) {
    const timer = (window.Observability && window.Observability.time) ? window.Observability.time('project.create', { name: data.name, type: data.type }) : null;
    const now = Date.now();
    const project = {
      id: generateId(),
      name: data.name || '未命名项目',
      client: data.client || '',
      type: data.type || PROJECT_TYPES.OTHER,
      description: data.description || '',
      createdAt: now,
      updatedAt: now,
      status: PROJECT_STATUS.ACTIVE,
      pinned: false,
      photoCount: 0,
      keepers: 0,
      coverImage: data.coverImage || '',
      settings: data.settings || {
        cullingPreset: 'wedding',
        retouchParams: {},
        colorPreset: 'cinematic'
      },
      tags: data.tags || [],
      workflowProgress: defaultWorkflowProgress()
    };
    projects.unshift(project);
    saveToStorage();
    if (!currentProjectId) {
      currentProjectId = project.id;
      saveCurrentToStorage();
    }
    notify();
    if (timer) timer.end({ id: project.id, ok: true });
    return deepClone(project);
  }

  /**
   * 更新项目
   * @param {string} id - 项目 ID
   * @param {Object} updates - 更新字段
   * @returns {Object|null} 更新后的项目对象，未找到返回 null
   */
  function updateProject(id, updates) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    projects[idx] = { ...projects[idx], ...updates, updatedAt: Date.now() };
    saveToStorage();
    notify();
    return deepClone(projects[idx]);
  }

  /**
   * 删除项目（软删除，移入回收站）
   * @param {string} id - 项目 ID
   * @returns {boolean} 是否删除成功
   */
  function deleteProject(id) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) {
      if (window.Observability) window.Observability.report('project.delete.not_found', { id }, 'warning');
      return false;
    }
    if (window.Observability) window.Observability.report('project.delete', { id, name: projects[idx].name });
    projects[idx].status = PROJECT_STATUS.TRASHED;
    projects[idx].updatedAt = Date.now();
    if (currentProjectId === id) {
      const activeProjects = projects.filter(p => p.status !== PROJECT_STATUS.TRASHED);
      currentProjectId = activeProjects.length > 0 ? activeProjects[0].id : null;
      saveCurrentToStorage();
    }
    saveToStorage();
    notify();
    return true;
  }

  /**
   * 永久删除项目（不可恢复）
   * @param {string} id - 项目 ID
   * @returns {boolean} 是否删除成功
   */
  function purgeProject(id) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return false;
    projects.splice(idx, 1);
    if (currentProjectId === id) {
      currentProjectId = projects.length > 0 ? projects[0].id : null;
      saveCurrentToStorage();
    }
    saveToStorage();
    notify();
    return true;
  }

  /**
   * 从回收站恢复项目
   * @param {string} id - 项目 ID
   * @returns {Object|null} 恢复后的项目对象，未找到返回 null
   */
  function restoreProject(id) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    projects[idx].status = PROJECT_STATUS.ACTIVE;
    projects[idx].updatedAt = Date.now();
    saveToStorage();
    notify();
    return deepClone(projects[idx]);
  }

  /**
   * 获取项目
   * @param {string} id - 项目 ID
   * @returns {Object|null} 项目对象，未找到返回 null
   */
  function getProject(id) {
    const project = projects.find(p => p.id === id);
    return project ? deepClone(project) : null;
  }

  /**
   * 获取所有项目
   * @param {string} [filter='all'] - 过滤条件: all, active, completed, archived, trashed
   * @param {Object} [options] - 选项
   * @param {boolean} [options.sortByPinned=true] - 是否按置顶排序
   * @returns {Object[]} 项目数组
   */
  function getAllProjects(filter = 'all', options = {}) {
    let result = [...projects];

    if (filter !== 'all') {
      result = result.filter(p => p.status === filter);
    } else {
      result = result.filter(p => p.status !== PROJECT_STATUS.TRASHED);
    }

    const sortByPinned = options.sortByPinned !== false;
    if (sortByPinned) {
      result.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.updatedAt - a.updatedAt;
      });
    } else {
      result.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    return deepClone(result);
  }

  /**
   * 获取回收站中的项目
   * @returns {Object[]} 回收站项目数组
   */
  function getTrashedProjects() {
    return getAllProjects(PROJECT_STATUS.TRASHED);
  }

  /**
   * 获取当前项目
   * @returns {Object|null} 当前项目对象
   */
  function getCurrentProject() {
    if (!currentProjectId) return null;
    return getProject(currentProjectId);
  }

  /**
   * 设置当前项目
   * @param {string} id - 项目 ID
   * @returns {boolean} 是否设置成功
   */
  function setCurrentProject(id) {
    const project = getProject(id);
    if (!project) return false;
    
    const oldProjectId = currentProjectId;
    currentProjectId = id;
    saveCurrentToStorage();
    
    if (oldProjectId !== id) {
      clearWorkflowSessionData();
    }
    
    notify();
    return true;
  }

  /**
   * 清理工作流相关的 sessionStorage 数据
   * 项目切换时调用，确保页面内容随新项目更新
   */
  function clearWorkflowSessionData() {
    const keysToClear = [
      'workflow.arena.images',
      'workflow.retouch.images',
      'workflow.color.images',
      'workflow.completedSteps',
      'workflow.currentStep',
      'arenaImages',
      'retouchImages',
      'colorImages',
      'colorSource',
      'selectedImages',
      'winners',
      'cullingImages',
      'colorGradedImages'
    ];
    
    keysToClear.forEach(key => {
      try {
        sessionStorage.removeItem(key);
      } catch (e) {
        console.warn(`Failed to clear sessionStorage key: ${key}`, e);
      }
    });
    
    if (window.StateManager && StateManager.reset) {
      StateManager.reset();
    }
  }

  // =====================
  // 归档操作
  // =====================

  /**
   * 归档项目
   * @param {string} id - 项目 ID
   * @returns {Object|null} 更新后的项目对象
   */
  function archiveProject(id) {
    return updateProject(id, { status: PROJECT_STATUS.ARCHIVED });
  }

  /**
   * 取消归档
   * @param {string} id - 项目 ID
   * @returns {Object|null} 更新后的项目对象
   */
  function unarchiveProject(id) {
    return updateProject(id, { status: PROJECT_STATUS.ACTIVE });
  }

  // =====================
  // 置顶/收藏
  // =====================

  /**
   * 切换项目置顶状态
   * @param {string} id - 项目 ID
   * @returns {boolean|null} 新的置顶状态，未找到返回 null
   */
  function togglePinned(id) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    projects[idx].pinned = !projects[idx].pinned;
    projects[idx].updatedAt = Date.now();
    saveToStorage();
    notify();
    return projects[idx].pinned;
  }

  // =====================
  // 统计数据
  // =====================

  /**
   * 更新项目统计数据
   * @param {string} id - 项目 ID
   * @param {Object} stats - 统计数据
   * @param {number} [stats.photoCount] - 照片数量
   * @param {number} [stats.keepers] - 精修数量
   * @returns {Object|null} 更新后的项目对象
   */
  function updateStats(id, { photoCount, keepers } = {}) {
    const updates = {};
    if (photoCount !== undefined) updates.photoCount = photoCount;
    if (keepers !== undefined) updates.keepers = keepers;
    return updateProject(id, updates);
  }

  // =====================
  // 工作流进度
  // =====================

  /**
   * 更新工作流阶段进度
   * @param {string} id - 项目 ID
   * @param {string} stage - 阶段: import, culling, arena, retouch, color, delivery
   * @param {number} value - 进度值 0-100
   * @returns {Object|null} 更新后的进度对象
   */
  function updateWorkflowProgress(id, stage, value) {
    const idx = projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    if (!projects[idx].workflowProgress) {
      projects[idx].workflowProgress = defaultWorkflowProgress();
    }
    const clampedValue = Math.max(0, Math.min(100, value));
    projects[idx].workflowProgress[stage] = clampedValue;
    projects[idx].updatedAt = Date.now();
    saveToStorage();
    notify();
    return deepClone(projects[idx].workflowProgress);
  }

  /**
   * 获取工作流进度
   * @param {string} id - 项目 ID
   * @returns {Object|null} 进度对象，未找到返回 null
   */
  function getWorkflowProgress(id) {
    const project = projects.find(p => p.id === id);
    if (!project) return null;
    if (!project.workflowProgress) {
      project.workflowProgress = defaultWorkflowProgress();
    }
    return deepClone(project.workflowProgress);
  }

  // =====================
  // 导入导出
  // =====================

  /**
   * 导出单个项目为 JSON 对象
   * @param {string} id - 项目 ID
   * @returns {Object|null} 项目 JSON 对象，未找到返回 null
   */
  function exportProject(id) {
    const project = projects.find(p => p.id === id);
    if (!project) return null;
    return deepClone(project);
  }

  /**
   * 导出所有项目为 JSON 数组
   * @returns {Object[]} 所有项目的 JSON 数组
   */
  function exportAllProjects() {
    return deepClone(projects);
  }

  /**
   * 导入项目
   * @param {Object|Object[]} jsonData - 项目 JSON 对象或数组
   * @param {Object} [options] - 选项
   * @param {boolean} [options.overwrite=false] - 是否覆盖已有 ID 的项目
   * @returns {Object[]} 导入的项目数组
   */
  function importProject(jsonData, options = {}) {
    const overwrite = options.overwrite || false;
    const imported = [];
    const items = Array.isArray(jsonData) ? jsonData : [jsonData];

    items.forEach(item => {
      if (!item || typeof item !== 'object') return;
      
      const existingIdx = projects.findIndex(p => p.id === item.id);
      
      if (existingIdx !== -1 && overwrite) {
        projects[existingIdx] = { ...deepClone(item), updatedAt: Date.now() };
        imported.push(deepClone(projects[existingIdx]));
      } else if (existingIdx === -1) {
        const newProject = {
          ...deepClone(item),
          id: generateId(),
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        projects.unshift(newProject);
        imported.push(deepClone(newProject));
      }
    });

    if (imported.length > 0) {
      saveToStorage();
      notify();
    }

    return imported;
  }

  // =====================
  // 项目复制
  // =====================

  /**
   * 复制项目（复制名称、设置、标签，不复制照片数据）
   * @param {string} id - 源项目 ID
   * @returns {Object|null} 新复制的项目对象，未找到源项目返回 null
   */
  function duplicateProject(id) {
    const source = projects.find(p => p.id === id);
    if (!source) return null;

    const now = Date.now();
    const newProject = {
      id: generateId(),
      name: source.name + ' (副本)',
      client: source.client || '',
      type: source.type || PROJECT_TYPES.OTHER,
      description: source.description || '',
      createdAt: now,
      updatedAt: now,
      status: PROJECT_STATUS.ACTIVE,
      pinned: false,
      photoCount: 0,
      keepers: 0,
      coverImage: source.coverImage || '',
      settings: deepClone(source.settings || {}),
      tags: [...(source.tags || [])],
      workflowProgress: defaultWorkflowProgress()
    };

    projects.unshift(newProject);
    saveToStorage();
    notify();
    return deepClone(newProject);
  }

  // =====================
  // 批量操作
  // =====================

  /**
   * 批量删除项目（软删除）
   * @param {string[]} ids - 项目 ID 数组
   * @returns {number} 成功删除的数量
   */
  function batchDelete(ids) {
    let count = 0;
    ids.forEach(id => {
      const idx = projects.findIndex(p => p.id === id);
      if (idx !== -1) {
        projects[idx].status = PROJECT_STATUS.TRASHED;
        projects[idx].updatedAt = Date.now();
        count++;
      }
    });
    if (count > 0) {
      if (ids.includes(currentProjectId)) {
        const activeProjects = projects.filter(p => p.status !== PROJECT_STATUS.TRASHED);
        currentProjectId = activeProjects.length > 0 ? activeProjects[0].id : null;
        saveCurrentToStorage();
      }
      saveToStorage();
      notify();
    }
    return count;
  }

  /**
   * 批量归档项目
   * @param {string[]} ids - 项目 ID 数组
   * @returns {number} 成功归档的数量
   */
  function batchArchive(ids) {
    let count = 0;
    ids.forEach(id => {
      const idx = projects.findIndex(p => p.id === id);
      if (idx !== -1 && projects[idx].status !== PROJECT_STATUS.TRASHED) {
        projects[idx].status = PROJECT_STATUS.ARCHIVED;
        projects[idx].updatedAt = Date.now();
        count++;
      }
    });
    if (count > 0) {
      saveToStorage();
      notify();
    }
    return count;
  }

  /**
   * 批量更新标签
   * @param {string[]} ids - 项目 ID 数组
   * @param {string[]} tags - 标签数组
   * @param {Object} [options] - 选项
   * @param {string} [options.mode='replace'] - 模式: replace, add, remove
   * @returns {number} 成功更新的数量
   */
  function batchUpdateTags(ids, tags, options = {}) {
    const mode = options.mode || 'replace';
    let count = 0;

    ids.forEach(id => {
      const idx = projects.findIndex(p => p.id === id);
      if (idx === -1) return;

      let currentTags = projects[idx].tags || [];
      
      if (mode === 'replace') {
        currentTags = [...tags];
      } else if (mode === 'add') {
        tags.forEach(tag => {
          if (!currentTags.includes(tag)) {
            currentTags.push(tag);
          }
        });
      } else if (mode === 'remove') {
        currentTags = currentTags.filter(t => !tags.includes(t));
      }

      projects[idx].tags = currentTags;
      projects[idx].updatedAt = Date.now();
      count++;
    });

    if (count > 0) {
      saveToStorage();
      notify();
    }
    return count;
  }

  // =====================
  // 状态与搜索
  // =====================

  /**
   * 获取完整状态
   * @returns {Object} 状态对象
   */
  function getState() {
    return {
      projects: deepClone(projects),
      currentProjectId,
      currentProject: getCurrentProject()
    };
  }

  /**
   * 搜索项目
   * @param {string} query - 搜索关键词
   * @returns {Object[]} 匹配的项目数组
   */
  function searchProjects(query) {
    if (!query) return getAllProjects();
    const q = query.toLowerCase();
    return projects
      .filter(p => p.status !== PROJECT_STATUS.TRASHED)
      .filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.client && p.client.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
      )
      .sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.updatedAt - a.updatedAt;
      })
      .map(p => deepClone(p));
  }

  // =====================
  // 公开 API
  // =====================

  return {
    // 常量
    PROJECT_STATUS,
    PROJECT_TYPES,
    WORKFLOW_STAGES,

    // 初始化与订阅
    init,
    subscribe,

    // CRUD
    createProject,
    updateProject,
    deleteProject,
    purgeProject,
    restoreProject,
    getProject,
    getAllProjects,
    getTrashedProjects,
    getCurrentProject,
    setCurrentProject,

    // 归档
    archiveProject,
    unarchiveProject,

    // 置顶
    togglePinned,

    // 统计
    updateStats,

    // 工作流进度
    updateWorkflowProgress,
    getWorkflowProgress,

    // 导入导出
    exportProject,
    exportAllProjects,
    importProject,

    // 复制
    duplicateProject,

    // 批量操作
    batchDelete,
    batchArchive,
    batchUpdateTags,

    // 状态与搜索
    getState,
    searchProjects,

    // 工作流数据清理
    clearWorkflowSessionData
  };
})();

window.ProjectManager = ProjectManager;
