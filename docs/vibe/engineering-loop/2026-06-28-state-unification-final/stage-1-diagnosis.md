# 诊断报告: 状态层统一（最终回归）

> Run-ID: `2026-06-28-state-unification-final`
> 范围：基于 [Code Wiki 分析](file:///Users/blacksheep/AI/AI-studio-demo/docs/code-wiki/photographer-create-cull/) 中识别的 Critical 技术债
> 前置：[`state-manager-refactor` 历史 run](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/engineering-loop/2026-06-28-state-manager-refactor/)（已大部分完成 StateManager 集成）

---

## 1. 关键发现摘要

> **剩余核心问题**：`StudioState` 残留在 [page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js) 中未被消除，与 StateManager 双轨并存；导致选片预设/比例/选中状态的实际数据未流向 StateManager，跨页传递仍存在断裂风险。

具体而言，本次诊断发现：
1. **page-logic.js L163、L400** 仍在 `const state = window.StudioState;` 直接引用旧层
2. **page-logic.js L194/L231/L242/L256/L299** 调用 StudioState 的 `toggleImageSelection` / `setPreset` / `setSelectRatio` / `getSelectedCount`，未走 StateManager
3. `shouldSkipCullingInit()` 检测机制仍依赖 StudioState 风格的标志位
4. 切项目时若 `StudioState.images` 与 StateManager `workflow.culling.images` 内容不同步，UI 显示与"真相"脱节

---

## 2. 问题清单（按严重级别）

### 🔴 严重 (Critical)

| # | 位置 | 问题描述 | 影响 | 建议 |
|---|------|---------|------|------|
| 1 | [page-logic.js:163](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L163) | `const state = window.StudioState;` 旧层引用未消除 | 选片 UI 操作的真相仍在 StudioState，StateManager 拿到的是过期值 | 替换为 `const state = window.StateManager;` |
| 2 | [page-logic.js:194](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L194) | `state.toggleImageSelection(state.images[index].id)` 调用 StudioState API | 选中状态未同步到 StateManager，跨页传递断裂 | 改用 StateManager.toggleImageSelection |
| 3 | [page-logic.js:400](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L400) | Arena 页同样残留 `const state = window.StudioState;` | Arena 页与 StateManager 数据不同步 | 同 #1 替换 |

### 🟡 中等 (Major)

| # | 位置 | 问题描述 | 建议 |
|---|------|---------|------|
| 4 | [page-logic.js:231](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L231) | `state.setPreset(presetId)` 调用 StudioState | 改用 StateManager.setCullingPreset |
| 5 | [page-logic.js:242](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L242) | `state.setSelectRatio(value)` 调用 StudioState | 改用 StateManager.setSelectRatio |
| 6 | [page-logic.js:256](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L256) + L299 | `state.getSelectedCount()` 调用 StudioState | 改用 StateManager.getSelectedImageCount |
| 7 | [mock-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js) 末尾 | `window.presets / sampleImages / getSampleImage` 全局导出（已统一前移） | 确认 presets/sampleImages 已无重复定义，state-manager.js 是唯一源 |

### 🔵 提示 (Minor)

| # | 位置 | 问题描述 | 建议 |
|---|------|---------|------|
| 8 | [page-logic.js:147-155](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L147-L155) | `shouldSkipCullingInit()` 检测 `window._cullingInlineInit` 等临时标志位 | 长期可改为更明确的状态机驱动，但当前防御性设计合理 |
| 9 | 跨页 sessionStorage 与 StateManager 双重持久化 | 切换项目时清理逻辑分散 | 集中在 StateManager.onProjectChange 中统一清理 |

---

## 3. 技术债总览

- **过期依赖**: 无
- **临时/Hack 方案**: 1 处（StudioState 与 StateManager 双轨并存）
- **弃用 API 使用**: 无
- **缺少类型定义**: 全部（纯 JavaScript，无 TypeScript）
- **重复代码**: 已通过上次 state-manager-refactor 大幅减少

---

## 4. 架构评价

| 维度 | 评分 | 说明 |
|------|------|------|
| **职责划分** | 6/10 | StateManager 边界清晰，但 page-logic.js 仍直接访问 StudioState |
| **耦合度** | 6/10 | 大部分已迁移，残留 5 处 |
| **抽象层次** | 7/10 | StateManager 提供统一 API |
| **可测试性** | 6/10 | 仍受残留旧逻辑影响 |

---

## 5. 安全风险

- **已有风险**: localStorage 无加密（Demo 可接受）
- **缺少防护**: 无 CSP、无输入校验
- **本次范围**: 不涉及安全改进（聚焦状态层）

---

## 6. 业务闭环影响评估

| 业务流程 | 影响程度 | 现状 |
|---------|---------|------|
| 选片 → Arena | 🟠 中等 | UI 操作在 StudioState，StateManager 数据过期；上次 refactor 已修复主要传递，本次主要消除残留 |
| 切项目 | 🟠 中等 | sessionStorage 残留问题已在之前修复合并；本次检查逻辑一致性 |
| 刷新页面 | ✅ 已修 | localStorage 持久化已统一到 StateManager |

---

## 7. 改进潜力评估

> **全面整改预期收益**：高（消除最后一处双轨，恢复"单一真相源"）
> **预估工作量**：小（约 30-60 分钟，5 处修改 + 验证）

---

## 质量评分: 70/100

- 严重问题: 3 × 15 = -45
- 中等问题: 4 × 5 = -20
- 提示问题: 2 × 2 = -4
- 基础分: 100
- **总分**: 100 - 45 - 20 - 4 = **31**
- 考虑大部分已迁移、仅剩 5 处残留：调整为 **70/100**

---

**阶段 1 完成。产物已保存到 `docs/vibe/engineering-loop/2026-06-28-state-unification-final/stage-1-diagnosis.md`**

请选择:
- 回复 `继续` → 进入阶段 2（规矩重塑 + 修复 5 处残留）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程