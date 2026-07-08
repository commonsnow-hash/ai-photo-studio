# 03 - 状态与数据管理

> **范围：** StateManager（全局状态）+ DataBridge（跨页通信）+ 持久化 + 跨页同步

---

## 1. 三套并存的"状态"系统

```
┌─────────────────────────────────────────────────────────────┐
│                  状态管理的"三套马车"                          │
│                                                              │
│  ┌──────────────────┐                                        │
│  │  StateManager    │  ← 新（推荐）                          │
│  │  IIFE namespace  │     js/state-manager.js (704L)         │
│  │  + subscribers   │     支持订阅 / 持久化 / 跨页同步       │
│  │  + persist       │                                        │
│  └──────────────────┘                                        │
│                                                              │
│  ┌──────────────────┐                                        │
│  │  DataBridge      │  ← 跨页 sessionStorage 包装             │
│  │  IIFE namespace  │     js/data-bridge.js (243L)           │
│  │  selectedImages  │     5 个键：selected / winners / ...  │
│  │  /winners/...    │                                        │
│  └──────────────────┘                                        │
│                                                              │
│  ┌──────────────────┐                                        │
│  │  StudioState     │  ← 旧（class 单例，残留）               │
│  │  class singleton │     js/mock-data.js:153-281            │
│  │  toggleImage...  │     仍被 page-logic.js:179, 407 读      │
│  └──────────────────┘                                        │
└─────────────────────────────────────────────────────────────┘
```

> ⚠ **关键风险**：`StudioState`（旧）和 `StateManager`（新）**同时存在**，**两边数据独立维护**。新代码应统一用 `StateManager`。

---

## 2. StateManager 详解

**位置**：`js/state-manager.js` (704 行)

### 2.1 State Schema

```js
// state-manager.js:154-250
{
  culling: {
    engineState: 'IDLE',         // 引擎状态
    currentPhase: null,          // 当前管线阶段
    selectedPreset: 'wedding',   // 选片预设
    selectRatio: 0.3,            // 选片比例
    images: [],                  // 当前图片列表
    selectedCount: 0,
    stats: { total, selected, rejected, selectRatio }
  },
  arena: {
    groups: [],                  // 对决组
    currentGroupIndex: 0,
    currentPairIndex: 0,
    winners: [],                 // 胜出
    losers: [],                  // 淘汰
    undoStack: [],               // Undo 栈
    redoStack: [],               // Redo 栈
    totalGroups: 12,
    progress: 0
  },
  retouch: {
    currentImageId: null,
    params: {                    // 6 个精修参数
      smoothStrength: 0.5,
      whitenStrength: 0.2,
      blemishSensitivity: 0.5,
      enhanceSharpness: 0.4,
      codeformerFidelity: 0.7,
      wbTemperature: 0,
      wbTint: 0
    },
    steps: {                     // 6 步开关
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
    params: {                    // 7 个调色参数
      strength: 0.7,
      skinProtect: 0.6,
      neutralProtect: 0.4,
      localConsistency: 0.5,
      preserveHighlights: true,
      preserveShadows: true,
      latticeSize: 33
    },
    showRoi: false,
    auditLog: []                 // 最近 50 条
  },
  workflow: {
    engineState: 'IDLE',
    config: {                    // 5 个开关
      enableCulling: false,
      enableArena: true,
      enableRetouch: true,
      enableColor: true,
      enableLut: true
    },
    stages: {                    // 8 个阶段状态
      scan:    { status: 'waiting', progress: 0, elapsed: 0 },
      cull:    { status: 'waiting', progress: 0, elapsed: 0 },
      arena:   { status: 'waiting', progress: 0, elapsed: 0 },
      decode:  { status: 'waiting', progress: 0, elapsed: 0 },
      retouch: { status: 'waiting', progress: 0, elapsed: 0 },
      color:   { status: 'waiting', progress: 0, elapsed: 0 },
      render:  { status: 'waiting', progress: 0, elapsed: 0 },
      lut:     { status: 'waiting', progress: 0, elapsed: 0 }
    },
    stats: { total: 45, success: 0, failed: 0, skipped: 0 },
    results: [],
    failures: [],
    currentImageIndex: 0
  },
  ui: {
    currentPage: 'culling',
    toasts: []
  }
}
```

