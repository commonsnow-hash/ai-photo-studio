/**
 * AI Photo Studio - Constants
 * 统一常量定义 - 消除魔法数字
 */

const APP_CONSTANTS = {
  // =====================
  // 选片配置
  // =====================
  CULLING: {
    DEFAULT_SELECT_RATIO: 0.7,      // 默认选片比例 (70%)
    MIN_KEEP_COUNT: 6,              // 最少保留数量
    MAX_PREVIEW_IMAGES: 20,         // 最大预览图片数
    DEFAULT_PREVIEW_COUNT: 16,      // 默认预览数量
    PRESETS: ['wedding', 'portrait', 'event']
  },

  // =====================
  // 照片去重配置
  // =====================
  ARENA: {
    IMAGES_PER_GROUP: 4,            // 每组图片数
    MIN_GROUP_SIZE: 2,               // 最小组大小
    MAX_GROUP_COUNT: 10,             // 最大组数
    KEEP_RATIO: 0.6,                // 保留比例 (60%)
    MIN_KEEP_PER_GROUP: 2            // 每组最少保留数
  },

  // =====================
  // 精修配置
  // =====================
  RETOUCH: {
    STEPS: [
      'import',
      'blemish',
      'skin_smooth',
      'whitening',
      'face_enhance',
      'codeformer',
      'white_balance',
      'exposure',
      'color_correct',
      'sharpness',
      'split_tone'
    ],
    DEFAULT_SMOOTH_STRENGTH: 0.5,
    DEFAULT_WHITEN_STRENGTH: 0.2,
    DEFAULT_BLEMISH_SENSITIVITY: 0.5,
    DEFAULT_ENHANCE_SHARPNESS: 0.4,
    DEFAULT_CF_FIDELITY: 0.7
  },

  // =====================
  // 调色配置
  // =====================
  COLOR: {
    ALGORITHMS: ['auto', 'reinhard', 'histogram3d', 'ot1d', 'mkl'],
    PRESETS: [
      'warm_portrait',   // 暖调人像
      'cool_film',       // 冷调胶片
      'vintage',         // 复古棕调
      'cinematic',       // 电影青橙
      '日系清新',        // 日系清新
      'bw_classic'       // 黑白经典
    ],
    DEFAULT_STRENGTH: 0.7,
    DEFAULT_SKIN_PROTECT: 0.6,
    DEFAULT_NEUTRAL_PROTECT: 0.4,
    DEFAULT_LOCAL_CONSISTENCY: 0.5,
    MAX_AUDIT_LOG_SIZE: 50
  },

  // =====================
  // 工作流配置
  // =====================
  WORKFLOW: {
    STAGES: ['scan', 'cull', 'arena', 'decode', 'retouch', 'color', 'render'],
    SCAN_FAIL_RATE: 0.03,           // 扫描失败率 (3%)
    DEFAULT_BATCH_SIZE: 10,          // 默认批量大小
    PROGRESS_UPDATE_INTERVAL: 100,   // 进度更新间隔 (ms)
    ESTIMATED_TIME_PER_IMAGE: 2000   // 每张图片预估时间 (ms)
  },

  // =====================
  // UI 配置
  // =====================
  UI: {
    TOAST_DURATION: 2000,            // Toast 显示时长 (ms)
    TOAST_DURATION_LONG: 4000,       // 长 Toast 显示时长 (ms)
    DEBOUNCE_DELAY: 300,             // 防抖延迟 (ms)
    ANIMATION_DURATION: 300,          // 动画时长 (ms)
    SIDEBAR_WIDTH: 320,              // 侧边栏宽度 (px)
    GRID_COLUMNS: 4,                // 缩略图网格列数
    MIN_TOUCH_TARGET: 44             // 最小触摸目标 (px)
  },

  // =====================
  // 存储配置
  // =====================
  STORAGE: {
    PREFIX: 'ai-studio_',
    STATE_KEY: 'ai-studio-demo-state-v2',
    PERSIST_DELAY: 500              // 持久化延迟 (ms)
  },

  // =====================
  // 文件类型
  // =====================
  FILE_TYPES: {
    IMAGE: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'],
    RAW: ['raw', 'nef', 'cr2', 'cr3', 'arw', 'dng', 'rw2', 'orf'],
    ALL: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'raw', 'nef', 'cr2', 'cr3', 'arw', 'dng', 'rw2', 'orf']
  }
};

// 冻结常量对象，防止意外修改
Object.freeze(APP_CONSTANTS.CULLING);
Object.freeze(APP_CONSTANTS.ARENA);
Object.freeze(APP_CONSTANTS.RETOUCH);
Object.freeze(APP_CONSTANTS.COLOR);
Object.freeze(APP_CONSTANTS.WORKFLOW);
Object.freeze(APP_CONSTANTS.UI);
Object.freeze(APP_CONSTANTS.STORAGE);
Object.freeze(APP_CONSTANTS.FILE_TYPES);
Object.freeze(APP_CONSTANTS);

// 导出到全局
window.APP_CONSTANTS = APP_CONSTANTS;
