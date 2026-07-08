# 05 - 模块详解

> **范围：** 14 业务引擎 + 3 通用组件 + 3 页面增强模块

---

## 1. 总览

```
js/
├── modules/           14 个业务引擎
│   ├── workflow-engine.js      21,876 B  ★★★★★
│   ├── compare-view.js         38,852 B  ★★★★★
│   ├── client-gallery.js       29,703 B  ★★★★
│   ├── shortcut-manager.js     26,741 B  ★★★★
│   ├── project-manager.js      19,106 B  ★★★★
│   ├── exif-reader.js          14,124 B  ★★★
│   ├── watermark-tool.js       10,387 B  ★★★
│   ├── arena-manager.js         9,591 B  ★★★
│   ├── color-engine.js          7,871 B  ★★★
│   ├── file-manager.js          7,981 B  ★★★
│   ├── culling-engine.js        7,981 B  ★★★
│   ├── reference-presets.js     8,004 B  ★★★
│   ├── retouch-engine.js        8,440 B  ★★★
│   └── filter-sort.js           6,385 B  ★★
│
├── components/        3 个通用组件
│   ├── batch-panel.js          12,430 B
│   ├── project-context.js       5,081 B
│   └── step-indicator.js        4,634 B
│
└── enhance/           3 个页面增强
    ├── culling-enhance.js      16,639 B
    ├── colorgrade-enhance.js    5,983 B
    └── workflow-enhance.js     20,261 B
```

---

## 2. 业务引擎（14 个）

### 2.1 WorkflowEngine（★ P0 — 批量流水线核心）

**位置**：`js/modules/workflow-engine.js` (21,876 B)

**职责**：P0-P6 七阶段批量流水线编排、状态机、进度追踪、结果管理。

**核心 API**：

```js
const WorkflowEngine = (() => {
  const STAGES = [
    { id: 'scan', name: '扫描解码', weight: 0.05, ... },
    { id: 'cull', name: '智能选片', weight: 0.15, ... },
    { id: 'arena', name: 'Arena 对决', weight: 0.12, ... },
    { id: 'decode', name: '高清解码', weight: 0.08, ... },
    { id: 'retouch', name: '照片精修', weight: 0.25, ... },
    { id: 'color', name: 'AI 调色', weight: 0.20, ... },
    { id: 'render', name: '渲染输出', weight: 0.15, ... }
  ];

  const ENGINE_STATES = {
    IDLE, RUNNING, PAUSED, COMPLETED, ERROR, CANCELLED
  };

  return {
    start(config),          // 启动流水线
    pause(),                // 暂停
    resume(),               // 恢复
    cancel(),               // 取消
    getState(),             // 当前状态
    getStageProgress(id),   // 单阶段进度
    getOverallProgress(),   // 总体进度
    getResults(),           // 处理结果
    getFailures(),          // 失败列表
    onProgress(callback),   // 进度回调
    onStageComplete(cb),    // 阶段完成回调
  };
})();
```

**关键设计**：
- 7 阶段**权重配置**（精确控制总进度计算）
- 状态机覆盖暂停/恢复/取消/错误 4 种异常
- 内部用 promise + async/await 串行

### 2.2 CompareView（★ P0 — 多图对比）

**位置**：`js/modules/compare-view.js` (38,852 B)

**职责**：2 图/4 图/Survey 模式、同步缩放/平移、放大镜。

**核心 API**：

```js
const CompareView = (() => {
  const Mode = {
    SPLIT_H: 'split_h',     // 左右分割
    SPLIT_V: 'split_v',     // 上下分割
    OVERLAY: 'overlay',     // 叠加（透明度滑块）
    GRID_4: 'grid_4',       // 4 宫格
    SURVEY: 'survey'        // 多图轮询
  };

  return {
    open(photos, mode),        // 打开对比
    close(),                   // 关闭
    setMode(mode),             // 切换模式
    setSplitPosition(percent), // 分割位置
    setOverlayOpacity(percent),// 叠加透明度
    setScale(scale),           // 缩放
    pan(dx, dy),               // 平移
    setLoupe(active, size, zoom), // 放大镜
    on(event, callback),       // 事件
  };
})();
```