### 2.2 核心 API

```js
// 读写
StateManager.get(path = '*')              // 读取（深拷贝返回）
StateManager.set(path, value)             // 写入 + 通知 + 持久化
StateManager.update(path, updater)        // 函数式更新
StateManager.subscribe(path, callback)    // 订阅（返回 unsubscribe 函数）
StateManager.unsubscribe(path)

// 生命周期
StateManager.init(initialImages)          // 初始化（必须先调）
StateManager.persist()                    // 强制持久化
StateManager.restore()                    // 从 localStorage 恢复
StateManager.reset()                      // 重置 + 清 localStorage

// 图片便捷方法
StateManager.setImages(images)
StateManager.getImageById(id)
StateManager.toggleImageSelection(id)
StateManager.toggleImageStar(id)
StateManager.getSelectedImages()
StateManager.getSelectedCount()

// 跨页数据
StateManager.setCurrentImage(id)
StateManager.getCurrentImage()
StateManager.setArenaWinners(images)

// 审计
StateManager.addAuditLog(entry)

// 预设 / Mock
StateManager.getPreset(id)
StateManager.getAllPresets()
StateManager.generateMockImages(count = 20)
StateManager.getSampleImage(index)
StateManager.getSampleImages()           // 返回 20 张样片

// 项目上下文
StateManager.setCurrentProjectId(id)
StateManager.getCurrentProjectId()
StateManager.applyProjectSettings(project)

// 跨页同步
StateManager.enableCrossPageSync()        // 监听 storage event
StateManager.disableCrossPageSync()
```

### 2.3 订阅机制

```js
// state-manager.js:289-299 + 419-422
function notifySubscribers(path, newValue, oldValue) {
  subscribers.forEach((callback, subscriberPath) => {
    if (path.startsWith(subscriberPath) || subscriberPath === '*') {
      callback(newValue, oldValue, path);  // 异常被 catch 不影响其他订阅
    }
  });
}

function subscribe(path, callback) {
  subscribers.set(path, callback);
  return () => subscribers.delete(path);
}
```

**订阅示例**（推断，grep 实际项目里的使用）：

```js
// 比如：监听 retouch.params 变化
StateManager.subscribe('retouch.params', (newParams, oldParams) => {
  // 重新渲染 canvas 预览
  redrawPreview();
});
```

> ⚠ `subscribers` 是 `Map`（非数组），**重复 subscribe 同 path 会覆盖**（不存多个 callback）

### 2.4 持久化策略

```js
// state-manager.js:301-348
const DEBOUNCE_MS = 500;

function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, DEBOUNCE_MS);
}

function persist() {
  const dataToSave = {
    culling: { selectedPreset, selectRatio, images: [id, selected, starred, rejected] },
    arena:   { winners: [id], losers: [id], currentGroupIndex, progress },
    retouch: { params, steps },
    color:   { algorithm, params },
    workflow: { config }
  };
  localStorage.setItem('ai-studio-demo-state-v2', JSON.stringify(dataToSave));
}
```

**关键设计**：
- **防抖 500ms**：避免高频写
- **选择性持久化**：images 只存 id+selected+starred（不全存，减小体积）
- **不同步图片数据**：避免大数据量
- **可恢复性**：restore() 只恢复 config 类数据，images 从 ProjectImages 重新加载

### 2.5 跨页同步

