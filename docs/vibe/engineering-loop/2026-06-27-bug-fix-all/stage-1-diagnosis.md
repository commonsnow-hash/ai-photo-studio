# Stage 1: 深度排查报告

## 基本信息

| 项 | 值 |
|---|---|
| **Run ID** | 2026-06-27-bug-fix-all |
| **诊断日期** | 2026-06-27 |
| **系统类型** | Web 前端应用 |
| **任务范围** | 功能模块 + 业务闭环 + 技术实现 |
| **诊断目标** | 修复 vibe-testing-loop 发现的 4 个问题 |

---

## 问题清单与根因分析

### 🔴 Bug-01: 工作流扫描阶段错误处理缺失

**严重程度:** 严重 (P1)

**现象:**
- 传入非 File/Blob 对象时，`URL.createObjectURL` 抛出 TypeError
- 整个工作流直接进入 ERROR 状态
- 无错误记录，无降级处理

**根因定位:**
- **文件:** [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L241-L310)
- **函数:** `runScanStage` (第 241 行)
- **根因:** 第 262 行的 `URL.createObjectURL(file)` 假设 file 一定是 File/Blob 对象，但实际场景中可能传入普通对象（如 mock 数据）

**影响范围:**
- 工作流模块的 scan stage
- 所有使用非标准 File 对象的场景

**已部分修复:** 已添加 try-catch + 类型检查 + `_src` fallback，但浏览器缓存导致未验证

---

### 🔴 Bug-02: ArenaManager 未正确集成（双轨架构）

**严重程度:** 严重 (P1)

**现象:**
- `arena.html` 第 813-1333 行有内联 IIFE 脚本（约 520 行）
- 内联脚本设置了 `window.arenaInitialized = true`
- `page-logic.js` 的 `initArenaPage()` 检测到 `arenaInitialized` 后直接跳过
- `ArenaManager` 模块（[arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js)）虽然被引入，但从未被 Arena 页面实际使用

**根因定位:**
- **文件 1:** [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L813-L1333) - 内联增强脚本
- **文件 2:** [page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L390-L480) - `initArenaPage()` 函数
- **文件 3:** [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) - 模块化 Arena 管理器
- **根因:** 渐进式重构遗留问题。先写了内联脚本，后做了模块化，但没有把内联脚本替换为 ArenaManager

**两套状态对比:**

| 维度 | 内联脚本 (arena.html) | ArenaManager (arena-manager.js) |
|------|----------------------|--------------------------------|
| 状态存储 | 闭包变量 (arenaImages, currentPair, winners...) | 模块内部状态 (groups, currentGroup, undoStack...) |
| 数据结构 | 扁平数组 + 游标 | 分组结构 (groups with rounds) |
| 投票机制 | 简单的左右选择 | 完整的分组 + 多轮淘汰 |
| Undo/Redo | 简单 history 数组 | 完整 undo/redo 栈 |
| 跳转逻辑 | sessionStorage 手动传递 | 与 StateManager 集成 |

**影响范围:**
- Arena 页面的所有状态管理
- 选片→去重→精修的数据传递一致性
- 未来功能扩展的成本

---

### 🟡 Bug-03: 控制台语法错误

**严重程度:** 中等 (P2)

**现象:**
- 控制台报 `SyntaxError: missing ) after argument list`
- 但不影响页面主要功能
- 无法精确定位文件和行号

**排查结果:**
- ✅ 所有外部 JS 文件（14个）通过 `node --check` 语法检查
- ❓ 内联脚本（arena.html 约 520 行，workflow.html 约 413 行）未通过 node 检查
- ❓ 可能来自第三方 CDN 脚本（tailwindcss, lucide）
- ⚠️ 由于浏览器错误信息不完整，无法精确定位

**怀疑对象:**
1. workflow.html 内联脚本（第 849-1262 行）
2. arena.html 内联脚本（第 813-1333 行）
3. 第三方库加载异常

**影响范围:**
- 可能导致某些脚本未正确执行
- 影响开发调试体验

---

### 🟡 Bug-04: StateManager 图片数量不一致

**严重程度:** 中等 (P2)

**现象:**
- `StateManager` 内部 `images` 数量为 152
- 但页面只显示 20 张图片

