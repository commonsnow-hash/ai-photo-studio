# 02 — 业务流程闭环

> 本 Wiki 涵盖「建立项目 → 智能选片 → 照片去重」三阶段闭环。前两个环节的详细分析已在 [`2026-06-28-photographer-create-cull`](../photographer-create-cull/02-business-flow.md) 中给出，本文聚焦新增的**照片去重**环节。

---

## 1. 三段闭环总览

```
┌──────────────────────────────────────────────────────────────┐
│ Phase 1: 建立项目                                              │
│ 入口: projects.html                                            │
│ 关键操作: 创建项目 / 选择项目 / 打开项目                        │
│ 输出: localStorage.currentProjectId                           │
└──────────────────────────────────┬───────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 2: 智能选片                                              │
│ 入口: culling.html                                             │
│ 关键操作: 浏览/筛选/点选/批量/开始选片 7 阶段                   │
│ 输出: sessionStorage.workflow.culling.images                  │
│        sessionStorage.workflow.arena.images (写入)            │
└──────────────────────────────────┬───────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────┐
│ Phase 3: 照片去重（NEW）                                       │
│ 入口: arena.html                                               │
│ 关键操作: 分组/对决/7 决策/撤销重做/自动决策                    │
│ 输出: sessionStorage.workflow.retouch.images                  │
│        sessionStorage.retouchImages (旧格式)                  │
│        sessionStorage.workflow.completedSteps (push 'arena')  │
└──────────────────────────────────┬───────────────────────────┘
                                   ▼
                       retouching.html
```

---

## 2. 照片去重状态机

### 2.1 ArenaManager 状态结构

```js
{
  groups: [
    {
      id: 1,
      images: [img1, img2, img3, img4],       // 本组 4 张
      currentLeft: 0,                          // 当前左图索引
      currentRight: 1,                         // 当前右图索引
      winners: [img1],                         // 本组胜出
      losers: [img2],                          // 本组淘汰
      remaining: [img3, img4],                 // 未决
      finished: false                          // 本组是否完成
    }
  ],
  currentGroupIndex: 0,                        // 当前组索引
  winners: [img1, img3],                       // 全局胜出
  losers: [img2],                              // 全局淘汰
  undoStack: [...],                            // 撤销栈
  redoStack: []                                // 重做栈
}
```

依据：[arena-manager.js:28-35](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L28-L35)

### 2.2 7 种决策 → 状态转换

```
                  ┌────────────────────────────┐
                  │  显示当前对决 (left, right)   │
                  │  group.currentLeft/Right   │
                  └─────────────┬──────────────┘
                                │
                ┌───────────────┼───────────────┐
                │               │               │
                ▼               ▼               ▼
       ┌────────────────┐ ┌──────────────┐ ┌────────────────┐
       │ vote(LEFT)     │ │ vote(RIGHT)  │ │ vote(BOTH_KEEP)│
       │ winners+L      │ │ winners+R    │ │ winners+L+R    │
       │ losers+R       │ │ losers+L     │ │ losers=空       │
       └────────┬───────┘ └──────┬───────┘ └────────┬───────┘
                │                │                  │
                └────────┬───────┴──────────────────┘
                         │
                         ▼
                ┌────────────────────┐
                │ advancePair(group) │
                │ 1. 计算 remaining  │
                │ 2. 若 remaining<2:  │
                │    - 剩余 1 张 → winners+该张 │
                │    - finished=true → nextGroup() │
                │ 3. 否则更新 currentLeft/Right │
                └────────┬───────────┘
                         │
                         ▼
                ┌────────────────────┐
                │ 渲染下一对            │
                └────────────────────┘
```

### 2.3 撤销/重做状态机

```
vote(decision)                  undo()
   │                              │
   ▼                              ▼
saveToUndo()                   if (canUndo()) {
   │ push undoStack               pop undoStack
   │ clear redoStack              push redoStack
   ▼                              restore state
apply decision               │
   ▼                              ▼
update currentLeft/Right    renderPair()
                              renderSidePanel()
```

⚠️ **关键约束**：
- 每次 vote 前都 `saveToUndo()`
- undo 弹出 undoStack，push 到 redoStack
- **新 vote 会清空 redoStack**（典型撤销栈行为）

依据：[arena-manager.js:84-279](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L84-L279)

### 2.4 完成状态机

```
所有 group.finished = true
        │
        ▼
isComplete() === true
        │
        ▼
completeArena()                                    [arena.html:986]
        │
        ├── 写入 sessionStorage.retouchImages
        ├── sessionStorage.retouchSource = 'arena'
        │
        ▼
showRetouchButton()  → 显示"进入照片精修"按钮
        │
        ▼
用户点击
        │
        ▼
goToRetouch()  → confirmDialog → 写入 workflow.retouch.images → 跳转
```

---

## 3. 跨页数据传递（照片去重 → 照片精修）

### 3.1 写入路径

依据 [arena.html:1117-1156](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1117-L1156)：

