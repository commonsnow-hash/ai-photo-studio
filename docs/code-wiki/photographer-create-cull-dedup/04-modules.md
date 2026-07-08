# 04 — 模块详解

> 本任务涉及 13 个核心 JS 模块的职责、API、依赖。前 11 个模块已在 [前次 Wiki](../photographer-create-cull/04-modules.md) 详细分析。本文聚焦新增的 **ArenaManager** 与照片去重特有的 StateManager 字段。

---

## 1. 模块总览（13 个）

| # | 模块 | 文件 | 类别 | 本任务角色 |
|---|------|------|------|----------|
| 1 | ProjectManager | project-manager.js | 引擎层 | 提供项目 ID |
| 2 | CullingEngine | culling-engine.js | 引擎层 | 选片（含 dedup 算法阶段） |
| 3 | **ArenaManager** | **arena-manager.js** | **引擎层** | **对决引擎（核心）** |
| 4 | FileManager | file-manager.js | 引擎层 | 文件管理 |
| 5 | FilterSort | filter-sort.js | 引擎层 | 筛选排序 |
| 6 | ExifReader | exif-reader.js | 引擎层 | EXIF |
| 7 | StateManager | state-manager.js | 状态层 | 持久化 arena 状态 |
| 8 | ProjectContext | project-context.js | 组件层 | 顶栏项目下拉 |
| 9 | ProjectsPage | projects-page.js | 视图层 | 项目列表 |
| 10 | PageLogic | page-logic.js | 视图层 | 全局入口 |
| 11 | CullingPageEnhance | culling-enhance.js | 视图层 | 选片增强 |
| 12 | **Arena 内联脚本** | **arena.html（内联）** | **视图层** | **Arena 页面交互** |
| 13 | **WorkflowEngine** | **workflow-engine.js** | **引擎层** | **工作流（含 P2 照片去重）** |

---

## 2. ArenaManager 详细 API（核心）

**文件**：[arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js)

**职责**：照片去重的对决引擎。提供分组、7 种决策、撤销/重做、自动决策、统计查询。

### 2.1 决策类型枚举

```js
const DecisionType = {
  LEFT: 'left',           // 保留左边
  RIGHT: 'right',         // 保留右边
  BOTH_KEEP: 'both_keep', // 都保留
  BOTH_DROP: 'both_drop', // 都不保留
  KICK_LEFT: 'kick_left', // 去掉左边
  KICK_RIGHT: 'kick_right', // 去掉右边
  SKIP: 'skip'            // 跳过
};

const DecisionLabels = {
  left: '保留左边',
  right: '保留右边',
  both_keep: '都保留',
  both_drop: '都不保留',
  kick_left: '去掉左边',
  kick_right: '去掉右边',
  skip: '跳过'
};
```

依据：[arena-manager.js:8-26](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L8-L26)

### 2.2 完整 API

```js
// 初始化
ArenaManager.createGroups(images, imagesPerGroup = 4) : Group[]

// 查询
ArenaManager.getCurrentGroup() : Group | undefined
ArenaManager.getCurrentPair() : { left, right, groupIndex, groupId } | null
ArenaManager.getStats() : { totalGroups, currentGroup, winners, losers, progress, canUndo, canRedo }
ArenaManager.getWinners() : Image[]
ArenaManager.getLosers() : Image[]
ArenaManager.getGroups() : Group[]
ArenaManager.isComplete() : boolean

// 决策
ArenaManager.vote(decision) : { decision, groupIndex, progress } | null

// 撤销/重做
ArenaManager.undo() : boolean
ArenaManager.redo() : boolean
ArenaManager.canUndo() : boolean
ArenaManager.canRedo() : boolean

// 自动决策
ArenaManager.autoDecide(threshold = 0.7) : DecisionType | null
```

### 2.3 Group 数据结构

```js
{
  id: 1,
  images: [img1, img2, img3, img4],
  currentLeft: 0,           // 当前左图索引
  currentRight: 1,          // 当前右图索引
  winners: [img1],          // 本组已选
  losers: [img2],           // 本组已淘汰
  remaining: [img3, img4],  // 未决
  finished: false           // 本组是否完成
}
```

