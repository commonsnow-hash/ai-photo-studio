# Stage 1: 深度排查 — StateManager 架构诊断

> **Run ID:** 2026-06-28-state-manager-refactor
> **产出:** 四维诊断报告
> **关联:** [系统分析](../analysis/2026-06-28-batch-workflow/stage-3-deep.md)

---

## 执行摘要

**目标模块:** StateManager (`js/state-manager.js`)
**系统类型:** Web (多页应用)
**任务范围:** 功能模块 + 技术实现

**诊断结论:** StateManager 存在**三重架构问题**：
1. Mock 数据混入状态管理（违反单一职责）
2. StudioState 双重状态系统共存（数据一致性风险）
3. 跨页数据传递接口冗余（workflowImages vs DataBridge）

**健康度评分:** 100 - 严重×2×15 = 70分

---

## 维度 A: 代码质量分析

### A.1 内聚性评估

| 职责 | 文件位置 | 问题 |
|------|---------|------|
| 状态管理 | `state-manager.js:423-534` | ✅ 核心职责 |
| 持久化 | `state-manager.js:317-360` | ✅ 核心职责 |
| 订阅发布 | `state-manager.js:446-453` | ✅ 核心职责 |
| Mock 数据生成 | `state-manager.js:73-138` | ❌ 应迁移到 mock-data.js |
| 预设配置 | `state-manager.js:17-42` | ❌ 应迁移到 mock-data.js |
| 样本图片资源 | `state-manager.js:47-68` | ❌ 应迁移到 mock-data.js |

**证据:**
- `state-manager.js:17-42` — PRESETS 数组定义
- `state-manager.js:47-68` — SAMPLE_IMAGES 数组定义
- `state-manager.js:73-138` — generateMockImages() 函数

### A.2 耦合度评估

**高耦合问题:**

| 耦合类型 | 位置 | 问题描述 |
|---------|------|---------|
| 全局单例 | `state-manager.js:6` | StateManager 是全局 IIFE，强制单一实例 |
| 隐式依赖 | `state-manager.js:640-692` | handleStorageEvent 依赖 localStorage |
| 魔法数字 | `state-manager.js:559` | auditLog 限制 50 条，无配置化 |
| 重复实现 | `mock-data.js:9-30` vs `state-manager.js:47-68` | SAMPLE_IMAGES 重复定义 |

### A.3 命名一致性

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 存储 Key 命名 | ⚠️ | StateManager: `ai-studio-demo-state-v2`, StudioState: `aiPhotoStudio` |
| 状态属性命名 | ⚠️ | StudioState 用 `processingPhase`，StateManager 用 `engineState` |
| 方法命名 | ✅ | get/set/update 范式一致 |

---

## 维度 B: 架构合理性分析

### B.1 StateManager 模块边界（当前）

