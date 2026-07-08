# Stage 3: 问题修复

## 基本信息

| 项 | 值 |
|---|---|
| **Run ID** | 2026-06-27-full-feature-test |
| **修复日期** | 2026-06-27 |
| **总问题数** | 4 |
| **已修复** | 1 |
| **待处理** | 3 |

---

## 修复清单

### ✅ Bug 1: 工作流扫描解码阶段错误处理缺失 - 已修复
**严重级别:** 🟠 P1 - 严重  
**文件:** [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L255-L306)

**问题描述:**
- `runScanStage` 函数中直接调用 `URL.createObjectURL(file)`，没有错误处理
- 当传入的 file 不是标准 File/Blob 对象时，会抛出 TypeError
- 异常未被捕获，导致整个工作流进入 ERROR 状态

**修复方案:**
1. 添加类型检查：判断 file 是否为 File 或 Blob 实例
2. 添加 try-catch 包裹 URL.createObjectURL 调用
3. 支持 mock 数据的 `_src` 或 `src` 属性作为 fallback
4. 加载失败的文件作为失败记录，不中断整体流程

**修改内容:**
- 新增 `previewUrl`、`loadFailed`、`failReason` 变量
- 用 try-catch 包裹 URL.createObjectURL 调用
- 支持 `file._src` / `file.src` 作为图片来源的 fallback
- 失败文件记录到 failures 数组
- `file.size` 添加 `|| 0` 防御性编程

**验证方式:**
- 传入非标准 File 对象（带 _src 属性），工作流应能继续执行
- 失败文件被正确记录，不影响其他文件处理

---

## 待处理问题

### ⏳ Bug 2: ArenaManager 未正确集成 - 待处理
**严重级别:** 🟠 P1 - 严重  
**页面:** 照片去重 (arena.html)

**问题描述:**
- arena.html 中有内联的 IIFE 脚本，自己维护一套状态（arenaImages, currentPair, winners 等）
- page-logic.js 中的 `initArenaEnhancements()` 试图使用 ArenaManager，但两者没有集成
- ArenaManager API 调用无效（vote, getCurrentPair 等都不工作）
- 存在两套独立的 Arena 逻辑，可能导致数据不一致

**影响分析:**
- 核心功能（投票、跳转、数据传递）通过内联脚本正常工作
- 但 ArenaManager 模块形同虚设，架构不一致
- Undo/Redo 功能可能不完善（内联脚本的 handleUndo 是空的）

**修复建议:**
- 方案 A（推荐）: 重构内联脚本，让它直接使用 ArenaManager 作为数据源
- 方案 B: 在 initArenaEnhancements 中添加桥接层，同步两者状态
- 方案 C: 移除 ArenaManager，全部使用内联脚本逻辑（不推荐）

**工作量评估:** 中高（需要重构 Arena 页面逻辑）

---

### ⏳ Bug 3: 控制台语法错误 - 待确认
**严重级别:** 🟡 P2 - 一般  
**页面:** 批量工作流 (workflow.html)

**问题描述:**
- 控制台报 `SyntaxError: missing ) after argument list`
- 无法精确定位到具体文件和行号
- 可能是某个脚本文件的问题，也可能是浏览器内部错误

**影响分析:**
- 页面功能基本正常
- 但存在语法错误说明某个脚本可能没有正确加载/执行

**修复建议:**
- 逐一检查 JS 文件的语法
- 重点检查内联脚本
- 使用严格模式验证

---

### ⏳ Bug 4: StateManager 图片数量异常 - 待确认
**严重级别:** 🟡 P2 - 一般  
**页面:** 智能选片 (culling.html)

**问题描述:**
- StateManager.get('culling.images').length 返回 152
- 但页面网格中只有 20 张图片
- 可能是重复初始化或状态污染导致

**影响分析:**
- 页面显示正常，功能可用
- 但内部状态不一致可能导致潜在问题

**修复建议:**
- 检查 StateManager 初始化逻辑
- 检查是否有重复调用 setImages
- 清理旧的 localStorage 数据

---

## 架构改进建议

### 1. 统一 Arena 状态管理
**当前:** 内联脚本 + ArenaManager 两套独立逻辑  
**建议:** 统一使用 ArenaManager，内联脚本只负责 UI 渲染和事件绑定

### 2. 增强错误边界
**当前:** 部分函数缺少错误处理  
**建议:** 为所有异步操作添加 try-catch，失败时优雅降级

### 3. 状态初始化幂等性
**当前:** StateManager 可能被多次初始化  
**建议:** 添加初始化标记，确保只初始化一次

### 4. 模块化内联脚本
**当前:** arena.html 和 workflow.html 中有大量内联脚本  
**建议:** 抽取到独立的 JS 文件中，便于维护和测试

---

## 修复验证计划

Stage 4 将验证以下内容:
1. ✅ 工作流错误处理修复验证
2. ⏳ ArenaManager 集成（如修复）
3. ⏳ 回归测试核心功能
4. ⏳ 完整业务闭环回归
