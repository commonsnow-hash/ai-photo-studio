# Stage 3 — Deep Analysis (7+1 维度)

**Run-ID:** `2026-06-27-ai-studio-demo-v2`
**Date:** 2026-06-27 22:00 (Asia/Shanghai)

---

## 维度 1：功能流程与业务闭环（功能层）

### 1.1 5 步手动工作流（业务主线）

```
┌──────────────────────────────────────────────────────────────────────┐
│                  用户视角：摄影师从选片到交付                         │
└──────────────────────────────────────────────────────────────────────┘

Step 1   Projects（项目中心）    pages/projects.html  (2562L, 最大)
         ├─ 项目列表（卡片视图）
         ├─ CRUD：新建/编辑/删除/恢复（回收站）
         ├─ 5 种项目类型：wedding/portrait/event/commercial/other
         ├─ 4 种状态：active/completed/archived/trashed
         └─ 数据源：localStorage `ai-studio-projects-v1` (js/modules/project-manager.js:23)
              ↓ setCurrentProject(id) → 写 localStorage `ai-studio-current-project-v1`

Step 2   Culling（智能选片）     pages/culling.html (1836L)
         ├─ 7 阶段管线（js/modules/culling-engine.js:5-15）：
         │   decode → prescreen → face → depthQuality → dedup → aesthetic → rank
         ├─ 3 预设：wedding/portrait/event（每预设独立权重）
         ├─ 7 维度评分：score/qualityScore/faceScore/uniqueness/aestheticScore
         ├─ 152 张 mock 图（js/mock-data.js:62-99）
         └─ 输出：state.culling.images 标记 selected
              ↓ DataBridge.setSelectedImages(...) 写 sessionStorage

Step 3   Arena（照片去重）       pages/arena.html (1232L)
         ├─ 分组：每组 4 张（APP_CONSTANTS.ARENA.IMAGES_PER_GROUP）
         ├─ 7 种决策（js/modules/arena-manager.js:7-22）：
         │   left/right/both_keep/both_drop/kick_left/kick_right/skip
         ├─ Undo/Redo 栈（undoStack/redoStack）
         └─ 输出：state.arena.winners
              ↓ DataBridge.setWinners(...) 写 sessionStorage

Step 4   Retouching（精修）      pages/retouching.html (1000L)
         ├─ 11 步管线（js/modules/retouch-engine.js:5-17）：
         │   import/blemish/skin_smooth/whitening/face_enhance/codeformer
         │   /white_balance/exposure/color_correct/sharpness/split_tone
         ├─ 6 个可调参数：smoothStrength/whitenStrength/blemishSensitivity
         │   /enhanceSharpness/codeformerFidelity/wbTemperature
         ├─ 对比视图：side-by-side（js/modules/compare-view.js 5 种模式）
         └─ 输出：state.retouch.params + 处理后 canvas
              ↓

Step 5   Color Grading（AI 调色） pages/colorgrading.html (1201L)
         ├─ 5 种算法：auto/reinhard/histogram3d/ot1d/mkl
         │   （js/modules/color-engine.js:7-43）
         ├─ 6 种参考预设：暖调人像/冷调胶片/复古棕调/电影青橙/日系清新/黑白经典
         ├─ 参数：strength/skinProtect/neutralProtect/localConsistency
         ├─ ROI 蒙版 + LUT 导出
         └─ 输出：state.color.auditLog（保留最近 50 条）
              ↓
         终稿
```

**业务闭环验证**：
- 手动流：从 culling → arena → retouching → colorgrading 每步可独立进入（tab bar 始终可见）
- 跨页数据：`DataBridge` 维护 `selectedImages / winners / retouchedImages / colorGradedImages / currentImages` 5 个键

### 1.2 7 阶段自动工作流（批处理模式）

```
pages/workflow.html (1527L) — js/modules/workflow-engine.js (21,876 B)

  P0  扫描解码  scan     → 文件系统读取（File System Access API 优先）
  P1  智能选片  cull     → 调 CullingEngine
  P2  Arena 对决 arena   → 调 ArenaManager（4 张/组）
  P3  高清解码  decode   → 模拟（实际 demo 阶段不真解码 RAW）
  P4  照片精修  retouch  → 调 RetouchEngine + ImageProcessor
  P5  AI 调色   color    → 调 ColorEngine
  P6  渲染输出  render   → Canvas.toDataURL 输出 PNG
  +   LUT 生成  lut      → 调 ColorEngine 导出

  状态机：IDLE → RUNNING → (PAUSED ↔ RUNNING) → COMPLETED/ERROR/CANCELLED
  引擎：js/modules/workflow-engine.js:21-32 (ENGINE_STATES)
```

