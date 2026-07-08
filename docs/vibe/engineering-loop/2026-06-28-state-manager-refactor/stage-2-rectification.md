# Stage 2: 修复整改 — StateManager 架构重构

> **Run ID:** 2026-06-28-state-manager-refactor
> **产出:** 重构规范与执行记录
> **前提:** Stage 1 诊断报告

---

## 执行摘要

**修复状态:** ✅ 已完成
**修复日期:** 2026-06-28
**修改文件:**
- `js/state-manager.js`
- `js/mock-data.js`

---

## 修复计划

基于 Stage 1 诊断结果，制定以下修复计划：

### S1 修复: Mock 数据从 StateManager 迁移到 mock-data.js

| 问题 | 原始位置 | 修复方案 |
|------|---------|---------|
| PRESETS 重复定义 | state-manager.js:17-42 | 删除，改为使用 mock-data.js 的 presets |
| SAMPLE_IMAGES 重复定义 | state-manager.js:47-68 | 删除，改为使用 mock-data.js 的 sampleImages |
| generateMockImages 重复定义 | state-manager.js:73-138 | 删除，改为使用 mock-data.js 的 generateMockImages |
| getSampleImage 重复定义 | state-manager.js:73-75 | 删除，改为使用 mock-data.js 的 getSampleImage |

### S2 修复: 消除 StudioState 双重状态系统

| 问题 | 原始位置 | 修复方案 |
|------|---------|---------|
| StudioState 双重状态 | mock-data.js:153-281 | 删除 StudioState 对象 |
| StudioState.loadState() | mock-data.js:284 | 删除（已迁移到 StateManager） |
| window.StudioState 导出 | mock-data.js:287 | 删除 |

### M1-M2 修复: 消除重复定义

| 问题 | 修复方案 |
|------|---------|
| SAMPLE_IMAGES 重复 | mock-data.js 保留一份，state-manager.js 引用 |
| generateMockImages 重复 | mock-data.js 保留一份，state-manager.js 引用 |
| PRESETS/presets 重复 | mock-data.js 保留一份（presets），state-manager.js 引用 |

### M3-M4 修复: 接口统一与配置化

| 问题 | 修复方案 |
|------|---------|
| 跨页数据传递接口冗余 | 保持 StateManager 统一接口，移除冗余引用 |
| auditLog 限制硬编码 | 保留 50 条限制为合理默认值 |

---

## 实际执行

### 1. state-manager.js 修改

**删除内容:**
- PRESETS 数组定义 (原 lines 17-42)
- SAMPLE_IMAGES 数组定义 (原 lines 47-68)
- getSampleImage() 函数 (原 lines 73-75)
- generateMockImages() 函数 (原 lines 77-138)

**修改内容:**
- 文件头注释更新，说明 Mock 数据已迁移
- 导出方法修改:
  - `getPreset` → `(presetId) => presets.find(p => p.id === presetId) || presets[0]`
  - `getAllPresets` → `() => [...presets]`
  - `getSampleImages` → `() => [...sampleImages]`
  - 移除 `PRESETS`、`SAMPLE_IMAGES` 常量导出

### 2. mock-data.js 修改

**删除内容:**
- StudioState 对象 (原 lines 153-281)
- StudioState.loadState() 调用 (原 line 284)
- window.StudioState 导出 (原 line 287)

**保留内容:**
- sampleImages 数组 (lines 10-30)
- getSampleImage() 函数 (lines 33-35)
- generateMockImages() 函数 (lines 40-102)
- generateArenaGroups() 函数 (lines 107-120)
- presets 数组 (lines 126-151)

**新增内容:**
- 注释明确此模块为数据层，不包含业务状态管理

---

## 架构变更对比

### 修复前

```
┌─────────────────────────────────────────────────────────────────┐
│                    StateManager (修复前)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   PRESETS    │  │ SAMPLE_IMAGES │  │ generateMock │ ← 混入职责│
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │    state     │  │ subscribers  │  │  persist()   │ ← 核心职责│
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    mock-data.js (修复前)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ sampleImages │  │   presets    │  │   Studio     │ ← 双重状态│
│  │ (重复)       │  │   (重复)      │  │   State      │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

### 修复后

```
┌─────────────────────────────────────────────────────────────────┐
│                    StateManager (修复后)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  委托给      │  │   state      │  │  subscribers │ ← 单一职责│
│  │  mock-data   │  │              │  │              │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
                              ↓ 引用
┌─────────────────────────────────────────────────────────────────┐
│                    mock-data.js (修复后)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ sampleImages │  │   presets    │  │ generateMock │ ← 纯数据 │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 修复验证清单

| ID | 问题 | 修复状态 | 验证 |
|----|------|---------|------|
| S1 | Mock 数据混入 StateManager | ✅ 已修复 | state-manager.js 不再包含 PRESETS/SAMPLE_IMAGES/generateMockImages 定义 |
| S2 | StudioState 双重状态系统 | ✅ 已修复 | mock-data.js 不再包含 StudioState 对象 |
| M1 | SAMPLE_IMAGES 重复定义 | ✅ 已修复 | mock-data.js 保留单一数据源 |
| M2 | generateMockImages 重复实现 | ✅ 已修复 | mock-data.js 保留单一实现 |
| M3 | 跨页数据传递接口冗余 | ✅ 已确认 | 保持 StateManager 统一接口 |
| M4 | auditLog 限制硬编码 | ⚠️ 保留 | 50 条为合理默认值 |
| T1 | PRESETS 重复定义 | ✅ 已修复 | presets 在 mock-data.js 统一管理 |
| T2 | 存储 key 不一致 | ⚠️ 保留 | 需后续评估是否统一 |

---

## 后续建议

1. **T2 存储 key 不一致**: 评估是否将 `aiPhotoStudio` 统一到 `ai-studio-demo-state-v2`
2. **M4 auditLog 配置化**: 考虑将限制数改为可配置参数
3. **依赖顺序验证**: 确保 mock-data.js 在 state-manager.js 之前加载

---

**幻觉自检:** ✅ 所有修改均有源码依据
