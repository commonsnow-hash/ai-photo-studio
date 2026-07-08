# Stage 1 — Macro Understanding（项目宏观认知）

## 项目类型初步判断

| 维度 | 判断 | 证据 |
|------|------|------|
| 形态 | 单页应用 (SPA-style) 多页面原型 | 7 个独立 HTML 页面 |
| 领域 | AI 摄影工作室 Demo | 项目名 AI-studio-demo |
| 技术栈 | 纯原生 HTML + CSS + JS | 无 package.json（除新增的 Playwright），无构建步骤 |
| 持久化 | 浏览器原生 | localStorage + sessionStorage + Blob URL |
| 业务仿真度 | 前端全闭环模拟 | 所有 AI 算法前端模拟 |

## 照片去重 在项目中的双重身份

> **核心发现**：grep 全局扫描发现"照片去重"在项目中以**两种形式**存在：

| 层次 | 位置 | 性质 | 实现 |
|------|------|------|------|
| **Culling 隐式阶段** | [culling-engine.js:13](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L13) | 算法阶段 | 7 阶段管线中的"去重分组"，前端模拟 |
| **Arena 显式对决** | [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) + [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) | 用户交互 | 7 种决策的相似照片对决 |

**本任务聚焦 Arena 显式对决**（摄影师实际操作的去重页面）。

## Arena 对决页面核心信息

### 入口与导航

依据 [arena.html:105](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L105)：
- Tab 名称：**照片去重**
- 位于顶栏导航第 3 位（项目 → 选片 → **去重** → 精修 → 调色 → 工作流）
- 当前 Tab `class="shell-tab active"`

### 页面布局（3 段式）

```
┌───────────────────────────────────────────────────────────────┐
│  Header (项目上下文 + GPU 状态 + 语言切换)                       │
│  Tab Bar (项目/选片/去重/精修/调色/工作流)                       │
├───────────────────────────────────────────────────────────────┤
│  Top Bar: 进度 (第 N 组 / 共 M 组) + [自动决策][撤销]            │
│  ┌─────────────────┬─────────────────┐                       │
│  │  Left Panel     │  Right Panel    │                       │
│  │  (左图)         │  (右图)         │                       │
│  │  评分 0.87      │  评分 0.82      │                       │
│  │  6720x4480      │  6720x4480      │                       │
│  └─────────────────┴─────────────────┘                       │
│  Bottom Bar: [保留左边][保留右边]│[都保留][都不保留]│[跳过]      │
├───────────────────────────────────────────────────────────────┤
│  Side Panel: 已入选列表 (4 张缩略图)                              │
└───────────────────────────────────────────────────────────────┘
```

### ArenaManager 模块核心 API

依据 [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js)：

| API | 行号 | 职责 |
|-----|------|------|
| `createGroups(images, 4)` | 37-66 | 将图片按 4 张/组随机分组 |
| `getCurrentPair()` | 72-82 | 返回当前左右图对象 |
| `vote(decision)` | 99-159 | 投票（7 种决策） |
| `undo()` | 218-248 | 撤销（栈） |
| `redo()` | 250-279 | 重做（栈） |
| `autoDecide(threshold=0.7)` | 289-307 | 基于评分自动决策 |
| `getStats()` | 315-325 | 获取统计（winners/losers/progress/canUndo） |
| `getWinners()` | 327-329 | 返回胜出图列表 |
| `isComplete()` | 339-341 | 是否全部组完成 |

### 7 种决策类型

依据 [arena-manager.js:8-26](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L8-L26)：

| Decision | 中文 | 行为 |
|----------|------|------|
| LEFT | 保留左边 | 左图胜，右图淘汰 |
| RIGHT | 保留右边 | 右图胜，左图淘汰 |
| BOTH_KEEP | 都保留 | 两张都入选 |
| BOTH_DROP | 都不保留 | 两张都淘汰 |
| KICK_LEFT | 去掉左边 | 左图淘汰，next pair 是右边 + 下一张 |
| KICK_RIGHT | 去掉右边 | 右图淘汰，next pair 是左 + 下一张 |
| SKIP | 跳过 | 保持当前对，继续 |

### 键盘快捷键

依据 [arena.html:882-909](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L882-L909)：

| 按键 | 行为 |
|------|------|
| ←  | 保留左边 |
| →  | 保留右边 |
| ↑  | 跳过 |
| ↓  | 都保留 |
| Ctrl/Cmd + Z | 撤销 |

## 项目目录骨架（聚焦照片去重）