**权重配置**（js/modules/workflow-engine.js:13-21）：
| Stage | Weight | 说明 |
|-------|--------|------|
| P0 扫描 | 0.05 | 5% |
| P1 选片 | 0.15 | 15% |
| P2 Arena | 0.12 | 12% |
| P3 解码 | 0.08 | 8% |
| P4 精修 | 0.25 | 25%（最重） |
| P5 调色 | 0.20 | 20% |
| P6 渲染 | 0.15 | 15% |

### 1.3 横向增强功能（5 个 enhance 模块）

| 文件 | 注入位置 | 增强内容 |
|------|---------|---------|
| `enhance/culling-enhance.js` (16,639 B) | `.culling-left` 面板 | 筛选/排序/EXIF/对比按钮 + 快捷键 |
| `enhance/colorgrade-enhance.js` (5,983 B) | `.color-left-panel` | 风格预设库 + 快捷键 |
| `enhance/workflow-enhance.js` (20,261 B) | `.workflow-stages` | 水印设置 + 客户选片区 + 快捷键 |

模式：**在每个业务页面独立 inject 一段 DOM + 绑定事件**，不污染核心 page-logic.js

### 1.4 辅助功能（projects + 导出）

| 功能 | 位置 | 说明 |
|------|------|------|
| **项目管理** | `js/pages/projects-page.js` (19,028 B) | 项目卡片视图、CRUD、批量操作、回收站 |
| **客户选片导出** | `js/modules/client-gallery.js` (29,703 B) | 生成单文件 HTML 选片页面（base64 内嵌图片） |
| **水印工具** | `js/modules/watermark-tool.js` (10,387 B) | 文字/图片水印、9 宫格位置、平铺模式 |
| **快捷键** | `js/modules/shortcut-manager.js` (26,741 B) | 3 套方案：default / lightroom / captureone |
| **EXIF 读取** | `js/modules/exif-reader.js` (14,124 B) | 轻量 JPEG EXIF 解析 + LRU 缓存(200 条) |
| **筛选排序** | `js/modules/filter-sort.js` (6,385 B) | 5 维度排序 + 多维筛选 + 预设持久化 |
| **多图对比** | `js/modules/compare-view.js` (38,852 B) | 5 模式：水平/垂直分割/叠加/4 宫格/Survey |
| **参考预设** | `js/modules/reference-presets.js` (8,004 B) | 内置电影/日系/复古/... 调色风格 |

---

## 维度 2：架构与代码组织（架构层）

### 2.1 模块加载顺序（culling.html 第 1280-1833 行）

```
┌─ 阶段 1: 基础层（无业务依赖）─────────────────────────────┐
│  state-manager.js       → 全局状态机                       │
│  modules/project-manager.js + components/project-context.js │
│  ui-components.js       → 通用 UI 原子                     │
└───────────────────────────────────────────────────────────┘
                ↓
┌─ 阶段 2: 工具层（依赖基础层）─────────────────────────────┐
│  utils/image-data.js    → 图片数据格式化                   │
│  utils/project-images.js → 项目图片库解析                 │
│  components/batch-panel.js + step-indicator.js              │
│  modules/file-manager.js → FS API                          │
└───────────────────────────────────────────────────────────┘
                ↓
┌─ 阶段 3: 业务引擎层（依赖基础+工具）─────────────────────┐
│  modules/culling-engine.js                                 │
│  modules/arena-manager.js                                  │
│  modules/retouch-engine.js                                 │
│  modules/color-engine.js                                   │
│  modules/workflow-engine.js                                │
└───────────────────────────────────────────────────────────┘
                ↓
┌─ 阶段 4: 数据/图像处理层 ───────────────────────────────┐
│  mock-data.js          → 152 张 mock + Arena 分组          │
│  image-processor.js    → Canvas 精修/调色/缩略图            │
│  page-logic.js         → 5 页面 init dispatcher            │
└───────────────────────────────────────────────────────────┘
                ↓
┌─ 阶段 5: 增强层（依赖业务引擎）─────────────────────────┐
│  modules/exif-reader.js, filter-sort.js,                   │
│  shortcut-manager.js, compare-view.js,                     │
│  reference-presets.js, watermark-tool.js, client-gallery.js│
│  enhance/culling-enhance.js                                │
└───────────────────────────────────────────────────────────┘
```

### 2.2 IIFE 模块模式（无 ESM）

所有 js 模块都用 **IIFE（立即调用函数表达式）** 包裹，通过 `window.*` 挂全局：