**关键设计**：
- 5 种模式覆盖专业修图师场景
- 同步缩放 (0.1x-8x) + 拖拽
- 放大镜 (loupe, 200px 默认, 2x 默认 zoom) — 仿 Lightroom 体验

### 2.3 ClientGallery（★ P0 — 客户选片导出）

**位置**：`js/modules/client-gallery.js` (29,703 B)

**职责**：生成单文件 HTML 客户选片页面（含 base64 内嵌图片）。

**核心 API**：

```js
const ClientGallery = (() => {
  const DEFAULT_OPTIONS = {
    projectName: '未命名项目',
    clientName: '客户',
    password: '',             // （无实际校验）
    showWatermark: false,
    allowDownload: false,
    watermarkText: ''
  };

  return {
    exportGallery(images, options),  // 导出单文件 HTML
    importSelections(htmlString),    // 从客户选片 HTML 反向导入
    imageToBase64(src),              // 单图转 base64
    thumbnailToBase64(src, maxSize), // 缩略图 base64
  };
})();
```

**关键设计**：
- 单文件 HTML 自包含（图片 base64 嵌入）— 客户打开即可选
- 反向导入：客户选完后把 HTML 发回，导入结果
- ⚠ **password 字段无实际校验**（demo 性质）

### 2.4 ShortcutManager（★ P0 — 快捷键管理）

**位置**：`js/modules/shortcut-manager.js` (26,741 B)

**职责**：全局快捷键注册中心、作用域管理、3 套预设、帮助面板。

**3 套方案**：

| 方案 | 适用 |
|------|------|
| `default` | AI Studio 原生 |
| `lightroom` | Adobe Lightroom 经典 |
| `captureone` | Capture One 专业 |

**核心 API**：

```js
const ShortcutManager = (() => {
  const SCOPES = ['global', 'culling', 'arena', 'retouching', 'colorgrading', 'workflow'];

  return {
    register(scope, keys, action, description),
    unregister(scope, keys),
    switchScheme(schemeId),
    getCurrentScheme(),
    on(event, callback),  // press/release/help
    showHelp(),           // 弹出帮助面板
    loadFromStorage(),
    saveToStorage(),
  };
})();
```

**核心快捷键**（default 方案）：

| Scope | Keys | Action |
|-------|------|--------|
| global | `CmdOrCtrl+O` | 导入照片 |
| global | `CmdOrCtrl+Z` | 撤销 |
| global | `CmdOrCtrl+Shift+Z` | 重做 |
| global | `?` | 快捷键帮助 |
| global | `1-5` | 1-5 星 |
| culling | `→` / `Space` | 下一张 |
| culling | `←` | 上一张 |
| culling | `P` | 标记保留 |
| culling | `X` | 标记删除 |
| culling | `U` | 标记待定 |
| culling | `C` | 对比视图 |
| culling | `Z` | 放大 100% |
| culling | `G` | 网格视图 |
| culling | `L` | 放大视图 |

### 2.5 ProjectManager（★ P0 — 项目 CRUD）

**位置**：`js/modules/project-manager.js` (19,106 B)

**职责**：项目生命周期管理、CRUD、回收站、置顶收藏、跨页同步。

**核心 API**：

```js
const ProjectManager = (() => {
  const PROJECT_STATUS = { ACTIVE, COMPLETED, ARCHIVED, TRASHED };
  const PROJECT_TYPES = { WEDDING, PORTRAIT, EVENT, COMMERCIAL, OTHER };
  const WORKFLOW_STAGES = { IMPORT, CULLING, ARENA, RETOUCH, COLOR, DELIVERY };

  return {
    init(),
    getAllProjects(status = 'all'),
    getProject(id),
    getCurrentProject(),
    setCurrentProject(id),
    createProject(data),
    updateProject(id, updates),
    deleteProject(id),         // 软删
    restoreProject(id),
    permanentlyDelete(id),
    toggleStar(id),
    search(query),
    subscribe(callback),
  };
})();
```

