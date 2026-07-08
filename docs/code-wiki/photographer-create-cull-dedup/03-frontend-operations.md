# 03 — 前端操作剧本

> 核心文档：摄影师在 UI 上每一步的具体操作。前两个环节（建立项目、智能选片）参考 [前次 Wiki](../photographer-create-cull/03-frontend-operations.md)，**本文档聚焦照片去重 Arena 对决页面的完整操作剧本**。

---

## Part A — 建立项目（10 步）

> 参考：[前次 Wiki](../photographer-create-cull/03-frontend-operations.md) Part A

## Part B — 智能选片（15 步）

> 参考：[前次 Wiki](../photographer-create-cull/03-frontend-operations.md) Part B

## Part C — 照片去重（25 步，本任务核心）

### 操作 1：进入 Arena 对决页面

| 维度 | 内容 |
|------|------|
| **用户视角** | 完成选片后，从 culling.html 跳转到 arena.html |
| **UI 行为** | 顶栏"照片去重" Tab 高亮 active；主区域显示左右两个大图 |
| **触发** | culling.html 中 step-indicator 的"去重"Tab 点击 |
| **代码路径** | [arena.html:626-647](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L626-L647) |
| **实现细节** | 内联 init() → applyProjectSettingsOnLoad + loadImages + bindEvents |

### 操作 2：初始化加载

| 维度 | 内容 |
|------|------|
| **用户视角** | 看到第一组对决的两张照片 |
| **代码路径** | [arena.html:690-724](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L690-L724) |
| **3 级 fallback** | workflow.arena.images → arenaImages (旧) → ProjectImages 库（默认 8 张）|
| **关键调用** | `ArenaManager.createGroups(arenaImages, 4)` |

### 操作 3：查看顶部进度