```js
// 模式 1：namespace IIFE（state-manager, data-bridge, mock-data 等）
const StateManager = (() => {
  // 私有 state, subscribers
  return { /* public API */ };
})();
window.StateManager = StateManager;

// 模式 2：class（components/batch-panel, step-indicator）
class BatchPanel {
  constructor(options) { ... }
  _render() { ... }
}
window.BatchPanel = BatchPanel;
```

**优点**：
- 零构建、零依赖、直接 `<script>` 引入
- 适合纯前端 demo / 静态部署

**缺点**：
- 全局命名空间污染（30 个 window.* 变量）
- 加载顺序敏感（culling.html 第 1280-1295 行有明确顺序）
- `?v=20260627-3/4/5/6` 缓存破坏策略（45+29+1+10 = 85 次）— **迭代频繁的痕迹**

### 2.3 顶层 `page-logic.js` dispatcher

```js
// page-logic.js:9-46
document.addEventListener('DOMContentLoaded', () => {
  // 1. StateManager 初始化（用 sampleImages 生成 20 张 mock）
  if (window.StateManager) {
    const sampleImages = StateManager.getSampleImages();
    StateManager.init(initialImages);  // L9-31
  }
  // 2. 5 个页面 init 全部执行（每个页面都会跑一遍 — 这是设计选择）
  initCullingPage();      // L35 (L173)
  if (!window.arenaInitialized) initArenaPage();   // L37 (L401)
  if (!window.retouchInitialized) initRetouchingPage(); // L40 (L569)
  if (!window.colorInitialized) initColorGradingPage(); // L43 (L756)
  initWorkflowPage();     // L45 (L886)
  initEnhancedFeatures(); // L46 (L63)
  // 3. 共享 UI（footer 展开收起）
});
```

**架构特性**：
- **单文件管 5 个页面**（page-logic.js 1383 行）— 不是好实践但是 demo 的取舍
- 用 `window.arenaInitialized` / `retouchInitialized` / `colorInitialized` 三个全局 flag 防重入
- 旧版注释（page-logic.js:1285-1290）有 `// document.addEventListener(...)` 重复注册的早期代码 — **已废弃但没删**

### 2.4 启动链路（用户从 0 到工作）

```
1. 浏览器打开 index.html
2. meta refresh 0 秒跳转到 pages/projects.html
3. projects.html 加载：
   tailwind CDN → lucide CDN → colors_and_type.css → shell.css → components.css
4. body 渲染（项目卡片空）
5. <script> 序列加载：state-manager → project-manager → project-context → ui-components
   → image-data → project-images → batch-panel → step-indicator
   → file-manager → culling-engine → arena-manager → retouch-engine → color-engine
   → workflow-engine → mock-data → image-processor → page-logic
   → projects-page
6. DOMContentLoaded:
   - StateManager.init() 加载/恢复状态
   - initCullingPage/ArenaPage/...WorkflowPage (5 个全部跑 — 只有 1 个生效)
   - initProjectsPage 渲染项目列表
7. 用户看到 6 个项目的样例（projects-page.js:34-86 initSampleProjects）
```

**关键观察**：
- ⚠ **所有 5 个页面 init 都跑**：即使在 projects.html，也跑完 culling/arena/retouch/color/workflow 5 个 init — 浪费 + 潜在的全局副作用
- 启动时 init 是"防御性" — `if (window.X)` 守门

### 2.5 ADR 缺失（隐性架构债）

- 无 ARCHITECTURE.md / 无 docs/adr/
- 无 README.md
- 历史 run 分散在 `docs/vibe/analysis/2026-06-27-*`（14 个）但**没有目录索引**

---

## 维度 3：数据/状态管理（数据层）

### 3.1 3 套并存的"状态"系统

| 系统 | 形态 | 位置 | 用途 | 状态 |
|------|------|------|------|------|
| **StateManager** | IIFE 命名空间 | js/state-manager.js (704L) | 新式全局状态（推荐） | ✅ 主用 |
| **DataBridge** | IIFE 命名空间 | js/data-bridge.js (243L) | 跨页 sessionStorage 通信 | ✅ 主用 |
| **StudioState** | class 单例 | js/mock-data.js:153-281 | 旧式全局状态 | ⚠️ 残留 |

**关键证据**：
- `page-logic.js:179, 407` 仍在用 `window.StudioState` — 旧状态仍被引用
- `mock-data.js:288` 挂 `window.mockImages = StudioState.images` — 老 window 全局
- `page-logic.js:408, 889` 仍读 `window.sampleImages` — 老 window 全局

**矛盾点**：
- `state-manager.js:47-68` 复制了 `SAMPLE_IMAGES` 数组
- `state-manager.js:17-42` 复制了 `PRESETS` 数组
- 同样的数据在 mock-data.js 和 state-manager.js 各维护一份
- **如果改预设参数，必须两处都改**（实际一致性靠人工维护）