### 2.4 核心算法：vote(decision)

依据：[arena-manager.js:99-159](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L99-L159)：

```js
function vote(decision) {
  const group = getCurrentGroup();
  if (!group) return null;

  saveToUndo(decision);

  const left = group.images[group.currentLeft];
  const right = group.images[group.currentRight];

  switch (decision) {
    case DecisionType.LEFT:
      group.winners.push(left);
      group.losers.push(right);
      winners.push(left);
      losers.push(right);
      advancePair(group);
      break;
    case DecisionType.RIGHT:
      // 对称
    case DecisionType.BOTH_KEEP:
      group.winners.push(left, right);
      winners.push(left, right);
      advancePair(group);
      break;
    case DecisionType.BOTH_DROP:
      group.losers.push(left, right);
      losers.push(left, right);
      advancePair(group);
      break;
    // ...
  }
}
```

### 2.5 核心算法：advancePair(group, mode)

依据：[arena-manager.js:161-209](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L161-L209)：

```js
function advancePair(group, mode = 'normal') {
  const remaining = group.images.filter(img =>
    !group.losers.includes(img) && !group.winners.includes(img)
  );
  group.remaining = remaining;

  if (remaining.length < 2) {
    if (remaining.length === 1) {
      group.winners.push(remaining[0]);
      winners.push(remaining[0]);
    }
    group.finished = true;
    nextGroup();
    return;
  }

  if (mode === 'kick_left') {
    // right 向后移
  } else if (mode === 'kick_right') {
    // left 向后移
  } else {
    // 正常：left=prev winner, right=next idx
  }
}
```

### 2.6 核心算法：autoDecide(threshold)

依据：[arena-manager.js:289-307](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L289-L307)：

```js
function autoDecide(threshold = 0.7) {
  const pair = getCurrentPair();
  if (!pair) return null;

  const leftScore = pair.left.score || 0.8;
  const rightScore = pair.right.score || 0.8;
  const diff = Math.abs(leftScore - rightScore);

  if (diff < 0.05) {
    return leftScore > threshold && rightScore > threshold ?
      DecisionType.BOTH_KEEP : DecisionType.SKIP;
  }

  if (leftScore < threshold && rightScore < threshold) {
    return DecisionType.BOTH_DROP;
  }

  return leftScore > rightScore ? DecisionType.LEFT : DecisionType.RIGHT;
}
```

### 2.7 撤销/重做

依据：[arena-manager.js:84-97](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L84-L97)：

```js
function saveToUndo(action) {
  undoStack.push({
    action,
    groupIndex: currentGroupIndex,
    currentLeft: groups[currentGroupIndex]?.currentLeft,
    currentRight: groups[currentGroupIndex]?.currentRight,
    winners: [...winners],
    losers: [...losers],
    groupWinners: [...(groups[currentGroupIndex]?.winners || [])],
    groupLosers: [...(groups[currentGroupIndex]?.losers || [])],
    groupRemaining: [...(groups[currentGroupIndex]?.remaining || [])]
  });
  redoStack = [];  // 关键：撤销时清空 redo
}
```

---

## 3. Arena 页面内联脚本（关键交互）

**文件**：[arena.html:626-1170](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html)（内联）

### 3.1 核心函数

| 函数 | 行号 | 职责 |
|------|------|------|
| `init()` | 634-646 | 主入口（DOMContentLoaded 后调用） |
| `initStepIndicator()` | 648-688 | 注入步骤指示器 |
| `loadImages()` | 690-724 | 加载图片（3 级 fallback） |
| `loadImagesFromPath()` | 726-752 | 从 path 加载（旧格式） |
| `loadDefaultImages()` | 754-769 | 从项目库加载默认 8 张 |
| `renderPair()` | 771-805 | 渲染当前对决 |
| `updateProgress()` | 807-818 | 更新顶部进度 |
| `updateUndoRedoButtons()` | 820-827 | 更新撤销按钮状态 |
| `renderImagePanel()` | 829-851 | 渲染单个面板 |
| `bindEvents()` | 853-910 | 绑定 5 按钮 + 5 键盘 |
| `applyProjectSettingsOnLoad()` | 912-919 | 加载项目设置 |
| `listenProjectChange()` | 921-936 | 监听项目切换 |
| `handleVote(type)` | 938-964 | 处理投票 |
| `handleUndo()` | 966-977 | 处理撤销 |
| `handleAutoDecide()` | 979-984 | 处理自动决策 |
| `completeArena()` | 986-1003 | 完成回调 |
| `renderSidePanel()` | 1005-1085 | 渲染已入选侧栏 |
| `showRetouchButton()` | 1087-1106 | 显示跳转按钮 |
| `goToRetouch()` | 1108-1170 | 跳转精修页 |