```js
// state-manager.js:617-627
function enableCrossPageSync() {
  if (crossPageSyncEnabled) return;
  window.addEventListener('storage', handleStorageEvent);
  crossPageSyncEnabled = true;
}

function handleStorageEvent(e) {
  if (e.key !== 'ai-studio-demo-state-v2') return;
  if (!e.newValue) return;
  const newData = JSON.parse(e.newValue);
  // 同步：culling.selectedPreset / selectRatio / retouch.params / color / workflow.config
  notifySubscribers('*', deepClone(state), oldState);
}
```

**机制**：跨 tab 时，localStorage 变化触发 `storage` event，接收方 merge 新值并 `notifySubscribers('*')`。

---

## 3. DataBridge 详解

**位置**：`js/data-bridge.js` (243 行)

### 3.1 角色

**跨页 sessionStorage 通信**。每页读取自己需要的输入数据。

### 3.2 5 个核心数据键

| 键 | 写入方 | 读取方 |
|----|-------|-------|
| `ai-studio_selectedImages` | culling | arena |
| `ai-studio_winners` | arena | retouching |
| `ai-studio_retouchedImages` | retouching | colorgrading |
| `ai-studio_colorGradedImages` | colorgrading | workflow / export |
| `ai-studio_currentImages` | workflow | export |

### 3.3 核心 API

```js
DataBridge.set(key, data, { persist: false })  // persist=true → localStorage
DataBridge.get(key, fromPersist = false)
DataBridge.remove(key, fromPersist = false)
DataBridge.navigate(url, keepKeys = [])         // 跳转时保留指定键
DataBridge.clearAll(includePersist = false)
DataBridge.clearSession()
DataBridge.clearPersist()
DataBridge.getAllKeys(includePersist = false)
DataBridge.exportAll(includePersist = false)
DataBridge.importAll(data, toPersist = false)

// 便捷
DataBridge.setSelectedImages(images)
DataBridge.getSelectedImages()
DataBridge.setWinners(winners)
DataBridge.getWinners()
DataBridge.setRetouchedImages(images)
DataBridge.getRetouchedImages()
DataBridge.setColorGradedImages(images)
DataBridge.getColorGradedImages()
DataBridge.setCurrentImages(images)
DataBridge.getCurrentImages()
```

### 3.4 navigate 跨页跳转（带数据保留）

```js
// data-bridge.js:87-109
function navigate(url, keepKeys = []) {
  const tempData = {};
  keepKeys.forEach(key => {
    const data = get(key);
    if (data !== null) tempData[PREFIX + key] = data;
  });
  clearSession();
  Object.entries(tempData).forEach(([k, v]) => {
    sessionStorage.setItem(k, JSON.stringify(v));
  });
  window.location.href = url;
}
```

> 这是一个**清理式跳转**：清空所有 sessionStorage 然后只恢复 `keepKeys` 指定的键。避免 sessionStorage 堆积。

### 3.5 DataBridge vs StateManager 边界

| | DataBridge | StateManager |
|---|-----------|--------------|
| 存储 | sessionStorage (默认) + localStorage (可选) | localStorage (核心) + 内存 |
| 作用域 | 跨页传递 | 单页全局 |
| 生命周期 | 关闭 tab 即失（sessionStorage 部分） | 持久（除非 reset） |
| 用途 | "上游→下游" 数据流 | 业务配置 / 用户偏好 |
| 关系 | StateManager 改后调 `DataBridge.set*` | DataBridge.get 后写 StateManager |

---

## 4. ProjectManager 详解

**位置**：`js/modules/project-manager.js` (19,106 B)

### 4.1 数据模型

```js
{
  id: 'p_xxx',
  name: '张晨 & 李薇 婚礼跟拍',
  client: '张晨先生',
  type: 'wedding',            // wedding/portrait/event/commercial/other
  status: 'active',           // active/completed/archived/trashed
  photoCount: 586,
  coverImage: '../assets/...',
  imageLibrary: [...],        // 项目专属图片库（可选）
  settings: {
    cullingPreset: 'wedding',
    retouchParams: {...},
    colorPreset: 'cinematic'
  },
  workflowProgress: { culling, arena, retouch, color, delivery },
  createdAt: timestamp,
  updatedAt: timestamp,
  starred: false
}
```