```js
const confirmAction = () => {
  const winners = ArenaManager.getWinners();
  const transferImages = winners.map((img, i) => {
    return ImageDataUtils.create({
      filename: img.filename,
      src: img.imagePath || img.src || '',
      previewUrl: img.previewUrl,
      score: img.score,
      width: img.width,
      height: img.height,
      size: img.size
    }, i);
  });

  ImageDataUtils.saveToStorage('workflow.retouch.images', transferImages);
  
  // 推进 step indicator
  let completedSteps = JSON.parse(sessionStorage.getItem('workflow.completedSteps') || '[]');
  if (!completedSteps.includes('arena')) completedSteps.push('arena');
  sessionStorage.setItem('workflow.completedSteps', JSON.stringify(completedSteps));
  sessionStorage.setItem('workflow.currentStep', 'retouch');

  window.location.href = 'retouching.html';
};
```

### 3.2 数据契约

| 字段 | 类型 | 含义 |
|------|------|------|
| filename | string | 文件名 |
| src | string | 原始路径 / Blob URL |
| previewUrl | string | 预览 URL |
| score | number | 综合评分 |
| width | number | 宽度 |
| height | number | 高度 |
| size | number | 大小 |

---

## 4. 自动决策算法

依据 [arena-manager.js:289-307](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L289-L307)：

```
              开始
                │
                ▼
        ┌──────────────────┐
        │ 计算 diff =       │
        │ |leftScore - rightScore|
        └─────────┬────────┘
                  │
       ┌──────────┼──────────┐
       │ diff < 0.05?         │
       └────┬─────────────┬───┘
            Yes            No
            │              │
            ▼              ▼
   ┌──────────────────┐  ┌──────────────────┐
   │ 两者都 > threshold?│  │ 两者都 < threshold?│
   └────┬──────────┬───┘  └────┬──────────┬───┘
        Yes        No         Yes        No
        │          │          │          │
        ▼          ▼          ▼          ▼
   BOTH_KEEP    SKIP      BOTH_DROP  比较 score
                                          │
                                  ┌───────┴───────┐
                                  │ leftScore > rightScore? │
                                  └────┬──────────┬───┘
                                       Yes        No
                                       │          │
                                       ▼          ▼
                                      LEFT      RIGHT
```

**决策阈值**：
- `threshold = 0.7`（默认）
- `diff < 0.05` 视为评分接近
- 都高 → 都保留；都低 → 都不保留；差大 → 保留高分

---

## 5. 关键业务规则

| 规则 | 实现 | 位置 |
|------|------|------|
| 默认 4 张/组 | `createGroups(images, 4)` | arena.html:721 |
| 少于 2 张不分组 | `if (groupImages.length < 2) skip` | arena-manager.js:43 |
| 随机打乱 | `[...images].sort(() => Math.random() - 0.5)` | arena-manager.js:39 |
| 撤销栈上限 | 无限制（依赖内存） | - |
| 重做后新决策清空 redo | `redoStack = []` in saveToUndo | arena-manager.js:96 |
| 自动决策阈值 | 默认 0.7 | arena-manager.js:289 |

---

## 6. 异常处理与边界条件

| 场景 | 处理 | 评价 |
|------|------|------|
| ArenaManager 未加载 | console.warn | ⚠️ 静默 |
| 图片数 < 2 | loadDefaultImages 兜底（取 8 张） | ✅ 兜底 |
| 撤销栈为空 | canUndo() 守卫 | ✅ |
| 重做栈为空 | canRedo() 守卫 | ✅ |
| 所有组完成 | isComplete() 自动跳转 | ✅ |
| 浏览器后退 | sessionStorage 数据保留 | ✅ |
| F5 刷新 | 状态丢失（仅 ArenaManager 内存） | ⚠️ 需手动重做 |
| 切项目 | projectchanged 事件清 sessionStorage | ✅ 已修 |

---

## 7. 状态转换守卫检查

| 检查项 | 状态 |
|-------|------|
| 显式状态机定义 | ⚠️ 部分（依赖 isComplete + canUndo 等谓词） |
| 非法状态转换防护 | ✅ vote 中 switch 检查 decision |
| 并发安全 | ✅ 单线程 JS |
| 完成态明确 | ✅ isComplete() 触发 completeArena |
| 切换项目清理 | ✅ projectchanged 监听 |

---

## 8. 三段闭环评估总结

| 评估项 | 评分 | 备注 |
|-------|------|------|
| **闭环完整性** | ✅ 100% | 三阶段全部可走通 |
| **实体生命周期** | ✅ 完整 | Project / Image / ArenaGroup |
| **关键操作链路** | ✅ 完整 | 7 决策 + 撤销/重做 + 自动 |
| **状态机清晰度** | ✅ 90% | Arena 内部状态清晰 |
| **失败补偿** | ⚠️ 60% | 缺失败回滚 |
| **边界条件** | ✅ 80% | 主要场景覆盖 |

**总体评分 88%** — 三段闭环完整可用，Arena 对决是项目中最精致的环节。