### 3.2 键盘事件绑定

依据 [arena.html:882-909](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L882-L909)：

```js
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  switch(e.key) {
    case 'ArrowLeft':  e.preventDefault(); handleVote('left');     break;
    case 'ArrowRight': e.preventDefault(); handleVote('right');    break;
    case 'ArrowUp':    e.preventDefault(); handleVote('skip');     break;
    case 'ArrowDown':  e.preventDefault(); handleVote('both_keep'); break;
    case 'z': case 'Z':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        handleUndo();
      }
      break;
  }
});
```

⚠️ **缺失**：没有 redo 快捷键（Ctrl+Shift+Z），UI 也没有 redo 按钮。

---

## 4. StateManager 中的 arena 字段

**文件**：[state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js)

### 4.1 默认状态

依据 [state-manager.js:33](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L33)：

```js
state.arena = {
  winners: [],
  losers: [],
  currentGroupIndex: 0,
  progress: 0
}
```

### 4.2 公开 API

```js
// 设置胜出图（去重完成时调用）
StateManager.setArenaWinners(images)

// 工作流图片统一接口（推荐）
StateManager.setWorkflowImages('arena', images)
StateManager.getWorkflowImages('arena')  // 返回 image 数组
```

依据 [state-manager.js:398-402](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L398-L402) + [state-manager.js:407-460](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L407-L460)

---

## 5. WorkflowEngine 中的 P2 阶段（照片去重）

**文件**：[workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js)

依据 [workflow-engine.js:11](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L11)：

```js
{ id: 'arena', name: '照片去重', shortName: 'P2', description: '相似照片去重筛选', weight: 0.12 }
```

工作流管线：
```
P0 扫描解码 → P1 智能选片 → **P2 照片去重** → P3 高清解码 → P4 照片精修 → P5 AI 调色 → P6 导出
```

⚠️ **观察**：工作流中的"照片去重"是 P2 阶段，与 Arena 页面对应。

---

## 6. 模块依赖矩阵（照片去重特化）

|  | ArenaManager | Arena 内联 | StateManager |
|--|--------------|-----------|--------------|
| **ArenaManager** | — | ✓ call | ✗（仅 setArenaWinners） |
| **Arena 内联** | ✓ call | — | ✓ call (applyProjectSettings) |
| **StateManager** | ✗ | ✓ call | — |
| **mock-data** | (implicit) | (implicit) | (implicit) |
| **ImageDataUtils** | ✗ | ✓ call (跨页) | ✓ call |
| **ProjectImages** | ✗ | ✓ call (default fallback) | ✗ |
| **ProjectManager** | ✗ | ✓ call (getCurrentProject) | ✓ call |
| **WorkflowEngine** | ✗ | (P2 占位) | ✗ |

---

## 7. 模块健康度

| 模块 | 行数 | 单一职责 | API 完整度 | 可测试性 | 备注 |
|------|------|---------|-----------|---------|------|
| **ArenaManager** | 364 | ✅ 极佳 | ✅ 完整 | ✅ 纯函数 | 项目最佳模块之一 |
| Arena 内联脚本 | 540+ | ⚠️ 多职责混合 | ⚠️ | ❌ DOM 强耦合 | 应拆分为 arena-page.js |
| WorkflowEngine | 待确认 | ✅ | ✅ | ✅ | P2 占位 |