### 3.2 StateManager 状态 schema

```js
// state-manager.js:154-250
{
  culling: { engineState, currentPhase, selectedPreset, selectRatio, images, selectedCount, stats },
  arena:   { groups, currentGroupIndex, currentPairIndex, winners, losers, undoStack, redoStack, ... },
  retouch: { currentImageId, params:{6 个}, steps:{6 步开关}, compareMode },
  color:   { algorithm, sourceImageId, referenceImageId, params:{7 个}, showRoi, auditLog(50) },
  workflow: { engineState, config:{5 个开关}, stages:{8 个}, stats:{4 个}, results, failures, ... },
  ui:      { currentPage, toasts }
}
```

### 3.3 持久化策略

| 存储 | key | 内容 | 触发 |
|------|-----|------|------|
| **localStorage** | `ai-studio-demo-state-v2` | state.culling/arena/retouch/color/workflow 的核心字段 | `schedulePersist()` 防抖 500ms（state-manager.js:301-306） |
| **localStorage** | `ai-studio-projects-v1` | 项目列表 | project-manager CRUD |
| **localStorage** | `ai-studio-current-project-v1` | 当前项目 ID | 切换项目 |
| **localStorage** | `aiPhotoStudio.filterPresets` | 筛选预设 | filter-sort 保存 |
| **localStorage** | `ai-studio-shortcuts` | 快捷键方案 | shortcut-manager |
| **localStorage** | `ai-studio-watermark-configs` | 水印配置 | watermark-tool |
| **sessionStorage** | `ai-studio_selectedImages` | 选片结果 | DataBridge 跨页 |
| **sessionStorage** | `ai-studio_winners` | Arena 胜出 | DataBridge 跨页 |
| **sessionStorage** | `ai-studio_retouchedImages` | 精修结果 | DataBridge 跨页 |
| **sessionStorage** | `ai-studio_colorGradedImages` | 调色结果 | DataBridge 跨页 |
| **sessionStorage** | `ai-studio_currentImages` | 当前操作 | DataBridge 跨页 |

**总 localStorage 键数**：6+（前缀 `ai-studio_` / `aiPhotoStudio_` 不统一 ⚠）

### 3.4 跨页同步机制

```js
// state-manager.js:617-627
function enableCrossPageSync() {
  window.addEventListener('storage', handleStorageEvent);
}

// handleStorageEvent (L578-615):
// 监听 ai-studio-demo-state-v2 变化
// 同步：selectedPreset / selectRatio / retouch.params / retouch.steps / color / workflow.config
// 不同步：images（避免大数据传输）/ arena winners/losers（已在 sessionStorage）
```

**实现细节**：
- 仅同步"配置"类数据（预设、参数、开关）
- **不同步图片数据**（避免序列化开销）
- 通过 `notifySubscribers('*', state, oldState)` 触发所有订阅者

### 3.5 Undo/Redo 状态机

```js
// state-manager.js:175-178
arena: {
  undoStack: [],
  redoStack: [],
  ...
}
// arena-manager.js 内部维护：
undoStack.push({ type, leftId, rightId, decision });
redoStack = [];  // 新操作清空 redo
undo() → pop undoStack → apply → push redoStack
redo() → pop redoStack → apply → push undoStack
```

**仅 Arena 页面实现 Undo/Redo** — 其他 4 个页面**无 Undo/Redo**（潜在用户痛点）

---

## 维度 4：集成与可观测性（集成层）

### 4.1 ErrorHandler 体系（**已定义但 0 引用**）

```js
// error-handler.js 定义：
class WorkflowError extends Error { ... }
const ErrorTypes = { FILE_READ_ERROR, FILE_TYPE_ERROR, MEMORY_ERROR, ... 9 种 };
const ErrorHandler = { handle, showUserFeedback, wrapPromise, wrapAsync, ... };
```

**关键发现**：**ErrorHandler / WorkflowError / ErrorTypes 完全没人用**

```
$ grep -rn "ErrorHandler\." js/  
(0 results)

$ grep -rn "WorkflowError\|ErrorTypes\." js/
(0 results, 只在 error-handler.js 自己内部)
```

`page-logic.js` / `modules/*` / `enhance/*` **全部直接 console.error / console.warn**，不调用 ErrorHandler。
ErrorHandler.showUserFeedback 有优雅的 4 级降级：
```js
// error-handler.js:97-106
window.Feedback?.toast(...)       // 1st: 全局 Feedback 系统
?? window.UI?.showToast(...)      // 2nd: ui-components.js Toast
?? window.showToast(...)           // 3rd: 全局 showToast
?? console.warn(...)              // 4th: 降级到 console
```

