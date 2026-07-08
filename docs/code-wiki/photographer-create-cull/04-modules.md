# 04 — 模块详解

> 本任务涉及 11 个核心 JS 模块的职责、API、依赖、典型调用方式。

---

## 1. 模块总览

| # | 模块 | 文件 | 类别 | 核心职责 |
|---|------|------|------|---------|
| 1 | ProjectManager | [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) | 引擎层 | 项目 CRUD + 状态机 + localStorage |
| 2 | CullingEngine | [culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) | 引擎层 | 选片 7 阶段管线 + 评分算法 |
| 3 | FileManager | [file-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js) | 引擎层 | 文件/图片管理 |
| 4 | FilterSort | [filter-sort.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/filter-sort.js) | 引擎层 | 筛选/排序默认值 |
| 5 | ExifReader | [exif-reader.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/exif-reader.js) | 引擎层 | EXIF 读取（mock） |
| 6 | StateManager | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 状态层 | 统一状态管理（新） |
| 7 | ProjectContext | [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js) | 组件层 | 顶栏项目下拉 |
| 8 | ProjectsPage | [projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js) | 视图层 | 项目页面初始化 |
| 9 | PageLogic | [page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js) | 视图层 | 全局入口 + 各页逻辑 |
| 10 | CullingPageEnhance | [culling-enhance.js](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js) | 视图层 | 选片增强（筛选/EXIF/对比） |
| 11 | ProjectImages + ImageDataUtils | [project-images.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/project-images.js) + [image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) | 数据层 | 项目-图片映射 + Blob 桥接 |

---

## 2. 模块详细 API

### 2.1 ProjectManager

**文件**：[project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js)

**职责**：项目的创建、查询、更新、删除、归档、当前项目维护、示例数据初始化。

**API**：

```js
// 初始化（首次访问自动种入 3 个示例项目）
ProjectManager.init() : void

// 项目 CRUD
ProjectManager.createProject(data) : Project
ProjectManager.getProject(id) : Project | null
ProjectManager.updateProject(id, updates) : Project | null
ProjectManager.deleteProject(id) : boolean

// 归档
ProjectManager.archiveProject(id) : boolean
ProjectManager.unarchiveProject(id) : boolean

// 当前项目
ProjectManager.setCurrentProject(id) : void
ProjectManager.getCurrentProject() : Project | null

// 查询
ProjectManager.getAllProjects(filter?) : Project[]  // filter: 'all'|'active'|'completed'|'archived'

// 事件
// 自定义事件：'projectchange'
```

**关键实现**：

```js
// 持久化
function persistProjects() {
  localStorage.setItem('aip_studio_projects', JSON.stringify(projects));
}

// 初始化（懒种入示例数据）
function initSampleData() {
  const stored = localStorage.getItem('aip_studio_projects');
  if (!stored) {
    projects = [...SEED_PROJECTS];  // 3 个示例
    persistProjects();
  } else {
    projects = JSON.parse(stored);
  }
}
```

**依赖**：mock-data.js（隐式，无直接引用）

---

### 2.2 CullingEngine

**文件**：[culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js)

**职责**：智能选片的核心引擎。提供 7 阶段管线、综合评分、自动选择、批量操作。

**核心常量**：

```js
const PHASES = [
  { id: 'decode', name: '扫描解码', description: 'RAW 解码、元数据提取' },
  { id: 'prescreen', name: '初筛过滤', description: '曝光、模糊、构图初筛' },
  { id: 'face', name: '人脸检测', description: '人脸数量、表情、清晰度' },
  { id: 'depthQuality', name: '画质评分', description: '锐度、噪点、动态范围' },
  { id: 'dedup', name: '去重分组', description: '感知哈希、相似组聚类' },
  { id: 'aesthetic', name: '美学评分', description: '构图、色彩、光影' },
  { id: 'rank', name: '综合排名', description: '加权计算、最终排序' }
];

const PRESETS = {
  wedding:   { weights: {q:0.25, f:0.35, u:0.15, a:0.25}, selectRatio:0.30, minKeep:30 },
  portrait:  { weights: {q:0.30, f:0.40, u:0.10, a:0.20}, selectRatio:0.25, minKeep:20 },
  event:     { weights: {q:0.20, f:0.25, u:0.30, a:0.25}, selectRatio:0.35, minKeep:50 }
};
```

**API**：

