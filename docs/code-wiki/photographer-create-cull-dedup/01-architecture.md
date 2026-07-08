# 01 — 架构设计

> 范围：建立项目 + 智能选片 + 照片去重三个环节所涉及的架构设计决策。

---

## 1. 架构风格（一句话）

**纯原生前端 SPA-like 多页面应用，采用"分层 + 模块自治 + 双状态层渐进迁移"的混合架构**，其中**照片去重是 Arena 对决引擎驱动的决策密集型页面**。

---

## 2. 三段闭环分层架构

```
┌──────────────────────────────────────────────────────────────────┐
│                          视图层（View）                          │
│  pages/projects.html          # 项目管理入口                      │
│  pages/culling.html           # 智能选片                          │
│  pages/arena.html             # 照片去重（本任务核心）             │
│  pages/retouching.html        # 照片精修                          │
└──────────────────────────────────────────────────────────────────┘
                              ▲ 触发事件
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          引擎层（Engine）                         │
│  modules/project-manager.js   # 项目 CRUD                         │
│  modules/culling-engine.js    # 选片 7 阶段管线（含 dedup）       │
│  modules/arena-manager.js     # Arena 对决引擎（核心）            │
│  modules/file-manager.js      # 文件/图片管理                     │
└──────────────────────────────────────────────────────────────────┘
                              ▲
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          状态层（State）                          │
│  state-manager.js             # 统一状态层                        │
│  - state.arena.{winners, losers, currentGroupIndex, progress}     │
│  - state.workflowImages.arena                                   │
└──────────────────────────────────────────────────────────────────┘
                              ▲
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          数据层（Data）                           │
│  mock-data.js                 # Mock 数据源                       │
│  utils/image-data.js          # 跨页图片桥接                      │
│  localStorage + sessionStorage                                     │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. 模块通信方式（照片去重特化）

### 3.1 ArenaManager 内部通信

ArenaManager 是**纯函数式 IIFE 模块**，所有状态封装在闭包内：

```js
const ArenaManager = (() => {
  let groups = [];           // 分组结果
  let winners = [];          // 全局胜出
  let undoStack = [];        // 撤销栈
  
  return { createGroups, vote, undo, redo, ... };
})();
```

**通信方式**：纯函数调用 + 返回值。

### 3.2 Arena 页面 → ArenaManager

依据 [arena.html:721](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L721)：

```js
ArenaManager.createGroups(arenaImages, 4);   // 初始化
const pair = ArenaManager.getCurrentPair();  // 读取
const result = ArenaManager.vote('left');    // 写入
const stats = ArenaManager.getStats();       // 读取
```

### 3.3 Arena 页面 → StateManager

依据 [arena.html:913-918](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L913-L918)：

```js
if (window.ProjectManager && window.StateManager) {
  const project = ProjectManager.getCurrentProject();
  if (project) {
    StateManager.applyProjectSettings(project);
  }
}
```

⚠️ **观察**：Arena 页面**没有**显式调用 `StateManager.setArenaWinners()`，数据通过 `sessionStorage` 传递。**StateManager.arena 字段主要被持久化层使用**。

### 3.4 跨页通信

| 方式 | 路径 |
|------|------|
| sessionStorage | `workflow.arena.images` (Arena 读) → `workflow.retouch.images` (Retouching 读) |
| sessionStorage | `retouchImages` + `retouchSource: 'arena'` |
| Step Indicator | 通过 `sessionStorage.workflow.completedSteps` 推进 |

---

## 4. 依赖方向

✅ **严格单向**（下层 → 上层不可逆）：

```
HTML → 内联脚本 → ArenaManager → StateManager
                          ↓
                     sessionStorage
                          ↓
                     retouching.html
```

⚠️ **架构特点**：
- ArenaManager 完全自治（无外部依赖）
- 页面逻辑与 ArenaManager 解耦（通过标准 API）
- sessionStorage 作为跨页"消息总线"

---

## 5. 关键设计决策

| 决策 | 文件 | 理由 |
|------|------|------|
| 7 种决策而非 2 种 | [arena-manager.js:8-16](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L8-L16) | 满足专业摄影师多样化决策需求 |
| 撤销栈完整保存状态 | [arena-manager.js:84-97](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L84-L97) | 撤销时不依赖增量 diff，实现简单 |
| autoDecide 基于评分差距 | [arena-manager.js:289-307](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L289-L307) | 接近 → 难判断；远 → 易判断 |
| 默认 4 张/组 | [arena.html:721](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L721) | 平衡效率与决策深度 |
| 键盘 ←→↑↓ 绑定 | [arena.html:882-909](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L882-L909) | 专业工具必须键盘可达 |

---

## 6. 照片去重的双重身份

```
┌────────────────────────────────────────────────────┐
│  CullingEngine 中的 dedup 阶段（隐式）               │
│  - 7 阶段管线中的第 5 阶段                           │
│  - 模拟"感知哈希、相似组聚类"                        │
│  - 前端模拟，结果写 phaseResults.dedup               │
└────────────────────────────────────────────────────┘
                      ↕（不同层次）
┌────────────────────────────────────────────────────┐
│  ArenaManager 对决引擎（显式）                       │
│  - 摄影师手动对决两组相似照片                         │
│  - 7 种决策 + 撤销/重做                              │
│  - 选出 winners 传递到下一步                         │
└────────────────────────────────────────────────────┘
```

**为什么需要双重？**
- CullingEngine 的 dedup 是**粗筛**（AI 自动）
- ArenaManager 是**精筛**（摄影师人工确认）
- 两者协同：粗筛找出疑似重复组 → 精筛决定保留谁

---

## 7. 架构健康度评分

| 维度 | 评分 | 说明 |
|------|------|------|
| **模块化** | 9/10 | ArenaManager 隔离极佳，无外部依赖 |
| **依赖方向** | 8/10 | 单向清晰，但 sessionStorage 与 StateManager 双重持久化 |
| **可测试性** | 7/10 | ArenaManager 是纯函数，易测；页面逻辑耦合 DOM |
| **可扩展性** | 8/10 | 加新决策类型容易（仅需扩 DecisionType + vote switch） |
| **设计质量** | 8/10 | Arena 页面是项目中最精致的 UI |
| **错误处理** | 6/10 | 防御性检查到位，但缺统一的错误 UI |
| **可观测性** | 3/10 | 无埋点，难追踪用户决策路径 |
| **综合** | 7.0/7.0 | **A 级**，适合 Demo 和初级生产 |

---

## 8. 与前次分析对比

| 维度 | 建立项目+选片 | 加照片去重后 |
|------|-------------|-------------|
| 闭环步骤 | 25 步 | +15 步（去重）= **40 步** |
| 涉及页面 | 2 | **3** |
| 涉及核心模块 | 11 | **13**（+ ArenaManager, + Arena 内联） |
| 状态字段 | culling.* | culling.* + arena.* |
| 跨页传递次数 | 1 | **2**（culling → arena → retouching） |
| 设计师抛光程度 | 中等 | **高**（Arena 页面） |