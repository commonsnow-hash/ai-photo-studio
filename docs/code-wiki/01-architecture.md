# 01 - 系统架构

> **范围：** 6 页面 + 30 模块的整体架构、依赖关系、加载顺序

---

## 1. System Context

```
┌──────────────────────┐         ┌──────────────────────┐
│      用户/摄影师      │         │   浏览器（Chrome/    │
│  (项目主理 + 客户)     │ ◀────▶  │   Edge 推荐，FS API）│
└──────────────────────┘         └──────────┬───────────┘
                                              │ HTTP
                                              ▼
                          ┌─────────────────────────────────┐
                          │   静态文件服务（http-server）     │
                          │   或直接 file:// 打开            │
                          └──────────────┬──────────────────┘
                                         │ 提供
                                         ▼
                          ┌─────────────────────────────────┐
                          │   AI Photo Studio（纯前端）     │
                          │   - 6 HTML 页面                  │
                          │   - 30 JS 模块                  │
                          │   - 60 MB 样片（assets/samples） │
                          └──────────────┬──────────────────┘
                                         │ 写入
                                         ▼
                          ┌─────────────────────────────────┐
                          │   浏览器原生存储                  │
                          │   - localStorage（持久）         │
                          │   - sessionStorage（跨页）       │
                          │   - IndexedDB（未使用）          │
                          └─────────────────────────────────┘
```

**环境约束**：
- 浏览器推荐 Chrome/Edge（用 File System Access API）
- Safari / Firefox 部分 API 受限（webkitdirectory 降级）
- 不需要任何后端

---

## 2. Container View（运行时组件）