| 维度 | 内容 |
|------|------|
| **UI 元素** | `第 1 组 / 共 N 组` + 进度条 |
| **代码路径** | [arena.html:807-818](file:///Users/blacksheep/AI/UI 行为)| updateProgress() |
| **更新时机** | 每次 vote 后 |

### 操作 4：阅读左侧照片

| 维度 | 内容 |
|------|------|
| **UI 元素** | 左图 panel + 文件名徽章（左上）+ 评分徽章（右上，暖橙）+ 尺寸徽章（左下）|
| **代码路径** | [arena.html:829-851](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L829-L851) |
| **设计亮点** | 左图边框 brand-accent 区分 |

### 操作 5：阅读右侧照片

| 维度 | 内容 |
|------|------|
| **UI 元素** | 右图 panel（边框 brand-blue 区分） |
| **代码路径** | 同操作 4 |
| **设计意图** | 左右用色差异，便于快速识别 |

### 操作 6：决策 — 保留左边（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 点击底部"保留左边"按钮（暖橙 accent） |
| **UI 行为** | 左图入选、右图淘汰；下一对自动展示；Toast "已投票: 保留左边" |
| **代码路径** | [arena.html:938-964](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L938-L964) |
| **核心调用** | `ArenaManager.vote('left')` |

### 操作 7：决策 — 保留右边（按钮）

| 维度 | 内容 |
|------|------|
| **UI 行为** | 右图入选、左图淘汰；Toast "已投票: 保留右边" |
| **代码路径** | 同操作 6，根据按钮文本判断 |

### 操作 8：决策 — 保留左边（键盘 ←）

| 维度 | 内容 |
|------|------|
| **用户视角** | 按 ← 键 |
| **代码路径** | [arena.html:885-888](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L885-L888) |
| **优势** | 不用鼠标，专业工具效率倍增 |

### 操作 9：决策 — 保留右边（键盘 →）

| 维度 | 内容 |
|------|------|
| **代码路径** | [arena.html:889-892](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L889-L892) |

### 操作 10：决策 — 都保留（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 两张都不错，点击"都保留"（绿色 green 按钮） |
| **代码路径** | `handleVote('both_keep')` |

### 操作 11：决策 — 都保留（键盘 ↓）

| 维度 | 内容 |
|------|------|
| **代码路径** | [arena.html:897-900](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L897-L900) |

### 操作 12：决策 — 都不保留（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 两张都不要，点击"都不保留"（红色 danger 按钮） |
| **代码路径** | `handleVote('both_drop')` |
| **后续** | 当前组剩 2 张时，进度推进 |

### 操作 13：决策 — 跳过（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 暂时不确定，点击"跳过"（muted 按钮） |
| **代码路径** | `handleVote('skip')` |

### 操作 14：决策 — 跳过（键盘 ↑）

| 维度 | 内容 |
|------|------|
| **代码路径** | [arena.html:893-896](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L893-L896) |

### 操作 15：撤销（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 决策失误，点击顶部"撤销"按钮 |
| **UI 行为** | 上一对恢复显示；Toast "已撤销上一步"；按钮变灰（canUndo=false） |
| **代码路径** | [arena.html:966-977](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L966-L977) |
| **核心调用** | `ArenaManager.undo()` |

### 操作 16：撤销（键盘 Ctrl+Z）

| 维度 | 内容 |
|------|------|
| **代码路径** | [arena.html:901-907](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L901-L907) |

### 操作 17：自动决策（按钮）

| 维度 | 内容 |
|------|------|
| **用户视角** | 信任 AI，点击"自动决策" |
| **UI 行为** | 基于评分差距自动决策并推进 |
| **代码路径** | [arena.html:979-984](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L979-L984) |
| **核心调用** | `ArenaManager.autoDecide()` → `handleVote(decision)` |

### 操作 18：查看侧栏已入选

| 维度 | 内容 |
|------|------|
| **UI 元素** | 右侧"已入选"列表 + 计数（如 `4`） |
| **代码路径** | [arena.html:1005-1085](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1005-L1085) |
| **实时更新** | 每次 vote 后 |

### 操作 19：完成当前组

| 维度 | 内容 |
|------|------|
| **触发** | 当前组 remaining < 2 |
| **代码路径** | [arena-manager.js:161-175](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L161-L175) |
| **自动行为** | 剩余 1 张 → winners+该张；finished=true → nextGroup() |

### 操作 20：进入下一组

| 维度 | 内容 |
|------|------|
| **UI 行为** | 进度条推进；显示新组的左右图 |
| **代码路径** | [arena-manager.js:211-216](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L211-L216) |

### 操作 21：完成所有组

| 维度 | 内容 |
|------|------|
| **触发** | `ArenaManager.isComplete()` → `completeArena()` |
| **代码路径** | [arena.html:986-1003](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L986-L1003) |
| **关键行为** | 写入 sessionStorage.retouchImages + retouchSource='arena' |
| **UI 行为** | 显示"进入照片精修"按钮 |

### 操作 22：点击"进入照片精修"

| 维度 | 内容 |
|------|------|
| **UI 行为** | 弹出 confirmDialog "确认进入照片精修？\n\n已选出 N 张选中照片\n将进入批量精修模式" |
| **代码路径** | [arena.html:1108-1158](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1108-L1158) |

### 操作 23：确认跳转

| 维度 | 内容 |
|------|------|
| **UI 行为** | confirmAction 执行 → 写入 workflow.retouch.images → 跳转 retouching.html |
| **代码路径** | [arena.html:1117-1156](file:///Users/blacksheep/AI/UI 行为)| confirmAction |
| **关键调用** | `ImageDataUtils.saveToStorage('workflow.retouch.images', transferImages)` |

### 操作 24：切项目（边角案例）

| 维度 | 内容 |
|------|------|
| **触发** | 顶栏项目下拉切换项目 |
| **UI 行为** | sessionStorage 清空；重新加载新项目的图片 |
| **代码路径** | [arena.html:921-936](file:///Users/blacksheep/AI-studio-demo/pages/arena.html#L921-L936) |

### 操作 25：刷新页面（边角案例）

| 维度 | 内容 |
|------|------|
| **UI 行为** | ArenaManager 内存状态丢失；sessionStorage 中 retouchImages 保留；workflow.completedSteps 推进 |
| **评价** | ⚠️ ArenaManager 数据丢失，需重新对决 |

---

## Part D — 功能实现映射总表（照片去重）

| UI 操作 | 触发元素 | 实现函数 | 代码行 |
|--------|---------|---------|--------|
| 加载示例图片 | DOMContentLoaded | `init()` → `loadImages()` | [arena.html:634-724](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L634-L724) |
| 3 级 fallback 加载 | loadImages 内部 | ImageDataUtils → arenaImages → ProjectImages | [arena.html:690-724](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L690-L724) |
| 分组 | createGroups | `ArenaManager.createGroups(images, 4)` | [arena-manager.js:37-66](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L37-L66) |
| 渲染左右图 | renderPair | `renderImagePanel(panel, img)` | [arena.html:771-851](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L771-L851) |
| 更新进度 | updateProgress | `.arena-progress-bar-fill.style.width` | [arena.html:807-818](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L807-L818) |
| 更新已入选侧栏 | renderSidePanel | 动态构建 .arena-winner-section | [arena.html:1005-1085](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1005-L1085) |
| 5 按钮投票 | `.arena-vote-btn` click | `handleVote(decision)` | [arena.html:853-870](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L853-L870) |
| 5 键盘投票 | keydown | `handleVote(decision)` | [arena.html:882-909](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L882-L909) |
| 撤销按钮 | `.arena-top-btn:nth-child(2)` | `handleUndo()` | [arena.html:872-875](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L872-L875) |
| 自动决策 | `.arena-top-btn:nth-child(1)` | `handleAutoDecide()` | [arena.html:877-880](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L877-L880) |
| 投票核心 | vote | `ArenaManager.vote(decision)` | [arena-manager.js:99-159](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L99-L159) |
| 撤销核心 | undo | `ArenaManager.undo()` | [arena-manager.js:218-248](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L218-L248) |
| 自动决策核心 | autoDecide | `ArenaManager.autoDecide(threshold)` | [arena-manager.js:289-307](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L289-L307) |
| 完成判断 | isComplete | `groups.every(g => g.finished)` | [arena-manager.js:339-341](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L339-L341) |
| 完成回调 | completeArena | 写入 retouchImages + 显示按钮 | [arena.html:986-1003](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L986-L1003) |
| 跳精修 | goToRetouch | confirmDialog → 写入 workflow.retouch.images | [arena.html:1108-1158](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1108-L1158) |
| 切项目 | projectchanged 事件 | 清 sessionStorage + 重 loadImages | [arena.html:921-936](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L921-L936) |

---

## Part E — 异常处理清单（用户视角）

| 场景 | 当前行为 | 用户感受 | 是否需改进 |
|------|---------|---------|----------|
| 刷新页面 | ArenaManager 内存数据丢失 | 需要重新对决 | ⚠️ 应持久化 winners |
| 撤销按钮 | 撤销栈为空时灰显 | 视觉反馈明确 | ✅ |
| 重做 | 代码有 redo()，但 UI 无 redo 按钮 | ❌ 用户不知道有 redo | ⚠️ 应加 UI |
| 自动决策 | 自动推进 | 偶尔需要"自动全组" | Optional |
| 跳过整组 | 必须逐个 skip | ⚠️ 效率低 | Optional |
| 切换项目 | sessionStorage 清空 + 重新加载 | 一致性 OK | ✅ |
| 完成时无 toast | 静默切换到完成态 | ⚠️ 反馈弱 | Optional |
| 完成无确认 | 直接跳转 | ⚠️ 误点风险 | ⚠️ 应 confirm |

---

## Part F — 易混淆点澄清

| 易混淆 | 实际情况 |
|--------|---------|
| "Arena 是 AI 算法吗？" | ❌ ArenaManager 是状态机，AI 仅在 autoDecide() 模拟 |
| "照片去重只指 Arena 吗？" | ❌ 也指 Culling 的 dedup 阶段（隐式） |
| "为什么有 7 种决策而不是 2 种？" | 满足摄影师多样化决策需求（都留/都不留/单边去） |
| "撤销可以重做吗？" | ⚠️ 代码支持，但 UI 只有撤销按钮，没有 redo 按钮 |
| "自动决策后还能撤销吗？" | ✅ 可以（undoStack 已保存） |
| "切项目会丢失 Arena 进度吗？" | ✅ 会（已监听 projectchanged 清理） |
| "刷新页面会保留 winners 吗？" | ⚠️ 不会（ArenaManager 内存），但 retouchImages 保留 |