```
┌─────────────────────────────────────────────────────────────────┐
│                    StateManager (现状)                            │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   PRESETS    │  │ SAMPLE_IMAGES │  │ generateMock │ ← Mock数据│
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │    state     │  │ subscribers  │  │  persist()   │ ← 核心职责│
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  workflowImg │  │  DataBridge  │  │ crossPageSync│ ← 跨页传递│
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

### B.2 StudioState 双重状态系统

**StudioState 问题分析 (`mock-data.js:153-281`):**

```javascript
// mock-data.js 中的 StudioState
const StudioState = {
  images: generateMockImages(),  // ❌ 也在 StateManager 中
  arenaGroups: [...],            // ❌ 与 StateManager.arena 重复
  selectedPreset: 'wedding',     // ❌ 与 StateManager.culling.selectedPreset 重复
  selectRatio: 0.3,              // ❌ 与 StateManager.culling.selectRatio 重复
  
  toggleImageSelection() {...},  // ❌ 与 StateManager.toggleImageSelection 重复
  saveState() {...},             // ❌ 使用不同 localStorage key
  loadState() {...}              // ❌ 使用不同 localStorage key
};
```

**双重状态系统冲突点:**

| 功能 | StateManager | StudioState | 冲突 |
|------|-------------|-------------|------|
| 存储 Key | `ai-studio-demo-state-v2` | `aiPhotoStudio` | 不同步 |
| 图片选择 | `state.culling.images` | `StudioState.images` | 数据可能不一致 |
| 预设 | `state.culling.selectedPreset` | `StudioState.selectedPreset` | 可能不同步 |
| 持久化 | debounce 500ms | 即时写入 | 竞态条件 |

### B.3 跨页数据传递架构（现状）

```
┌─────────────────────────────────────────────────────────────────┐
│                     跨页数据传递（现状）                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  StateManager.workflowImages          DataBridge                │
│  ┌────────────────────────┐          ┌────────────────────────┐ │
│  │ culling: []            │          │ setSelectedImages()    │ │
│  │ arena: []              │    vs    │ setWinners()           │ │
│  │ retouch: []            │          │ setRetouchedImages()   │ │
│  │ color: []              │          │ setColorGradedImages() │ │
│  └────────────────────────┘          └────────────────────────┘ │
│                                                                  │
│  localStorage: ai-studio-demo-state-v2  sessionStorage/local   │
└─────────────────────────────────────────────────────────────────┘
```

**问题:**
1. `workflowImages` 仅存储 ID 数组（line 348-352），不是完整对象
2. DataBridge 和 StateManager.workflowImages 功能重叠
3. 跨页同步依赖 storage 事件，可能存在延迟

---

## 维度 C: 技术债分析

### C.1 严重技术债

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **S1** | Mock 数据混入 StateManager | `state-manager.js:17-138` | 违反单一职责，难以测试 |
| **S2** | StudioState 双重状态系统 | `mock-data.js:153-281` | 数据不一致风险 |

### C.2 中等技术债

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **M1** | SAMPLE_IMAGES 重复定义 | `mock-data.js:9-30` vs `state-manager.js:47-68` | 维护困难 |
| **M2** | generateMockImages 重复实现 | `mock-data.js:39-99` vs `state-manager.js:77-138` | 逻辑可能不一致 |
| **M3** | 跨页数据传递接口冗余 | workflowImages vs DataBridge | 增加认知负担 |
| **M4** | auditLog 限制硬编码 | `state-manager.js:559` | 50 条限制无配置化 |

### C.3 提示级问题

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **T1** | PRESETS 重复定义 | `mock-data.js:123-148` vs `state-manager.js:17-42` | 维护困难 |
| **T2** | 存储 key 不一致 | `ai-studio-demo-state-v2` vs `aiPhotoStudio` | 调试困难 |

---

## 维度 D: 潜在风险分析

### D.1 数据一致性风险

**场景:** 用户在多个标签页操作

```
标签页 A: StateManager.set('culling.images', [...]) 
         → localStorage.setItem('ai-studio-demo-state-v2', ...)
         
标签页 B: StudioState.toggleImageSelection(id)
         → localStorage.setItem('aiPhotoStudio', ...)
         
结果: 两个 localStorage key 不同步
```

### D.2 内存泄漏风险

| 位置 | 问题 | 风险 |
|------|------|------|
| `state-manager.js:11` | subscribers Map 持续增长 | 未清理的订阅者 |
| `state-manager.js:559` | auditLog 数组无界增长 | 50 条限制但未强制 |

### D.3 状态恢复风险

**restore() 方法问题 (`state-manager.js:362-410`):**

```javascript
// line 391-402: 仅恢复 ID，不恢复完整对象
if (data.workflowImages.culling && Array.isArray(data.workflowImages.culling)) {
  state.workflowImages.culling = data.workflowImages.culling.map(id => ({ id }));
  // ⚠️ 只保留了 id，丢失了其他字段
}
```

---

## 问题汇总

### 严重问题 (🔴 ×2)

| ID | 问题 | 证据 |
|----|------|------|
| S1 | Mock 数据混入 StateManager | `state-manager.js:17-138` |
| S2 | StudioState 双重状态系统 | `mock-data.js:153-281` |

### 中等问题 (⚠️ ×4)

| ID | 问题 | 证据 |
|----|------|------|
| M1 | SAMPLE_IMAGES 重复定义 | `mock-data.js:9-30`, `state-manager.js:47-68` |
| M2 | generateMockImages 重复实现 | `mock-data.js:39-99`, `state-manager.js:77-138` |
| M3 | 跨页数据传递接口冗余 | workflowImages vs DataBridge |
| M4 | auditLog 限制硬编码 | `state-manager.js:559` |

### 提示级问题 (💡 ×2)

| ID | 问题 | 证据 |
|----|------|------|
| T1 | PRESETS 重复定义 | `mock-data.js:123-148`, `state-manager.js:17-42` |
| T2 | 存储 key 不一致 | 不同 localStorage key |

---

## 下一步建议

**Stage 2 将执行:**
1. 将 Mock 数据（PRESETS、SAMPLE_IMAGES、generateMockImages）迁移到 mock-data.js
2. 消除 StudioState 双重状态系统，统一使用 StateManager
3. 清理跨页数据传递接口，统一 workflowImages 接口
4. 制定工程规范防止问题再犯

---

**幻觉自检:** ✅ 所有论断均有源码引用支撑