**关键设计**：
- **4 种状态机**：active/completed/archived/trashed（完整生命周期）
- **软删除**：trashed 状态可恢复
- **subscribe()**：项目变更触发订阅

### 2.6 ExifReader（★ P1 — EXIF 解析）

**位置**：`js/modules/exif-reader.js` (14,124 B)

**职责**：轻量级 JPEG EXIF 解析、LRU 缓存、格式化显示。

**支持的 EXIF tag**（10 个）：

```js
const TAGS = {
  0x010F: 'Make', 0x0110: 'Model',
  0x829D: 'FNumber', 0x829A: 'ExposureTime',
  0x8827: 'ISOSpeedRatings', 0x920A: 'FocalLength',
  0x9003: 'DateTimeOriginal', 0xA434: 'LensModel',
  0x9207: 'MeteringMode', 0x9209: 'Flash'
};
```

**核心 API**：

```js
ExifReader.read(file)         // 从 File 对象读取
ExifReader.readFromUrl(url)   // 从 URL 读取
ExifReader.formatFNumber(value)
ExifReader.formatExposureTime(value)
ExifReader.clearCache()
```

**关键设计**：
- **LRU 缓存 200 条**（避免重复解析）
- 轻量化（14KB） — 不依赖 exif-js 等大库
- 测光模式/闪光模式有中文翻译表

### 2.7 WatermarkTool（★ P1 — 水印）

**位置**：`js/modules/watermark-tool.js` (10,387 B)

**职责**：文字/图片水印、9 宫格位置、平铺模式、Canvas 合成、配置管理。

**9 宫格位置**：

```
top-left    top-center    top-right
middle-left  center       middle-right
bottom-left bottom-center bottom-right
```

**平铺模式**（防盗图）：
```js
tile: {
  enabled: false,
  spacingX: 150,
  spacingY: 150,
  rotation: -30    // 默认 -30° 倾斜，更难裁切
}
```

**核心 API**：

```js
WatermarkTool.apply(canvas, config)   // 在 canvas 上应用水印
WatermarkTool.getDefaultConfig()      // 默认配置
WatermarkTool.saveConfig(name, config)
WatermarkTool.loadConfig(name)
WatermarkTool.listConfigs()
```

### 2.8 ArenaManager（★ P1 — Arena 对决）

**位置**：`js/modules/arena-manager.js` (9,591 B)

**职责**：分组、7 种决策、撤销/重做、自动决策。

**核心 API**：

```js
ArenaManager.createGroups(images, imagesPerGroup = 4)
ArenaManager.getCurrentPair()
ArenaManager.decide(type)             // 7 种决策
ArenaManager.undo()
ArenaManager.redo()
ArenaManager.skip()
ArenaManager.getWinners()
ArenaManager.getLosers()
ArenaManager.getProgress()
ArenaManager.autoDecide(confidence)   // AI 自动决策
```

**7 种决策**（`DecisionType`）：
- `left` / `right` — 保留单边
- `both_keep` / `both_drop` — 都保留/都不保留
- `kick_left` / `kick_right` — 去掉单边
- `skip` — 跳过当前对

**Unified Undo/Redo**：

```js
undoStack: [{ type, leftId, rightId, decision, timestamp }]
redoStack: [...]
```

### 2.9 ColorEngine（★ P1 — AI 调色）

**位置**：`js/modules/color-engine.js` (7,871 B)

**职责**：5 种算法、ROI 蒙版、LUT 导出、6 种预设。

**5 种算法**：
- `auto` / `reinhard` / `histogram3d` / `ot1d` / `mkl`