**结论**：
- ⚠ ErrorHandler 是**精心设计的抽象层，但完全未集成**
- 全部错误都走 `console.warn`，UI 反馈缺失
- 这是一个**半成品抽象**（或**提前设计的扩展点**）

### 4.2 Toast 系统（ui-components.js）

```js
// ui-components.js:11-98
const TOAST_MAX_VISIBLE = 3;  // 最多 3 条并存
toast.setAttribute('role', 'alert');
toast.setAttribute('aria-live', 'polite');
// close button + 自动 dismiss + 旧 toast 清理动画
```

**但**：
- ErrorHandler 调用的是 `window.UI.showToast` — 而 UI 实例化时**只在 `page-logic.js` DOMContentLoaded 后才有**
- ErrorHandler 完全没人调，所以 Toast 系统**实际只被 page-logic.js 内部偶尔调用**

### 4.3 可观测性

| 维度 | 现状 | 评价 |
|------|------|------|
| **日志** | `console.error / console.warn` 共 15+ 处 | ⚠ 仅 dev 可见 |
| **埋点** | `error-handler.js:156-176` reportToAnalytics() 写好 | ❌ fetch 被注释，永远不发 |
| **错误反馈** | ErrorHandler 设计 4 级降级 | ❌ 0 引用 |
| **状态订阅** | StateManager.subscribe() | ⚠ 设计存在但外部调用需查证 |
| **跨页同步** | storage event 监听 | ✅ 工作 |
| **持久化** | localStorage + 500ms debounce | ✅ 工作 |

### 4.4 Browser API 利用

| API | 是否使用 | 位置 |
|-----|---------|------|
| File System Access API | ✅ | `modules/file-manager.js:11-23` |
| webkitdirectory fallback | ✅ | `modules/file-manager.js:25+` (推断) |
| Canvas API | ✅ | `image-processor.js`, `compare-view.js` |
| CSS Filter | ✅ | `image-processor.js:52,75,80,90,95,100,110,120` |
| requestAnimationFrame | ✅ | `image-processor.js:174`, `compare-view.js:99` |
| localStorage / sessionStorage | ✅ | 全文 |
| Storage event | ✅ | `state-manager.js:619` |
| IntersectionObserver | ❌ | 未用（懒加载靠 `loading="lazy"`） |
| Web Workers | ❌ | 未用（152 张图同步渲染） |
| IndexedDB | ❌ | 未用 |
| BroadcastChannel | ❌ | 未用（只用 storage event） |

---

## 维度 5：安全（安全层）

### 5.1 XSS 风险

**47 处 `innerHTML`**，分类评估：

| 位置 | 内容来源 | 风险 |
|------|---------|------|
| `page-logic.js:186,918,1076,1137,1184,1227,1246` | `images.map(...)` / `algorithms.map(...)` 等 mock 数据 | ✅ 安全（mock 静态） |
| `components/project-context.js:134` | `projects.map(p => \`...${p.name}...\`)` | ⚠ **有风险** — 如果 `p.name` 来自用户输入（含 `<script>`）会 XSS |
| `ui-components.js:76` | 静态 SVG 字符串 | ✅ 安全 |
| `ui-components.js:248` `body.innerHTML = content` | 接受外部 HTML 字符串 | ⚠ **有风险** — showModal caller 责任 |
| `enhance/culling-enhance.js:24+` `panel.innerHTML = \`...\${...}\`` | 注入子 panel | ⚠ **中等风险** |

**projects 项目名是从 localStorage 读** — 攻击向量：
1. 攻击者诱导用户访问恶意页面
2. 恶意页面通过 `localStorage.setItem('ai-studio-projects-v1', ...)` 注入 `<img src=x onerror=alert(1)>` 作为项目名
3. 用户打开 projects.html → project-context.js:134 innerHTML 渲染 → XSS

**等级**：中（需要攻击者已能写目标用户 localStorage）

### 5.2 localStorage 数据保护

- ❌ 无加密
- ❌ 无 schema 校验（恢复时只检查字段存在，不校验类型）
- ⚠ 152 张图 ID 写入 localStorage 可能超 5-10MB 配额
- ✅ `image-data.js:120-129` 有 `console.warn('Data version mismatch')` 版本不匹配提示

### 5.3 CORS / 同源

- `image-processor.js:16` `img.crossOrigin = 'anonymous'`
- `client-gallery.js:14` 同
- ✅ Canvas `toDataURL` 不会触发 tainted（前提是图同源）

### 5.4 文件访问安全

- File System Access API（`modules/file-manager.js:11`）需用户主动 picker，✅ 安全
- webkitdirectory fallback 同样需用户主动选目录，✅ 安全

---

## 维度 6：性能（性能层）