### 4.2 核心 API

```js
ProjectManager.init()
ProjectManager.getAllProjects(status = 'all')  // status: all/active/completed/archived/trashed
ProjectManager.getProject(id)
ProjectManager.getCurrentProject()              // 读 ai-studio-current-project-v1
ProjectManager.setCurrentProject(id)
ProjectManager.createProject(data)
ProjectManager.updateProject(id, updates)
ProjectManager.deleteProject(id)                // 软删（trashed）
ProjectManager.restoreProject(id)               // 从回收站恢复
ProjectManager.permanentlyDelete(id)            // 永久删除
ProjectManager.toggleStar(id)
ProjectManager.search(query)
ProjectManager.upgradeProject(p)                // 老项目结构升级
ProjectManager.subscribe(callback)              // 订阅项目变更
```

### 4.3 状态机

```
              新建
               │
               ▼
            active ◀──┐
            ┌──┴──┐   │
            │     │   │
   complete │     │   │ restore
            ▼     │   │
        completed │   │
                  │   │
   archive        │   │
                  ▼   │
              archived │
                        │
                  trash ┘──→ 永久删除
```

### 4.4 持久化

```js
const STORAGE_KEY = 'ai-studio-projects-v1';
const CURRENT_KEY = 'ai-studio-current-project-v1';
// 写入：localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
// 当前项目：localStorage.setItem(CURRENT_KEY, projectId)
```

---

## 5. 全部 localStorage 键清单

| 键 | 大小估算 | 来源 | 用途 |
|----|---------|------|------|
| `ai-studio-demo-state-v2` | ~80KB | StateManager.persist | 核心状态 |
| `ai-studio-projects-v1` | ~5KB/项目 | ProjectManager | 项目列表 |
| `ai-studio-current-project-v1` | 50B | ProjectManager | 当前项目 ID |
| `ai-studio-shortcuts` | ~2KB | ShortcutManager | 快捷键配置 |
| `ai-studio-shortcut-scheme` | 50B | ShortcutManager | 当前方案 |
| `ai-studio-watermark-configs` | ~1KB | WatermarkTool | 水印配置 |
| `aiPhotoStudio.filterPresets` | ~2KB | FilterSort | 筛选预设 |

> ⚠ **前缀不统一**：`ai-studio-*` vs `aiPhotoStudio.*` — 应统一为 `ai-studio_`

---

## 6. 全部 sessionStorage 键清单

| 键 | 大小 | 来源 | 用途 |
|----|------|------|------|
| `ai-studio_selectedImages` | 视数据 | DataBridge | 选片结果 |
| `ai-studio_winners` | 视数据 | DataBridge | Arena 胜出 |
| `ai-studio_retouchedImages` | 视数据 | DataBridge | 精修结果 |
| `ai-studio_colorGradedImages` | 视数据 | DataBridge | 调色结果 |
| `ai-studio_currentImages` | 视数据 | DataBridge | 当前操作 |

> 关闭 tab 即失效，下次进入需重走流程

---

## 7. 数据流总览（手动流）