**6 种预设**（reference-presets.js 共享）：
- `cinematic` / `japanese` / `film` / `vintage` / `bw` / `warm_portrait`

**核心 API**：

```js
ColorEngine.applyColorGrading(canvas, algorithm, params)
ColorEngine.exportLUT(algorithm, params)   // .cube 文件
ColorEngine.getAlgorithms()
ColorEngine.getPresets()
ColorEngine.setROI(canvas, region)          // ROI 蒙版
```

### 2.10 FileManager（★ P1 — 文件系统）

**位置**：`js/modules/file-manager.js` (7,981 B)

**职责**：文件夹选择（FS API 优先）、拖拽上传、预览生成、内存管理。

**核心 API**：

```js
FileManager.pickFolder()         // 用户选文件夹 → files[]
FileManager.pickFiles()          // 用户选多文件
FileManager.handleDrop(event)    // 拖拽上传
FileManager.previewUrl(file)     // 生成预览 blob URL
FileManager.releasePreview(url)  // 释放 blob URL
FileManager.isImageFile(filename)
```

**关键设计**：
- **File System Access API 优先**（Chrome/Edge）
- **webkitdirectory 降级**（Safari/Firefox）
- **blob URL 内存管理**：用完释放，避免泄漏

### 2.11 CullingEngine（★ P1 — 智能选片）

**位置**：`js/modules/culling-engine.js` (7,981 B)

**职责**：7 阶段管线、3 预设、评分算法、权重管理。

**7 阶段**：
```
decode → prescreen → face → depthQuality → dedup → aesthetic → rank
```

**3 预设**（不同权重）：

```js
wedding: { quality: 0.25, face: 0.35, uniqueness: 0.15, aesthetic: 0.25 }
portrait: { quality: 0.30, face: 0.40, uniqueness: 0.10, aesthetic: 0.20 }
event: { ... }
```

**核心 API**：

```js
CullingEngine.run(images, preset)   // 跑全管线
CullingEngine.runPhase(phase, images)  // 跑单阶段
CullingEngine.getPreset(id)
CullingEngine.getAllPresets()
CullingEngine.scoreImage(image)
```

### 2.12 ReferencePresets（★ P2 — 风格预设库）

**位置**：`js/modules/reference-presets.js` (8,004 B)

**职责**：内置调色风格 + 用户自定义预设 + 事件系统。

**内置预设**（每个含 thumbnail 渐变预览）：

| ID | Name | 描述 |
|----|------|------|
| `cinematic` | 电影感 | 暗调、高对比、青橙色调 |
| `japanese` | 日系小清新 | 明亮、低对比、偏青 |
| `film` | 复古胶片 | 颗粒感、暖调、柔化 |
| `vintage` | 复古棕调 | — |
| `bw` | 黑白经典 | — |
| `warm_portrait` | 暖调人像 | — |

**核心 API**：

```js
ReferencePresets.getBuiltin()         // 6 个内置
ReferencePresets.getAll()             // 内置 + 自定义
ReferencePresets.getById(id)
ReferencePresets.saveCustom(preset)
ReferencePresets.deleteCustom(id)
ReferencePresets.subscribe(callback)
```

### 2.13 RetouchEngine（★ P1 — 照片精修）

**位置**：`js/modules/retouch-engine.js` (8,440 B)

**职责**：11 步精修管线、参数管理、Canvas 效果。

**11 步**：
```
import → blemish → skin_smooth → whitening → face_enhance
       → codeformer → white_balance → exposure → color_correct
       → sharpness → split_tone
```

**核心 API**：

```js
RetouchEngine.applyRetouch(canvas, params, enabledSteps)
RetouchEngine.getDefaultParams()
RetouchEngine.getSteps()
RetouchEngine.getDefaultSteps()
RetouchEngine.setParam(key, value)
```

### 2.14 FilterSort（★ P2 — 筛选排序）

**位置**：`js/modules/filter-sort.js` (6,385 B)