### 6.1 资源规模

| 项 | 数量 | 单项平均 | 评估 |
|----|------|---------|------|
| `assets/samples/*.png` | 20 张 | 3 MB | 60 MB |
| mock 数据生成 | 152 张（DSC_4501-4652） | 0 | 纯元数据，无文件 |
| localStorage 写入 | 152 张图 ID + 元数据 | ~500 B/张 | ~80 KB（安全范围内） |

### 6.2 性能风险点

| 风险 | 位置 | 影响 |
|------|------|------|
| ⚠ **5 个 page init 全部跑** | `page-logic.js:35-45` | 即使在 projects.html 也跑完 culling/arena/retouch/color/workflow 4 个无用 init |
| ⚠ **152 张图同步 DOM 渲染** | `page-logic.js:186` `galleryGrid.innerHTML = images.map(...)` | 单次 innerHTML 拼接 152 个 grid 节点 |
| ⚠ **canvas 重复绘制** | `image-processor.js:47-67` applyRetouch 每次创建 2 个 canvas | 高频操作下可能 GC 抖动 |
| ✅ **loading="lazy"** | `pages/retouching.html:680`, `culling.html:1519` 等 4 处 | 视口外图片懒加载 |
| ✅ **debounce 500ms 持久化** | `state-manager.js:301-306` | 避免高频写 localStorage |
| ✅ **image cache** | `image-processor.js:9, 18-20` `imageCache.set/get` | 避免重复加载 |
| ❌ **无 Web Worker** | — | 152 张图评分/精修同步阻塞 UI |
| ❌ **无虚拟滚动** | — | 长列表一次渲染所有 DOM |
| ❌ **无图片分页** | — | 152 张图一次全显示 |

### 6.3 模拟性能 vs 真性能

`image-processor.js:190-194` `processBatch` 用 `setTimeout(r, 200+Math.random()*300)` **伪造** 处理时间（500ms 假延迟） — 演示用，可以接受。

---

## 维度 7：代码质量（质量层）— Five-Axis Review

### 7.1 Correctness（正确性）— 4/5

- ✅ 5 步业务闭环工作
- ✅ 状态机 ENGINE_STATES 定义清晰
- ⚠ 旧 `StudioState` 与新 `StateManager` 并存，**哪个是 source of truth 模糊**
- ⚠ `mock-data.js:288` 挂 `window.mockImages = StudioState.images` — 但 `state-manager.js:685` 也挂 `getSampleImages()` — 调用方需选

### 7.2 Readability（可读性）— 3/5

- ✅ IIFE 模块边界清晰
- ✅ 中文注释充分（团队是中文母语 OK）
- ⚠ `page-logic.js` 1383 行单文件管 5 个页面 — **过于密集**
- ⚠ `page-logic.js:1285-1290` 注释掉的旧 DOMContentLoaded listener — **未删除**
- ❌ 命名不一致：`window.mockImages` vs `window.sampleImages` vs `StateManager.getSampleImages()` 三个入口

### 7.3 Maintainability（可维护性）— 3/5

- ✅ 模块化（30 个 js 文件）
- ✅ 设计 tokens 集中（`colors_and_type.css` 715 行）
- ⚠ 6 页面 shell 复制 570 行 — **违反 DRY**
- ⚠ 缓存破坏 `?v=20260627-3/4/5/6` 4 个版本共存 — 缺统一构建/版本管理
- ⚠ `data-dom-id="tab-culling-back-2"` 等奇怪命名残留 — 设计稿迁移未清理
- ❌ 无 README.md / 无 ARCHITECTURE.md / 无 ADR

### 7.4 Testability（可测试性）— 1/5

- ❌ 无 `test/` 目录
- ❌ 无单测
- ❌ 无 E2E
- ❌ 无 CI
- ⚠ 大量 IIFE 私有 state 不可测
- ⚠ `window.*` 强耦合，无 DI 容器

### 7.5 Security（安全）— 3.5/5

- ✅ File System Access API 需用户授权
- ✅ Canvas crossOrigin 正确
- ⚠ `project-context.js:134` projects.map 内插 `${p.name}` 有 XSS
- ⚠ `ui-components.js:248` showModal 接受任意 HTML
- ❌ 无 CSP meta tag

---

## 维度 8：前端设计质量（设计层）⭐ 触发

> **5 个子维度** + 反模式检测

### 8.1 Design Token 应用（设计系统基础）

