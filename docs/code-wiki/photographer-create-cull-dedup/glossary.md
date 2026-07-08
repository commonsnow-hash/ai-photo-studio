# 术语表（Glossary）

> 业务术语与技术术语对照表，方便不同背景的读者理解。

---

## 业务术语（照片去重特化）

| 术语 | 中文 | 定义 |
|------|------|------|
| **Arena 对决** | 双图对比投票 | 摄影师在两张相似照片中做决策 |
| **Decision** | 决策 | 摄影师对一对相似照片的判断（保留/淘汰） |
| **Winner** | 胜出者 | 通过对决后入选的照片 |
| **Loser** | 淘汰者 | 通过对决后淘汰的照片 |
| **Group** | 对决组 | 4 张照片为一组进行对决 |
| **Pair** | 对 | 当前正在对决的两张照片 |
| **autoDecide** | 自动决策 | 基于评分差距的算法自动投票 |
| **Undo** | 撤销 | 取消上一步决策 |
| **Redo** | 重做 | 恢复被撤销的决策 |
| **感知哈希（pHash）** | Perceptual Hash | 用于图片相似度比较的算法（项目前端模拟）|
| **相似聚类** | Similarity Clustering | 将相似图片分到同一组的算法 |

---

## 7 种决策类型

| 英文 | 中文 | 行为 |
|------|------|------|
| LEFT | 保留左边 | 左图胜，右图淘汰 |
| RIGHT | 保留右边 | 右图胜，左图淘汰 |
| BOTH_KEEP | 都保留 | 两张都入选下一阶段 |
| BOTH_DROP | 都不保留 | 两张都淘汰 |
| KICK_LEFT | 去掉左边 | 左图淘汰，进下一对 |
| KICK_RIGHT | 去掉右边 | 右图淘汰，进下一对 |
| SKIP | 跳过 | 保持当前对，跳过本轮 |

---

## 键盘快捷键

| 按键 | 行为 |
|------|------|
| ←  | 保留左边 |
| →  | 保留右边 |
| ↑  | 跳过 |
| ↓  | 都保留 |
| Ctrl/Cmd + Z | 撤销 |

---

## 技术术语

| 术语 | 解释 |
|------|------|
| **IIFE** | 立即执行函数表达式，ArenaManager 用此模式封装 |
| **闭包** | ArenaManager 用闭包保持 groups/winners 等私有状态 |
| **状态机** | ArenaManager 内部基于 groups 数组的状态转换 |
| **完整快照** | undo 模式（vs 增量 diff） |
| **sessionStorage** | 会话级存储，跨页传递数据 |
| **ImageDataUtils** | 跨页图片桥接工具 |
| **Step Indicator** | 顶栏步骤指示器组件 |
| **CustomEvent** | DOM 自定义事件，模块解耦 |

---

## 业务 → 技术映射

| 业务概念 | 技术实现 |
|---------|---------|
| 加载对决图片 | arena.html loadImages() 3 级 fallback |
| 分组（4 张/组） | ArenaManager.createGroups(images, 4) |
| 投票（5 种按钮） | arena.html bindEvents() + handleVote() |
| 投票（5 种键盘） | arena.html keydown 监听 |
| 自动决策 | ArenaManager.autoDecide() |
| 撤销 | ArenaManager.undo() |
| 重做（无 UI） | ArenaManager.redo() |
| 完成判断 | ArenaManager.isComplete() |
| 完成回调 | arena.html completeArena() |
| 跨页传递 | ImageDataUtils.saveToStorage |
| 跳转精修 | arena.html goToRetouch() |
| 实时进度条 | arena.html updateProgress() |
| 已入选侧栏 | arena.html renderSidePanel() |

---

## 文件命名约定

| 类型 | 命名 | 示例 |
|------|------|------|
| 业务页 | `pages/<name>.html` | `pages/arena.html` |
| 引擎模块 | `js/modules/<name>.js` | `js/modules/arena-manager.js` |
| 组件 | `js/components/<name>.js` | `js/components/project-context.js` |
| 工具 | `js/utils/<name>.js` | `js/utils/image-data.js` |
| Mock 数据 | `js/mock-data.js` | 单一文件 |
| 状态层 | `js/state-manager.js` | 单一文件 |

---

## 已知缺陷速查（照片去重特化）

| 缺陷 | 严重度 | 文档位置 |
|------|--------|---------|
| redo 缺 UI 按钮和快捷键 | Optional | [decision-log.md Q2](decision-log.md) |
| 图片加载失败静默 | Required | [05-design-quality.md §3.4](05-design-quality.md) |
| 撤销栈无大小限制 | Optional | [decision-log.md ADR-003](decision-log.md) |
| ArenaManager winners 不同步 StateManager | Required | [decision-log.md Q1](decision-log.md) |
| 进度条缺 ARIA | Required | [05-design-quality.md §3.2](05-design-quality.md) |
| 完成时无 toast 反馈 | Optional | [05-design-quality.md §8](05-design-quality.md) |