```js
// 查询
CullingEngine.getPhases() : Phase[]
CullingEngine.getPresets() : Preset[]
CullingEngine.getPreset(id) : Preset

// 算法
CullingEngine.calculateCompositeScore(image, presetId) : number  // 0-1
CullingEngine.rankImages(images, presetId) : RankedImage[]
CullingEngine.autoSelect(images, presetId) : Image[]   // 标 selected=true

// 管线
CullingEngine.run(images, presetId, callbacks) : Promise<Image[]>
// callbacks: { onStart, onProgress, onComplete, onError }

// 批量操作
CullingEngine.selectAll(images) : Image[]
CullingEngine.deselectAll(images) : Image[]
CullingEngine.invertSelection(images) : Image[]
CullingEngine.selectStarred(images) : Image[]
CullingEngine.batchSelectByScore(images, threshold) : Image[]

// 状态
CullingEngine.getStatus() : { isRunning, currentPhase, phaseProgress, phaseName }
```

**核心算法**：

```js
function calculateCompositeScore(image, presetId = 'wedding') {
  const w = getPreset(presetId).weights;
  let score = 
    image.qualityScore * w.quality +
    image.faceScore * w.face +
    image.uniqueness * w.uniqueness +
    image.aestheticScore * w.aesthetic;
  if (image.starred) score += getPreset(presetId).config.starBoost;
  return Math.min(Math.max(score, 0), 1);
}
```

**依赖**：无（纯算法模块）

---

### 2.3 StateManager

**文件**：[state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js)

**职责**：统一状态管理（新层），替代旧的 StudioState。

**API**：

```js
// 初始化
StateManager.init() : void

// 项目
StateManager.setProject(project) : void
StateManager.getProject() : Project | null

// 工作流
StateManager.setWorkflowImages(images, stage) : void  // stage: 'culling'|'arena'|...
StateManager.getWorkflowImages(stage) : Image[]
StateManager.getSelectedImages() : Image[]

// Culling 状态
StateManager.setCullingState(state) : void
StateManager.getCullingState() : CullingState

// 通用
StateManager.updateState(key, value) : void
StateManager.getState(key) : any
```

**持久化**：通过 utils/storage.js 包装 localStorage

---

### 2.4 ProjectContext