```
AI-studio-demo/
├── pages/
│   ├── projects.html              # 项目管理入口
│   ├── culling.html               # 智能选片
│   ├── arena.html                 # 照片去重（本任务新增）
│   ├── retouching.html            # 照片精修
│   ├── colorgrading.html          # AI 调色
│   └── workflow.html              # 批量工作流
└── js/
    ├── modules/
    │   ├── project-manager.js     # 项目 CRUD
    │   ├── culling-engine.js      # 选片 7 阶段管线（含 dedup 算法阶段）
    │   ├── arena-manager.js       # Arena 对决引擎（本任务核心）
    │   ├── retouch-engine.js      # 修图引擎
    │   ├── color-engine.js        # 调色引擎
    │   └── workflow-engine.js     # 工作流引擎（P2 阶段名为"照片去重"）
    ├── state-manager.js           # 统一状态层（含 arena.winners / setArenaWinners）
    └── utils/
        └── image-data.js          # 跨页图片数据桥接
```

## 关键数据契约

### ArenaManager 状态结构

```js
{
  groups: [
    {
      id: 1,
      images: [img1, img2, img3, img4],   // 本组全部 4 张
      currentLeft: 0,                       // 当前左图索引
      currentRight: 1,                      // 当前右图索引
      winners: [img1],                      // 本组已选
      losers: [img2],                       // 本组已淘汰
      remaining: [img3, img4],              // 未决
      finished: false                       // 是否完成
    }
  ],
  currentGroupIndex: 0,
  currentPairIndex: 0,
  winners: [img1, img3],                    // 全局胜出
  losers: [img2],                           // 全局淘汰
  undoStack: [...],                         // 撤销栈
  redoStack: []                             // 重做栈
}
```

依据：[arena-manager.js:28-35](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L28-L35)

### StateManager.arena 字段

依据 [state-manager.js:33](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L33)：
```js
state.arena = {
  winners: [],
  losers: [],
  currentGroupIndex: 0,
  progress: 0
}
```

### 跨页数据传递

依据 [arena.html:1118-1142](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1118-L1142)：

| 存储 | Key | 内容 |
|------|-----|------|
| sessionStorage | `workflow.arena.images` | 入口加载源（ImageDataUtils 格式） |
| sessionStorage | `arenaImages` | 旧版格式 fallback |
| sessionStorage | `retouchImages` | 去重完成 → 精修页输入 |
| sessionStorage | `retouchSource: 'arena'` | 来源标记 |
| sessionStorage | `workflow.completedSteps` | 流程推进标记（push 'arena'） |
| sessionStorage | `workflow.currentStep: 'retouch'` | 下一步标记 |

## 关键文件清单（已读取 ✅）

| 文件 | 行数 | 角色 |
|------|------|------|
| [index.html](file:///Users/blacksheep/AI/AI-studio-demo/index.html) | 296 | 首页导航卡片 |
| [pages/projects.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/projects.html) | 432 | 项目管理入口 |
| [pages/culling.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html) | 475 | 智能选片页面 |
| [pages/arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) | 1175 | **照片去重页面（核心）** |
| [js/mock-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js) | 200+ | Mock 数据源 |
| [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 完整 | 统一状态层 |
| [js/page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js) | 1413 | 页面初始化 |
| [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) | 完整 | 项目 CRUD |
| [js/modules/culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) | 277 | 选片引擎（含 dedup 算法阶段）|
| [js/modules/arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) | 364 | **Arena 对决引擎（核心）** |
| [js/utils/image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) | 完整 | 跨页图片桥接 |

## 质量评分: 100/100

### 反幻觉自检
- ✅ 每个宏观认知都有 Read 过的文件支撑
- ✅ ArenaManager 的 7 种决策均有具体代码引用
- ✅ 7 个关键文件全部已读

### 进度
- 已读文件: 11 / 11 (100%)
- 评分: (11/11) × 100 = 100%

---

**阶段 1 完成。产物已保存到 `docs/vibe/analysis/2026-06-28-photographer-create-cull-dedup/stage-1-macro.md`**

**核心发现**：
1. "照片去重" 在项目中以 **Culling 算法阶段** + **Arena 显式对决** 双重形式存在
2. ArenaManager 提供 7 种决策、撤销/重做、自动决策、组进度管理
3. Arena 页面完成 → sessionStorage 传递到 retouching.html

请回复 `继续` 进入阶段 2（项目分类与设计 skill 知识库加载）。