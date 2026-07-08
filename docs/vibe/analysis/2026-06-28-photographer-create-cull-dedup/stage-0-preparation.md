# Stage 0 — Preparation

## 目的

为"摄影师建立项目 → 智能选片 → 照片去重"业务闭环的分析确定输出路径、分析视角、分析深度。

## 输入

- 用户请求：「Use Skill: vibe-analysis 详细分析一个摄影师使用我们系统-建立项目-智能选片-照片去重的前端操作、功能实现、业务流程闭环」

## 输出

### 输出路径
- 默认 `docs/code-wiki/`，本任务输出到 `docs/code-wiki/photographer-create-cull-dedup/`
- 中间产物：`docs/vibe/analysis/2026-06-28-photographer-create-cull-dedup/`

### scope 子集

| Scope | 是否启用 | 说明 |
|-------|---------|------|
| **business-flow** | ✅ 主视角 | 摄影师从建立项目到智能选片再到照片去重的完整业务闭环 |
| **architecture** | ✅ 辅助视角 | 前端功能实现：涉及的页面、组件、JS 模块 |
| data-layer | ❌ | mock-data.js / state-manager.js 仅作为实现机制引用 |
| deployment | ❌ | 不涉及 |

### depth
- **`deep`**：详细分析所有涉及的文件，包括 HTML 入口、JS 模块、组件、状态管理器；逐文件标注关键代码行，画数据流图，给出可执行的"摄影师操作剧本"和功能实现映射表。

### 分析视角
1. **前端操作视角**：摄影师在 UI 上每一步的具体动作（操作剧本）
2. **功能实现视角**：每个操作背后由哪些 JS 模块/函数负责，调用链如何
3. **业务流程闭环视角**：状态如何从"无项目"→"已建项目"→"已选片"→"已去重"→"传递到下一步"

## 业务边界

### 包含范围（In-Scope）
- 项目列表页（projects.html）创建/选择/打开项目
- 智能选片页面（culling.html）：点选/批量/预设/比例/开始选片
- **Arena 对决页面（arena.html）：照片去重的核心 UI** — 分组、7 种决策、撤销/重做、自动决策
- 涉及的模块：ArenaManager / CullingEngine / StateManager / ProjectContext

### 不包含范围（Out-of-Scope）
- Retouching、ColorGrading、Workflow 三页只作为"数据出口"提及，不深入其内部逻辑
- 后端 API（本项目为前端 Demo）

## 关键发现：照片去重的双重身份

> 通过 grep 全局扫描，发现"照片去重"在本项目中有**两个层次**：
>
> 1. **Culling 阶段**（[culling-engine.js:13](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L13)）：选片 7 阶段管线中的"去重分组"阶段（感知哈希、相似组聚类），是**隐式**的算法阶段
> 2. **Arena 阶段**（[workflow-engine.js:11](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L11) 与 [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html)）：用户**显式**参与的 Arena 对决页面，是照片去重的**主战场**
>
> 本次分析聚焦于 Arena 对决页面的照片去重 UI（ArenaManager 模块）。

## 关键文件清单（待 Stage 1 验证）

### 入口页面
- `pages/projects.html` — 项目列表与创建入口
- `pages/culling.html` — 智能选片页面
- `pages/arena.html` — 照片去重（**新增**）

### 核心模块（已有 + 新增）
- `js/modules/project-manager.js` — 项目 CRUD
- `js/components/project-context.js` — 顶栏项目上下文
- `js/state-manager.js` — 统一状态层
- `js/mock-data.js` — Mock 数据源
- `js/modules/culling-engine.js` — 智能选片核心引擎
- **`js/modules/arena-manager.js`** — **Arena 去重引擎**（核心）

### 增强层
- `js/enhance/culling-enhance.js` — 智能选片增强
- `js/enhance/arena-enhance.js` — Arena 增强（待确认）

## Run-ID
- `2026-06-28-photographer-create-cull-dedup`
- 区别于之前的 `2026-06-28-photographer-create-cull`，本任务新增"照片去重"环节

## 质量自检

### 反幻觉自检
- ✅ scope/depth 基于用户明确表述
- ✅ run-id 符合 `YYYY-MM-DD-关键词` 格式
- ✅ 关键发现基于实际 grep 验证（照片去重双重身份）

## 质量评分: 100/100
- 已确认项: 3/3（输出路径、scope、depth）
- 评分: (3/3) × 100 = 100%

---

**阶段 0 完成。产物已保存到 `docs/vibe/analysis/2026-06-28-photographer-create-cull-dedup/stage-0-preparation.md`**

**Run-ID**: `2026-06-28-photographer-create-cull-dedup`

**关键发现**："照片去重" 在本项目中通过 Arena 对决页面显式实现（核心），同时也是 CullingEngine 算法管线的隐式阶段。