**文件**：[project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

**职责**：顶栏项目下拉组件，负责当前项目 UI 注入。

**API**：

```js
// 初始化（页面加载时调用）
ProjectContext.init() : void

// 刷新顶栏
ProjectContext.refreshHeader() : void

// 切换项目
ProjectContext.setCurrentProject(id) : void

// 事件监听
// 监听 'projectchange' → 刷新顶栏
```

**典型初始化代码**：

```js
function init() {
  // 注入顶栏 HTML
  injectHeader();
  // 监听项目变更
  window.addEventListener('projectchange', refreshHeader);
  // 首次刷新
  refreshHeader();
}
```

---

### 2.5 ProjectsPage

**文件**：[projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js)

**职责**：projects.html 页面初始化与所有交互逻辑。

**关键函数**：

| 函数 | 行号 | 职责 |
|------|------|------|
| `init()` | 486-490 | 主入口（readyState 双模式） |
| `renderProjects()` | — | 渲染项目卡片网格 |
| `renderProjectCard(project)` | — | 单卡片 HTML 模板 |
| `bindEvents()` | — | 绑定搜索/筛选/Modal/操作按钮 |
| `openModal(projectId)` | 352-383 | 打开新建/编辑 Modal |
| `closeModal()` | 385-388 | 关闭 Modal |
| `handleSubmitProject()` | 390-421 | 表单提交 |
| `openProject(id)` | 423-431 | 打开项目（跳转 culling.html） |
| `toggleArchive(id)` | 433-451 | 归档/取消归档 |
| `confirmDelete(id)` | 453-472 | 删除二次确认 |
| `formatDate(timestamp)` | 329-340 | 时间格式（"刚刚"/"N 分钟前"/"YYYY-MM-DD"） |
| `getTypeIconSvg(type)` | 318-327 | 类型图标（5 种） |
| `updateStats()` | 342-350 | 顶部统计 |

**事件绑定**：

```js
$('#searchInput').addEventListener('input', renderProjects);
$('#typeFilter').addEventListener('change', renderProjects);
$('#statusFilter').addEventListener('change', renderProjects);
$('#createProjectBtn').addEventListener('click', () => openModal());
$('#projectForm').addEventListener('submit', (e) => { e.preventDefault(); handleSubmitProject(); });
```

---

### 2.6 PageLogic

**文件**：[page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js)

**职责**：全局 DOMContentLoaded 入口 + 各业务页（旧版）交互逻辑 + 共享工具。

**关键函数**：

| 函数 | 行号 | 职责 |
|------|------|------|
| `initCullingPage()` | 157-380 | 旧版选片逻辑（后备） |
| `initArenaPage()` | 394-528 | Arena 投票 |
| `initRetouchingPage()` | 571-756 | 修图 |
| `initColorGradingPage()` | 771-899 | 调色 |
| `initWorkflowPage()` | 914-1049 | 工作流 |
| `initEnhancedFeatures()` | 37-57 | 增强层入口 |
| `showToast(msg, duration)` | 74-136 | 全局 Toast |
| `getScoreClass(score)` | 138-142 | 评分等级（good/medium/low） |
| `Lightbox` | 1343-1409 | Lightbox 组件 |

**特点**：每个 initXxxPage 都有 `shouldSkipXxxInit()` 防御，避免与内联新版逻辑重复绑定。

---

### 2.7 CullingPageEnhance

**文件**：[culling-enhance.js](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js)

**职责**：选片页增强 — 注入筛选面板、EXIF 卡片、对比按钮。

**API**：

```js
CullingPageEnhance.init() : void
CullingPageEnhance.applyFilter() : void
CullingPageEnhance.resetFilter() : void
CullingPageEnhance.openCompareView() : void
```

**注入流程**：

```js
function init() {
  injectFilterPanel();    // 左栏插入筛选
  injectExifPanel();      // 右栏插入 EXIF
  injectCompareButton();  // 中栏插入对比按钮
  initShortcuts();        // 注册快捷键
}
```

---

### 2.8 ProjectImages + ImageDataUtils

**文件**：[project-images.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/project-images.js), [image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js)

**职责**：

| 模块 | API | 职责 |
|------|-----|------|
| ProjectImages | `getProjectImages(projectId)` | 根据项目 ID 返回图片列表 |
| ImageDataUtils | `fromTransfer()`, `toTransfer()`, `getImageUrl()` | Blob/URL 跨页桥接 |

**关键设计**：相对路径 + 每页重新 fetch，避免 Blob URL 过期问题。

---

## 3. 模块依赖矩阵

|  | ProjectMgr | CullingEngine | StateMgr | ProjectContext | ProjectsPage | PageLogic | Enhance |
|--|-----------|---------------|----------|----------------|--------------|-----------|---------|
| **ProjectMgr** | — | | | event listen | ✓ call | | |
| **CullingEngine** | | — | | | | ✓ call | |
| **StateMgr** | ✓ call | | — | | ✓ call | ✓ call | |
| **ProjectContext** | event listen | | event listen | — | ✓ init | | |
| **ProjectsPage** | ✓ call | | ✓ call | ✓ init | — | | |
| **PageLogic** | | ✓ call | ✓ call | | | — | |
| **Enhance** | | | | | | ✓ cohabit | — |
| **mock-data** | (implicit) | (implicit) | (implicit) | | ✓ read | ✓ read | |

---

## 4. 模块健康度

| 模块 | 行数 | 单一职责 | API 完整度 | 可测试性 | 备注 |
|------|------|---------|-----------|---------|------|
| ProjectManager | ~150 | ✅ | ✅ | ⚠️ 强依赖 localStorage | |
| CullingEngine | 277 | ✅ | ✅ | ✅ 纯算法 | 最佳 |
| StateManager | ~200 | ⚠️ 与 StudioState 重叠 | ✅ | ⚠️ | 待统一 |
| ProjectContext | ~200 | ✅ | ⚠️ | ⚠️ 强依赖 DOM | |
| ProjectsPage | 498 | ⚠️ 渲染+逻辑混合 | ⚠️ | ❌ DOM 强耦合 | |
| PageLogic | 1413 | ❌ 多页合一 | ⚠️ | ❌ | 太大，应拆分 |
| CullingEnhance | 349 | ✅ 注入职责单一 | ⚠️ | ⚠️ | |
| ProjectImages | ~100 | ✅ | ✅ | ✅ | |
| ImageDataUtils | ~100 | ✅ | ✅ | ✅ | |