```
┌─ Browser Tab（每个 tab 一份独立运行时）────────────────────────────┐
│                                                                      │
│  ┌─ 单一 HTML 页面（pages/X.html）──────────────────────────────┐  │
│  │  <head>                                                       │  │
│  │    tailwind CDN (4.3.1) → 实时编译 utility class              │  │
│  │    lucide CDN (1.8.0)   → 注入 lucide 全局                    │  │
│  │    colors_and_type.css   → 设计 token (715 行)                 │  │
│  │    shell.css             → Header/Tab/Footer 公共样式 (393 行)  │  │
│  │    components.css        → Toggle/Slider/Upload 公共组件 (347 行)│  │
│  │  </head>                                                      │  │
│  │  <body>                                                       │  │
│  │    6 页面 shell（重复 ~95 行 × 6 = 570 行）                    │  │
│  │    main content（每页专属）                                    │  │
│  │  </body>                                                      │  │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─ JS 运行时 ──────────────────────────────────────────────────┐  │
│  │  阶段 1: 基础层（无依赖）                                       │  │
│  │    StateManager（704L）→ 全局状态机                              │  │
│  │    UI Components（569L）→ 通用 UI 原子                          │  │
│  │    ProjectManager（19KB）→ 项目 CRUD                            │  │
│  │    ProjectContext（5KB）→ 项目下拉                              │  │
│  │  阶段 2: 工具层                                                │  │
│  │    File Manager（8KB）→ FS API + webkitdirectory 降级          │  │
│  │    ImageData Utils（4KB）→ 统一图片数据格式                    │  │
│  │    ProjectImages Utils（3KB）→ 按项目返回图片库                │  │
│  │    BatchPanel（12KB）+ StepIndicator（5KB）                    │  │
│  │  阶段 3: 业务引擎层（核心）                                     │  │
│  │    CullingEngine（8KB）→ 7 阶段选片管线                         │  │
│  │    ArenaManager（10KB）→ Arena 7 决策 + Undo/Redo              │  │
│  │    RetouchEngine（8KB）→ 11 步精修管线                         │  │
│  │    ColorEngine（8KB）→ 5 种调色算法                            │  │
│  │    WorkflowEngine（22KB）→ P0-P6 七阶段流水线                  │  │
│  │  阶段 4: 数据/图像层                                           │  │
│  │    Mock Data（9KB）→ 152 张 + 12 Arena 组（老 StudioState）     │  │
│  │    ImageProcessor（6KB）→ Canvas 精修/调色/扫描动画            │  │
│  │    Page Logic（44KB）→ 5 页面 init dispatcher                  │  │
│  │  阶段 5: 增强层                                                │  │
│  │    EXIF Reader（14KB）→ 轻量 EXIF 解析                        │  │
│  │    FilterSort（6KB）→ 筛选排序                                │  │
│  │    ShortcutManager（27KB）→ 3 套快捷键方案                     │  │
│  │    CompareView（39KB）→ 5 模式对比                             │  │
│  │    ReferencePresets（8KB）→ 调色风格预设                       │  │
│  │    WatermarkTool（10KB）→ 水印                                │  │
│  │    ClientGallery（30KB）→ 客户选片导出                        │  │
│  │    + 3 页面 enhance（注入式增强）                              │  │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─ 浏览器原生存储 ──────────────────────────────────────────────┐ │
│  │  localStorage:                                                │  │
│  │    ai-studio-demo-state-v2 (核心状态, ~80KB)                  │  │
│  │    ai-studio-projects-v1 (项目列表)                            │  │
│  │    ai-studio-current-project-v1 (当前项目)                    │  │
│  │    ai-studio-shortcuts / ai-studio-shortcut-scheme            │  │
│  │    ai-studio-watermark-configs                                │  │
│  │    aiPhotoStudio.filterPresets (前缀不统一 ⚠)                 │  │
│  │  sessionStorage:                                              │  │
│  │    ai-studio_selectedImages / winners / retouchedImages       │  │
│  │    ai-studio_colorGradedImages / currentImages                 │  │
│  └─────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 3. Module Dependency Graph

```dot
digraph G {
  rankdir=LR;
  node [shape=box, style="rounded,filled", fillcolor=lightblue];

  // 阶段 1: 基础层
  SM [label="state-manager.js\n(704L)"];

  // 阶段 2: 工具层
  ID [label="utils/\nimage-data.js"];
  PI [label="utils/\nproject-images.js"];
  BP [label="BatchPanel\n(12KB)"];
  SI [label="StepIndicator\n(5KB)"];

  // 阶段 3: 业务引擎
  CE [label="CullingEngine"];
  AM [label="ArenaManager"];
  RE [label="RetouchEngine"];
  COE [label="ColorEngine"];
  WE [label="WorkflowEngine"];
  PM [label="ProjectManager"];
  PC [label="ProjectContext"];

  // 阶段 4: 数据/图像
  MD [label="mock-data.js"];
  IP [label="ImageProcessor"];
  PL [label="page-logic.js\n(1383L)"];

  // 阶段 5: 增强
  EXIF [label="EXIFReader"];
  FS [label="FilterSort"];
  SC [label="ShortcutManager"];
  CV [label="CompareView"];
  RP [label="ReferencePresets"];
  WM [label="WatermarkTool"];
  CG [label="ClientGallery"];
  UI [label="ui-components.js"];
  EH [label="error-handler.js"];
  CT [label="constants.js"];
  DB [label="data-bridge.js"];

  // 依赖
  SM -> CT;
  PM -> SM [label="订阅"];
  PC -> PM;
  ID -> SM;
  PI -> PM;
  BP -> ID;
  SI -> ID;
  CE -> ID;
  AM -> ID;
  RE -> IP;
  COE -> IP;
  WE -> CE;
  WE -> AM;
  WE -> RE;
  WE -> COE;
  WE -> IP;
  PL -> SM;
  PL -> CE;
  PL -> AM;
  PL -> RE;
  PL -> COE;
  PL -> WE;
  PL -> IP;
  PL -> MD;
  PL -> UI;
  PL -> ID;
  EXIF -> SM;
  FS -> SM;
  SC -> SM;
  CV -> SM;
  CV -> IP;
  RP -> COE;
  WM -> IP;
  CG -> IP;
  CG -> SM;
}
```

**依赖观察**：
- StateManager 是核心（被 12+ 模块依赖）
- ProjectManager ← ProjectContext（强制紧耦合）
- WorkflowEngine 是聚合点（依赖所有业务引擎）
- `error-handler.js` **被设计但不被任何模块引用**（⚠ 半成品抽象）

---

## 4. 加载顺序（5 阶段）

以 `pages/culling.html` 第 1280-1833 行为例（实测）：

```html
<!-- 阶段 1: 基础层 -->
<script src="../js/state-manager.js?v=20260627-3"></script>
<script src="../js/modules/project-manager.js?v=20260627-6"></script>
<script src="../js/components/project-context.js?v=20260627-6"></script>
<script src="../js/ui-components.js?v=20260627-3"></script>