**职责**：多维度筛选、灵活排序、预设管理。

**5 排序键**：
- `filename` / `captureTime` / `score` / `size` / `random`

**筛选维度**：scoreMin/scoreMax/stars/formats/hasFace/tags

**核心 API**：

```js
FilterSort.filter(images, filterState)
FilterSort.sort(images, sortKey, ascending)
FilterSort.getDefaultFilter()
FilterSort.savePreset(name, state)
FilterSort.loadPreset(name)
FilterSort.listPresets()
```

---

## 3. 通用组件（3 个）

### 3.1 BatchPanel

**位置**：`js/components/batch-panel.js` (12,430 B)
**形态**：class
**职责**：批量处理面板（标题 + 进度条 + 缩略图网格 + 操作按钮）

```js
class BatchPanel {
  constructor(options) {
    // options: { container, title, images, actionLabel, nextLabel, ... }
    // callbacks: onStart, onProgress, onComplete, onImageClick, onNext
  }
  _render()
  _bindEvents()
  setProgress(percent)
  setSelectedIndex(index)
  setStatus(status)  // idle/processing/done/error
  appendImage(src)
  clearImages()
}
```

### 3.2 ProjectContext

**位置**：`js/components/project-context.js` (5,081 B)
**形态**：IIFE
**职责**：Header 项目下拉（当前项目 + 最近项目 + 管理入口）

```js
const ProjectContext = (() => {
  function init()    // 初始化（自动调用）
  function render()
  function updateDisplay()
  function bindEvents()
  return { init };
})();
```

**行为**：
- 监听 `storage` event 实时同步
- 订阅 `ProjectManager.subscribe()`
- 渲染当前项目名 + 状态徽章

### 3.3 StepIndicator

**位置**：`js/components/step-indicator.js` (4,634 B)
**形态**：class
**职责**：步骤指示器（工作流当前进度）

```js
class StepIndicator {
  constructor(options) {
    // options: { container, steps, currentStep, completedSteps, onStepClick }
  }
  _render()
  setCurrentStep(stepKey)
  markCompleted(stepKey)
  setSteps(newSteps)
  on(event, callback)
}
```

**默认步骤**：
```
culling → arena → retouch → color → done
```

---

## 4. 页面增强模块（3 个）

> 这些模块**注入**到特定业务页面的 DOM 上，添加额外功能。

### 4.1 CullingEnhance

**位置**：`js/enhance/culling-enhance.js` (16,639 B)
**目标页面**：culling.html
**注入位置**：`.culling-left` 侧栏

**功能**：
1. **筛选面板**：评分范围、星级、格式、人脸筛选
2. **EXIF 面板**：相机参数
3. **对比按钮**：调起 CompareView
4. **快捷键**：注册 culling 作用域

### 4.2 ColorgradeEnhance

**位置**：`js/enhance/colorgrade-enhance.js` (5,983 B)
**目标页面**：colorgrading.html
**注入位置**：`.color-left-panel` 侧栏

**功能**：
1. **风格预设库**：6 缩略图（基于 ReferencePresets）
2. **快捷键**：注册 colorgrading 作用域

### 4.3 WorkflowEnhance

**位置**：`js/enhance/workflow-enhance.js` (20,261 B)
**目标页面**：workflow.html
**注入位置**：`.workflow-stages` 主区

**功能**：
1. **水印设置**：文字/图片 logo + 9 宫格位置 + 平铺模式（基于 WatermarkTool）
2. **客户选片区**：单文件 HTML 导出（基于 ClientGallery）
3. **快捷键**：注册 workflow 作用域

---

## 5. 模块依赖关系