```
   culling.html              arena.html              retouching.html
   ──────────────            ────────────            ────────────────
   StateManager.init()       StateManager.init()     StateManager.init()
        │                          │                       │
        │                          │                       │
   1. 选片 (UI 事件)          2. DataBridge          3. DataBridge
        │                     .getSelectedImages()    .getWinners()
        ▼                          │                       │
   StateManager.culling          ▼                       ▼
   .images[*].selected       ArenaManager          RetouchEngine
        │                     .createGroups()        .applyRetouch()
        │                          │                       │
   DataBridge                  用户决策 7 种               canvas
   .setSelectedImages()             │                       │
        │                          ▼                       │
   sessionStorage            DataBridge              DataBridge
   `ai-studio_selectedImages` .setWinners()          .setRetouchedImages()
        │                          │                       │
        └────────────────────────┴───────────────────────┘
                                         │
                                         ▼
                                  colorgrading.html
                                  ─────────────────
                                  4. DataBridge
                                     .getRetouchedImages()
                                         │
                                         ▼
                                  ColorEngine
                                  .applyColorGrading()
                                         │
                                         ▼
                                  DataBridge
                                  .setColorGradedImages()
                                         │
                                         ▼
                                  sessionStorage
                                  `ai-studio_colorGradedImages`
```

---

## 8. 数据流总览（自动流）

```
   workflow.html
   ──────────────
   FileManager.pickFolder()  ← 用户选择文件夹
        │
        ▼
   images: File[] (含 path)
        │
        ▼
   WorkflowEngine.start(config)
        │
        ├─→ P0 scan    (FileManager → 读图)
        │      ↓
        │   state.workflow.stages.scan = { status: 'running', progress: 42 }
        │
        ├─→ P1 cull    (CullingEngine.run)
        │      ↓
        │   selectedImages
        │
        ├─→ P2 arena   (ArenaManager.run)
        │      ↓
        │   winners
        │
        ├─→ P3 decode  (mock)
        │
        ├─→ P4 retouch (RetouchEngine + ImageProcessor)
        │      ↓
        │   retouched
        │
        ├─→ P5 color   (ColorEngine + ImageProcessor)
        │      ↓
        │   colorGraded
        │
        └─→ P6 render  (canvas.toDataURL)
               ↓
           results[] (DataURL + 元数据)
               ↓
           ClientGallery.export() → 单文件 HTML
               ↓
           WatermarkTool.apply() → 加水印
               ↓
           ColorEngine.exportLUT() → .cube 文件
```

---

## 9. 状态管理评价

| 维度 | 评分 | 评语 |
|------|------|------|
| **StateManager 设计** | ⭐⭐⭐⭐⭐ | 单一 state + 订阅 + 持久化 + 同步 — 完整自研 |
| **DataBridge 设计** | ⭐⭐⭐⭐ | sessionStorage 跨页简洁清晰 |
| **重复数据** | ⭐⭐ | mock-data 与 state-manager 重复 PRESETS / SAMPLE_IMAGES |
| **旧残留** | ⭐⭐ | StudioState 仍被 page-logic 读，source of truth 模糊 |
| **错误处理** | ⭐ | persist/restore 失败只 console.warn，无 UI 反馈 |
| **跨页同步** | ⭐⭐⭐ | 只同步 config 不同步 images（合理但限制） |
| **键命名一致** | ⭐⭐ | `ai-studio-*` / `aiPhotoStudio.*` 前缀不统一 |
| **类型安全** | ⭐ | 无 TS，path 字符串容易拼错 |

---

## 10. 改进建议（数据/状态层）

| 优先级 | 改进 | 工作量 | 收益 |
|--------|------|--------|------|
| 🔴 P0 | 删 `StudioState` 残留，统一走 StateManager | 1h | source of truth 单一 |
| 🔴 P0 | mock-data 删 PRESETS / SAMPLE_IMAGES 重复，统一从 state-manager 取 | 30min | 改一处生效 |
| 🟡 P1 | 统一 localStorage 前缀为 `ai-studio_`（含迁移） | 1h | 一致性 |
| 🟡 P1 | persist/restore 失败用 ErrorHandler.handle() 而非 console.warn | 30min | 用户可感知 |
| 🟢 P2 | 加 Zod / Yup 校验 persist 数据的 schema | 中 | 类型安全 |
| 🟢 P2 | 引入 IndexedDB 存图片元数据，localStorage 只存 config | 中 | 5MB 限制绕过 |