**根因定位:**
- **文件 1:** [mock-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L39-L99) - `generateMockImages()` 生成 152 张
- **文件 2:** [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L47-L68) - `SAMPLE_IMAGES` 只有 20 张
- **文件 3:** [page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L9-L21) - 初始化逻辑混乱
- **根因:** 数据定义重复 + 初始化逻辑混乱
  - `mock-data.js` 定义了 152 张 `window.mockImages`
  - `state-manager.js` 也定义了 `SAMPLE_IMAGES` (20张) 和 `generateMockImages`
  - `page-logic.js` 的初始化：先 `StateManager.init(window.mockImages)` (152张)，然后 `restore()` 从 localStorage 恢复，再可能 setImages 为 16 张
  - 页面渲染实际用的是 `StudioState` 或内联脚本的数据，不是 `StateManager` 的

**数据流向混乱图:**
```
mock-data.js (152张)
  → window.mockImages (152张)
  → StudioState.images (152张)
  → StateManager.init() → state.culling.images (152张)
  → StateManager.restore() → 被 localStorage 覆盖 (数量不确定)
  
state-manager.js (20张 SAMPLE_IMAGES)
  → StateManager.SAMPLE_IMAGES (20张)
  → StateManager.generateMockImages() (152张？20张？)

页面实际显示: 20张 (来自哪里不确定)
```

**影响范围:**
- 状态一致性
- 调试困难
- 潜在的数据污染

---

## 附加发现

### 📌 发现-01: 数据定义重复（技术债）

**描述:**
- `mock-data.js` 和 `state-manager.js` 都定义了 sampleImages、generateMockImages、presets
- 两套代码几乎完全重复
- `mock-data.js` 还定义了 `StudioState`（旧状态管理），与 `StateManager` 并存

**文件:**
- [mock-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js)
- [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js)

**严重程度:** 提示 (P3)

---

### 📌 发现-02: 内联脚本过多

**描述:**
- arena.html 有约 520 行内联脚本
- workflow.html 有约 413 行内联脚本
- 难以维护，无法复用

**严重程度:** 提示 (P3)

---

## 四维诊断评分

| 维度 | 评分 | 说明 |
|------|------|------|
| **功能正确性** | 75/100 | 核心功能可用，但有边界错误和架构不一致 |
| **代码质量** | 60/100 | 重复代码多，内联脚本多，状态管理混乱 |
| **架构设计** | 55/100 | 渐进式重构遗留，双轨状态管理 |
| **可维护性** | 50/100 | 数据定义重复，多套状态并存 |

**综合得分: 60 / 100**

---

## 修复优先级排序

| 优先级 | 问题 | 修复成本 | 收益 |
|--------|------|---------|------|
| P0 🔥 | Bug-01: 工作流错误处理 | 低 | 高 |
| P1 ⚠️ | Bug-02: Arena 双轨架构 | 中 | 高 |
| P1 ⚠️ | Bug-04: 状态管理混乱 | 中 | 高 |
| P2 📝 | Bug-03: 语法错误定位 | 低 | 中 |
| P3 💡 | 发现-01: 数据定义重复 | 中 | 中 |
| P3 💡 | 发现-02: 内联脚本抽取 | 高 | 中 |

---

## 幻觉自检

| 论断 | 证据 | 状态 |
|------|------|------|
| 工作流 scan stage 有 createObjectURL 错误 | [workflow-engine.js L262](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L262-L264) + 控制台错误 | ✅ 已验证 |
| Arena 有内联脚本约 520 行 | [arena.html L813-L1333](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L813-L1333) | ✅ 已验证 |
| ArenaManager 未被 Arena 页面使用 | [page-logic.js L394](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L394-L394) + arenaInitialized 标志 | ✅ 已验证 |
| 外部 JS 文件语法全部通过 | `node --check` 14个文件全部通过 | ✅ 已验证 |
| mock-data.js 生成 152 张图 | [mock-data.js L62](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L62-L62) `for (let i = 0; i < 152; i++)` | ✅ 已验证 |
| state-manager.js 有 20 张 SAMPLE_IMAGES | [state-manager.js L47-L68](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L47-L68) | ✅ 已验证 |
| 语法错误来自内联脚本 | 未精确定位 | ⚠️ 待确认 |

---

## 阶段 1 完成

**产物已保存到 `docs/vibe/engineering-loop/2026-06-27-bug-fix-all/stage-1-diagnosis.md`**

**问题摘要:**
1. 🔴 工作流错误处理 - 已部分修复，待验证
2. 🔴 Arena 双轨架构 - 内联脚本 vs ArenaManager
3. 🟡 语法错误 - 位置待确认
4. 🟡 状态管理混乱 - 重复定义 + 多套状态

请选择:
- 回复 `继续` → 进入阶段 2（规矩重塑 + 修复）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程