```
┌──────────────────────────────────────────────────────────────┐
│  顶层 8 文件 (core)                                            │
│  state-manager.js ← data-bridge.js ← mock-data.js           │
│         ↑                ↑              ↑                     │
│         │                │              │                     │
│         │          ui-components.js ← image-processor.js     │
│         │                ↑                                   │
│         │          error-handler.js (未使用 ⚠)                │
└──────────────────────────────────────────────────────────────┘
                              ↑
┌──────────────────────────────────────────────────────────────┐
│  14 业务引擎 (modules/)                                        │
│                                                                │
│  WorkflowEngine ← 所有业务引擎（CullingEngine/ArenaManager/    │
│                   RetouchEngine/ColorEngine）+ ImageProcessor  │
│                                                                │
│  CullingEngine ← ImageDataUtils                                │
│  ArenaManager   ← ImageDataUtils                               │
│  RetouchEngine  ← ImageProcessor                               │
│  ColorEngine    ← ImageProcessor + ReferencePresets           │
│  FileManager    ← (Browser API)                                │
│  ExifReader     ← (Browser API)                               │
│  CompareView    ← ImageProcessor + StateManager               │
│  ShortcutManager ← StateManager                                │
│  ProjectManager ← StateManager                                 │
│  WatermarkTool  ← ImageProcessor                               │
│  ClientGallery  ← ImageProcessor + StateManager               │
│  FilterSort     ← StateManager                                 │
│  ReferencePresets ← ColorEngine                                │
└──────────────────────────────────────────────────────────────┘
                              ↑
┌──────────────────────────────────────────────────────────────┐
│  3 通用组件 (components/)                                       │
│  BatchPanel     ← ImageDataUtils + StepIndicator               │
│  ProjectContext ← ProjectManager + storage event               │
│  StepIndicator  ← ImageDataUtils                                │
└──────────────────────────────────────────────────────────────┘
                              ↑
┌──────────────────────────────────────────────────────────────┐
│  3 页面增强 (enhance/)                                          │
│  CullingEnhance   ← FilterSort + ShortcutManager + EXIFReader │
│                    + CompareView                                │
│  ColorgradeEnhance ← ReferencePresets + ShortcutManager        │
│  WorkflowEnhance   ← WatermarkTool + ClientGallery             │
│                    + ShortcutManager                            │
└──────────────────────────────────────────────────────────────┘
```

---

## 6. 模块设计评价

| 维度 | 评分 | 评语 |
|------|------|------|
| **业务引擎覆盖** | ⭐⭐⭐⭐⭐ | 14 个引擎覆盖选片/去重/精修/调色/工作流/对比/水印/导出/快捷键等所有业务 |
| **职责单一** | ⭐⭐⭐⭐ | 大部分模块单一职责（WorkflowEngine 除外，它是聚合点） |
| **依赖清晰** | ⭐⭐⭐ | IIFE 模式 + window.* 显式，但全局污染 |
| **可测试性** | ⭐ | IIFE 私有 state 不可测，无 mock 框架 |
| **可复用性** | ⭐⭐⭐ | 14 引擎独立可用，但部分强耦合（如 WorkflowEngine 聚合） |
| **类型安全** | ⭐ | 无 TS，参数类型靠约定 |
| **错误处理** | ⭐⭐ | 多数只 console.warn，无 ErrorHandler 集成 |
| **可发现性** | ⭐⭐⭐⭐ | 命名一致（XxxManager / XxxEngine / XxxTool） |

---

## 7. 改进建议（模块层）

| 优先级 | 改进 | 工作量 | 收益 |
|--------|------|--------|------|
| 🔴 P0 | 集成 ErrorHandler 到所有 engine 的 catch 块 | 中 | 错误可感知 |
| 🟡 P1 | 加 Jest 单测覆盖 14 个 engine 核心方法 | 大 | 可测试性 |
| 🟡 P1 | WorkflowEngine 拆分为 StageOrchestrator + Stage 子类 | 中 | 单一职责 |
| 🟢 P2 | 引入 TypeScript / JSDoc 类型 | 中 | 类型安全 |
| 🟢 P2 | 改用 ESM (import/export) 替代 window.* | 大 | 现代模块化 |