| Token | 状态 | 证据 |
|-------|------|------|
| **颜色** | ✅ 完整 | `colors_and_type.css:5-50` 15 个 brand + surface + text + border + state token |
| **字体** | ✅ 完整 | L46-67 font-primary/mono + 7 个 text-size + 3 个 leading + 4 个 weight |
| **间距** | ✅ 完整 | L69-100 12 个 spacing scale (1-20 rem) |
| **圆角** | ✅ 完整 | L101+ sm/md/lg/pill |
| **阴影** | ✅ 完整 | L110+ sm/md/lg/xl |
| **动效** | ✅ 完整 | L120+ fast/normal/slow + 3 种 cubic-bezier |
| **应用** | ⚠ **不彻底** | 6 页面 shell 复制 570 行内联 style — 应当用 `var(--xxx)` |

**Token 应用率估算**：
- shell.css：90% 用 var(--xxx)
- components.css：85% 用 var(--xxx)
- pages/*.html 内联 style：30% 用 var(--xxx)，70% 硬编码 hex（多处硬编码 `#141413` `#d97757` 而非 `var(--bg-primary)` `var(--brand-accent)`）

### 8.2 Anti-Slop 检测（AI 生成味）

| 反模式 | 检测结果 | 证据 |
|--------|---------|------|
| **过度渐变** | ⚠ 有 16 种 linear-gradient 配色预设 | `state-manager.js:81-98` 16 个渐变作为 mock 缩略图占位 — 是设计选择（mock 阶段） |
| **过度玻璃拟态** | ❌ 几乎无 | `shell.css` 有 1 处 `backdrop-filter: blur(20px)` (project-context-menu) |
| **过度阴影/光晕** | ❌ 无 | 没看到大 blur shadow |
| **紫粉渐变** | ❌ 无 | 主色是暖珊瑚 + 墨绿，避开了 AI 经典紫粉 |
| **emoji 滥用** | ❌ 无 | 全 SVG 图标（lucide）|
| **过度动画** | ⚠ 中等 | Toast 入场 + 模态框上滑 + 进度条 transition |
| **占位插画** | ❌ 无 | 用真实样片（`assets/samples/photo-XX.png`） |

**评价**：设计语言**克制**（暗色 + 单一暖珊瑚 accent + 真实摄影样片），**不 AI 味**。

### 8.3 Information Density（信息密度）

作为**专业摄影师工具**：

| 页面 | 密度 | 评价 |
|------|------|------|
| Projects | 中 | 项目卡片 + 类型 + 状态 + 时间 + 操作 — 适度 |
| Culling | **高** | 152 缩略图 + 7 维评分 + 7 阶段管线 + 5 预设 — 典型 pro tool |
| Arena | **高** | 对决 + Undo/Redo + 7 种决策按钮 + 缩略图带圈 |
| Retouching | **高** | 11 步开关 + 6 滑块 + 对比视图 + EXIF |
| Color | **高** | 5 算法 + 6 预设 + ROI + 参数 + 历史 |
| Workflow | **中** | 7 阶段进度条 + 实时统计 + 配置 |

**评价**：**密度合理** — 摄影师工具就该密。**没有不必要的留白**。

### 8.4 状态覆盖（Loading / Empty / Error / Success）

| 状态 | 实现 | 评价 |
|------|------|------|
| **Loading** | ✅ Progress bar + 扫描线动画 + Spinner | 完整 |
| **Empty** | ⚠ 部分 | 业务页面有"无数据"文案，**projects 列表空态需查证** |
| **Error** | ❌ 缺失 | ErrorHandler 设计好但 0 引用，实际错误不显示给用户 |
| **Success** | ✅ Toast | 完整 |

### 8.5 WCAG 2.1 AA 基础检查

| 项 | 状态 | 证据 |
|----|------|------|
| 文本对比度 | ✅ 满足 | 暗色 + `#faf9f5` 主文本 (对比比 ~14:1) |
| 焦点环 | ✅ 满足 | `components.css:89,161,188,215` 用 `var(--focus-ring)` 统一 |
| ARIA 标签 | ✅ 大量 | 104 处 `aria-*` / `role=` |
| 模态框焦点陷阱 | ✅ 完整 | `ui-components.js:174-185` `trapFocus()` + focus restore |
| 键盘导航 | ⚠ 部分 | Tab 顺序合理，但**无全局快捷键帮助面板触发的入口**（除 `?` 触发 ShortcutManager） |
| Skip navigation | ❌ 无 | 无 "Skip to main content" 链接 |
| Live regions | ✅ 有 | `ui-components.js:60` `aria-live="polite"` |
| 替代文本 | ✅ 有 | `<img alt="${img.filename}">` |
| 表单 label | ✅ 有 | `<label for="lang-zh">` 等 |

### 8.6 State.coverage 横向（页面级）

| 页面 | 加载 | 空态 | 错误 | 成功 | 评价 |
|------|------|------|------|------|------|
| Projects | ✅ loading 按钮 | ⚠ 空项目引导 | ❌ | ✅ 创建成功 toast | 中 |
| Culling | ✅ 进度 | ⚠ 0 张图 | ❌ | ✅ 完成 toast | 中 |
| Arena | ✅ | ⚠ | ❌ | ✅ | 中 |
| Retouching | ✅ Canvas 动画 | ⚠ 未选图 | ❌ | ✅ | 中 |
| Color | ✅ | ⚠ | ❌ | ✅ | 中 |
| Workflow | ✅ 7 阶段进度 | ⚠ 0 文件 | ❌ | ✅ 完成 toast | 中 |

**结论**：**错误态**普遍缺失，**空态**需逐页查证。

### 8.7 暗色主题一致性

| 维度 | 状态 |
|------|------|
| 主背景 | `var(--bg-primary)` `#141413` 一致 |
| 次背景 | `var(--bg-secondary)` `#1e1e1c` 一致 |
| 表面 | `var(--bg-surface)` `#faf9f5`（注意是**浅色**，与暗色 header 形成对比）— 评价：典型"暗 header + 浅 body"分层设计 |
| 文字 | 4 级 token 一致 |
| Border | 4 级 token 一致 |
| 滚动条 | ⚠ `shell.css:9-11` `.no-scrollbar` 全局隐藏 — 可能影响可发现性 |

### 8.8 微交互 / 动效

| 位置 | 动效 | 评价 |
|------|------|------|
| Toast | 入场位移 + 0.25s 淡出 | ✅ 流畅 |
| Modal | uiFadeIn + uiSlideUp + uiSlideDown | ✅ |
| Progress bar | width 0.3s ease | ✅ |
| GPU VRAM | width 500ms ease | ✅ |
| Project Context 下拉 | 200ms cubic-bezier(0.4, 0, 0.2, 1) | ✅ |
| Tab active | hover translateY(-1px) | ✅ 微动效 |
| 数字滚动 | cubic ease-out 1s | ✅ |
| Spinner | 0.8s linear 旋转 | ✅ |
| 扫描线动画 | requestAnimationFrame | ✅ |

**评价**：动效**克制**（大部分 200-300ms），**不喧宾夺主**。

### 8.9 图标系统

- **Lucide** v1.8.0 via CDN
- 6 个 tab 都有专属 SVG（camera / eye / grid / sparkle / palette / lightning）
- inline SVG（不是 data-icon 引用） — 控制权强但维护成本略高
- 24x24 / 16x16 / 14x14 三档尺寸

### 8.10 设计语言总结

> **克制、暗色、专业、真实**
>
> - 暖珊瑚 + 墨绿/天蓝点缀
> - 暗 header + 浅 body 分层
> - 真实摄影作品（不用 stock 假图）
> - 高信息密度（pro 工具定位）
> - 动效克制（200-300ms）
> - 反 AI 味（避紫粉渐变 / 玻璃拟态 / emoji）
>
> **不完美**：
> - 错误反馈缺失（ErrorHandler 0 引用）
> - shell 复制 570 行（DRY 违反）
> - 内联 style 硬编码 hex（30%）

---

## Stage 3 总结评分

| 维度 | 评分 | 关键发现 |
|------|------|---------|
| D1 功能流程 | 9/10 | 5 步手动 + 7 阶段自动闭环完整 |
| D2 架构 | 6/10 | IIFE 干净但 5 个 page init 全跑 + shell 复制 |
| D3 数据/状态 | 6/10 | StateManager 设计好，但 StudioState 残留 + mock 重复 |
| D4 集成/可观测 | 4/10 | ErrorHandler 0 引用是最大遗憾 |
| D5 安全 | 7/10 | project-context XSS 中等风险，无 CSP |
| D6 性能 | 6/10 | 152 张图无虚拟滚动/分页/Worker，但 lazy+cache+debounce |
| D7 质量 | 3/10 | 无测试无文档无 CI 是 demo 致命伤 |
| D8 设计质量 | 7.5/10 | Token 完整 + 暗色克制 + 真实样片；缺错误反馈 + shell DRY |

**加权总分（功能权重 2x / 设计权重 1.5x / 质量权重 0.5x）**:
- = (9×2 + 6 + 6 + 4 + 7 + 6 + 3×0.5 + 7.5×1.5) / 9.5
- = (18 + 6 + 6 + 4 + 7 + 6 + 1.5 + 11.25) / 9.5
- = 59.75 / 9.5
- ≈ **6.3 / 10**

**整体评价**：作为**demo 程序**，**功能闭环完整 + 前端设计专业**。作为**可上线产品**，**缺测试/文档/CI + ErrorHandler 集成 + XSS 防护 + shell DRY** 是必填项。