<!-- 阶段 2: 工具层 -->
<script src="../js/utils/image-data.js?v=20260627-3"></script>
<script src="../js/utils/project-images.js?v=20260627-3"></script>
<script src="../js/components/batch-panel.js?v=20260627-3"></script>
<script src="../js/components/step-indicator.js?v=20260627-3"></script>

<!-- 阶段 3: 业务引擎层 -->
<script src="../js/modules/file-manager.js?v=20260627-3"></script>
<script src="../js/modules/culling-engine.js?v=20260627-3"></script>
<script src="../js/modules/arena-manager.js?v=20260627-3"></script>
<script src="../js/modules/retouch-engine.js?v=20260627-3"></script>
<script src="../js/modules/color-engine.js?v=20260627-3"></script>
<script src="../js/modules/workflow-engine.js?v=20260627-3"></script>

<!-- 阶段 4: 数据/图像层 -->
<script src="../js/mock-data.js?v=20260627-3"></script>
<script src="../js/image-processor.js?v=20260627-3"></script>
<script src="../js/page-logic.js?v=20260627-3"></script>

<!-- 阶段 5: 增强层（culling.html 专属） -->
<script src="../js/modules/exif-reader.js"></script>
<script src="../js/modules/filter-sort.js"></script>
<script src="../js/modules/shortcut-manager.js"></script>
<script src="../js/modules/compare-view.js"></script>
<script src="../js/modules/reference-presets.js"></script>
<script src="../js/modules/watermark-tool.js"></script>
<script src="../js/modules/client-gallery.js"></script>
<script src="../js/enhance/culling-enhance.js"></script>
```

**关键观察**：
- ⚠ **缓存破坏分散**：4 个版本（v=20260627-3/4/5/6）共存 — 迭代频繁但缺统一版本管理
- `tailwindcss/browser@4.3.1` 是**实时编译**（CDN），非生产构建
- `lucide@1.8.0` 是 UMD 全局注入

---

## 5. 技术栈总览

| 类别 | 选型 | 关键文件 |
|------|------|---------|
| HTML | HTML5 | `pages/*.html` |
| CSS 基础 | 原生 CSS + Custom Properties | `colors_and_type.css` |
| CSS 框架 | Tailwind 4.3.1 (CDN, 实时编译) | `pages/*.html:8` |
| CSS 公共样式 | shell.css + components.css | `css/` |
| 图标 | Lucide 1.8.0 (CDN, UMD) | `pages/*.html:9` |
| 字体 | Outfit + JetBrains Mono (Google Fonts) | `colors_and_type.css:47-48` |
| JS | 原生 ES2020+ (IIFE 模块) | `js/**` |
| 状态 | 自研 StateManager | `js/state-manager.js` |
| 跨页 | DataBridge (sessionStorage) | `js/data-bridge.js` |
| 图像 | Canvas API + CSS Filter | `js/image-processor.js` |
| 文件 | File System Access API + webkitdirectory | `js/modules/file-manager.js` |
| 构建 | **无** | — |
| 包管理 | **无**（无 package.json） | — |
| 测试 | **无** | — |
| CI/CD | **无** | — |
| 后端 | **无** | — |
| 数据库 | **无**（用 localStorage 替代） | — |

---

## 6. 关键架构决策

> 详见 [08-decision-log.md](08-decision-log.md)

- **ADR-001** 用 IIFE + window.* 而非 ESM
- **ADR-002** 拆 6 HTML 而非单页 SPA
- **ADR-003** localStorage 作主存储（无 IndexedDB）
- **ADR-004** Tailwind CDN 而非构建后 CSS
- **ADR-005** StateManager（IIFE）替代 class State

---

## 7. 架构债清单（Zombie Code / 重复）

| 类别 | 位置 | 描述 | 影响 |
|------|------|------|------|
| **重复数据** | `mock-data.js:123-148` + `state-manager.js:17-42` | PRESETS 数组重复 | 改一处忘另一处 |
| **重复数据** | `mock-data.js:9-30` + `state-manager.js:47-68` | SAMPLE_IMAGES 重复 | 同上 |
| **老状态残留** | `mock-data.js:153-281` + `page-logic.js:179,407` | StudioState 旧状态仍被读 | Source of truth 模糊 |
| **死代码** | `mock-data.js:288` 挂 `window.mockImages` | `page-logic.js:408,889` 仍读 `window.sampleImages` | 老全局与新 StateManager 共存 |
| **空 Partial** | `partials/project-shell.html` (169L) | 早期尝试抽 partial，**未运行引入** | 误导新读者 |
| **页重复** | 6 HTML 各重复 ~95 行 shell | 570 行纯复制 | 改一处要改 6 处 |
| **空功能** | 6 HTML 的 lang radio (中/EN) | 视觉存在，**无 JS 行为** | UI 误导 |
| **死模板** | 6 HTML 的 GPU badge `RTX 4090` | 完全硬编码，无 JS 引用 | 静态装饰 |

**重复示例**（PRESETS）：

```js
// mock-data.js:123-148
const presets = [
  { id: 'wedding', name: '婚礼跟拍', ... },
  { id: 'portrait', name: '人像写真', ... },
  { id: 'event', name: '活动记录', ... }
];

// state-manager.js:17-42
const PRESETS = [
  { id: 'wedding', name: '婚礼跟拍', description: '保留仪式、情感、细节', icon: 'heart', color: '...', accentColor: '...' },
  { id: 'portrait', name: '人像写真', description: '...', ... },
  { id: 'event', name: '活动记录', description: '...', ... }
];
```

> 两边**字段不一致**（老版只 3 字段，新版 6 字段），且老版 `color` 是 `var(--brand-accent)` 字符串，新版是 `rgba(...)` 颜色。

---

## 8. 改进建议（架构层）

按 ROI 排序：

| 优先级 | 改进 | 工作量 | 收益 |
|--------|------|--------|------|
| 🔴 P0 | 抽 shell 到 `partials/`，JS include 复用 | 中 | 消除 570 行重复 |
| 🔴 P0 | 删 `StudioState` 旧状态，全部走 StateManager | 小 | 消除 source of truth 模糊 |
| 🟡 P1 | 删 `partials/project-shell.html`（未用） | 极小 | 减误导 |
| 🟡 P1 | 删 `window.mockImages` / `window.sampleImages` 全局 | 小 | 减命名冲突 |
| 🟡 P1 | 统一 localStorage key 前缀 `ai-studio_` | 极小 | 一致性 |
| 🟢 P2 | PRESETS / SAMPLE_IMAGES 抽到 `constants.js` 单一源 | 小 | 改一处生效 |
| 🟢 P2 | 加 npm + Vite，把 Tailwind 改成构建时 | 中 | 性能 + 一致 |
| 🟢 P2 | 加 CSP meta tag | 极小 | 安全基线 |
