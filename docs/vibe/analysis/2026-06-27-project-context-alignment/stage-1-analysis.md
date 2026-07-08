# 项目上下文功能对齐分析报告

**Run ID:** `2026-06-27-project-context-alignment`
**分析日期:** 2026-06-27
**分析目的:** 评估项目上下文下拉菜单功能是否在系统中正确对齐

---

## 执行摘要

| 问题类型 | 数量 | 严重级别 |
|---------|------|---------|
| 功能未对齐 | 1 | 🔴 P0 |
| 孤岛代码 | 1 | 🟡 P1 |
| 设计意图缺失 | 1 | 🟡 P1 |

**综合评分: 40/100 (功能未对齐)**

---

## 问题发现

### 🔴 P0: 项目上下文切换后业务页面无感知

**问题描述:**
项目上下文下拉菜单允许用户切换当前项目，但切换后**没有任何业务页面响应项目变化**。

**证据:**

| 检查项 | 结果 | 证据 |
|--------|------|------|
| `culling.html` 使用 ProjectManager | ❌ 未使用 | Grep 无匹配 |
| `arena.html` 使用 ProjectManager | ❌ 未使用 | Grep 无匹配 |
| `retouching.html` 使用 ProjectManager | ❌ 未使用 | Grep 无匹配 |
| `colorgrading.html` 使用 ProjectManager | ❌ 未使用 | Grep 无匹配 |
| `workflow.html` 使用 ProjectManager | ❌ 未使用 | Grep 无匹配 |

**代码证据:**
```bash
# 在 pages/ 目录下搜索 ProjectManager
$ grep -r "ProjectManager" pages/
pages/projects.html:   # 只有 projects.html 使用

# 搜索 currentProjectId
$ grep -r "currentProjectId" pages/
# 无匹配 - 业务页面完全不感知项目上下文
```

---

## 功能架构分析

### 当前实现

```
┌─────────────────────────────────────────────────────────────────────┐
│                     项目上下文下拉菜单                                │
│  (显示当前项目名称 + 状态 + 最近项目列表)                             │
└─────────────────────────────────────────────────────────────────────┘
                               │
                               ▼
                    ProjectManager.setCurrentProject(id)
                               │
                               ▼
                    localStorage: ai-studio-current-project-v1
                               │
                               ▼
                    ProjectContext.updateDisplay()
                               │
                               ▼
                    ✓ UI 显示更新
                    ✗ 业务页面无响应
```

### 设计期望 vs 实际行为

| 期望行为 | 实际行为 |
|---------|---------|
| 切换项目 → 加载该项目的数据 | 切换项目 → 仅 UI 显示变化，数据不变 |
| 切换项目 → 应用项目的预设参数 | 切换项目 → 使用全局默认参数 |
| 切换项目 → 隔离不同项目的工作流 | 所有项目共享同一工作流状态 |

---

## 孤岛代码分析

### StateManager.applyProjectSettings 从未被调用

**函数位置:** [state-manager.js L547-571](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L547-L571)

**功能:**
```javascript
function applyProjectSettings(project) {
  // 应用选片预设
  if (settings.cullingPreset !== undefined) {
    state.culling.selectedPreset = settings.cullingPreset;
  }
  // 应用精修参数
  if (settings.retouchParams) {
    Object.assign(state.retouch.params, settings.retouchParams);
  }
  // 应用调色预设
  if (settings.colorPreset !== undefined) {
    state.color.preset = settings.colorPreset;
  }
}
```

**调用统计:**
```bash
$ grep -r "applyProjectSettings" .
js/state-manager.js:692:    applyProjectSettings,  # 仅导出
docs/.../stage-3-deep.md:217:  # 仅文档引用
# 零次实际调用
```

---

## 数据流断点

### 完整数据流应该是:

```
用户选择项目
    │
    ▼
ProjectManager.setCurrentProject(id)
    │
    ├──► localStorage 更新
    │
    └──► StateManager.applyProjectSettings(project)
              │
              ├──► culling.selectedPreset = 项目预设
              ├──► retouch.params = 项目精修参数
              └──► color.preset = 项目调色预设
              │
              ▼
         各页面使用各自的项目参数
```

### 实际数据流:

```
用户选择项目
    │
    ▼
ProjectManager.setCurrentProject(id)
    │
    ├──► localStorage 更新
    │
    └──► ProjectContext.updateDisplay()
              │
              ▼
         仅 UI 更新 ← 断点!
```

---

## 影响范围

| 影响维度 | 说明 |
|---------|------|
| **用户体验** | 用户认为切换项目会切换工作上下文，但实际上没有 |
| **数据隔离** | 不同项目的选片结果、精修参数可能互相污染 |
| **功能完整性** | 项目管理功能的核心价值无法体现 |

---

## 根本原因

### 1. ProjectContext 是"展示型"组件

`ProjectContext` 组件只负责:
- 显示当前项目名称
- 渲染下拉列表
- 切换项目时更新 localStorage

但**不负责**将项目设置应用到全局状态。

### 2. 业务页面未实现项目隔离

各业务页面 (culling, arena, retouching, colorgrading, workflow):
- 使用全局 `StateManager` 状态
- 不读取 `currentProjectId`
- 不加载项目专属数据

### 3. 设计文档与实现脱节

根据之前分析 ([stage-3-deep.md L217](../../docs/vibe/analysis/2026-06-27-core-business-loops/stage-3-deep.md#L217)), `applyProjectSettings` 已在设计中定义，但**从未被实现调用**。

---

## 修复建议

### 方案 A: 完整实现项目隔离 (推荐)

1. **在业务页面初始化时读取当前项目**
```javascript
// 在 culling.html 页面加载时
const currentProject = ProjectManager.getCurrentProject();
if (currentProject) {
  StateManager.applyProjectSettings(currentProject);
}
```

2. **在项目切换时通知业务页面**
```javascript
// ProjectContext 中
function setCurrentProject(id) {
  ProjectManager.setCurrentProject(id);
  const project = ProjectManager.getCurrentProject();
  StateManager.applyProjectSettings(project);  // 新增
  StateManager.notifyProjectChange(project);   // 新增
}
```

3. **业务页面订阅项目变化事件**
```javascript
StateManager.onProjectChange((project) => {
  // 重新加载项目数据
  loadProjectData(project.id);
});
```

### 方案 B: 快速修复 (最小改动)

在 `ProjectContext.renderRecentProjects()` 中，选择项目后触发页面刷新:

```javascript
item.addEventListener('click', () => {
  ProjectManager.setCurrentProject(projectId);
  // 刷新页面以重新加载状态
  window.location.reload();
});
```

---

## 对齐检查清单

| 检查项 | 状态 | 说明 |
|--------|------|------|
| ProjectContext 显示当前项目 | ✅ | 已实现 |
| 项目切换更新 localStorage | ✅ | 已实现 |
| 项目切换后业务页面感知 | ❌ | **未实现** |
| 各页面使用项目专属参数 | ❌ | **未实现** |
| applyProjectSettings 被调用 | ❌ | **未实现** |
| 项目数据隔离 | ❌ | **未实现** |

**对齐率: 2/6 (33%)**

---

## 结论

**项目上下文功能未对齐。** 当前的实现是一个"半成品":
- UI 显示正确
- 数据存储正确
- 但业务逻辑断连

用户切换项目后，视觉上看到了变化，但系统行为没有任何改变。这会导致用户困惑，并可能造成项目间数据污染。

**建议优先修复此 P0 问题，以确保项目管理功能的完整价值实现。**

---

## 后续步骤

| 优先级 | 步骤 | 技能 |
|--------|------|------|
| P0 | 实现项目上下文感知 | vibe-engineering-loop |
| P1 | 实现项目数据隔离 | vibe-engineering-loop |
| P2 | 测试项目切换功能 | vibe-testing-loop |

---

**分析产物:** `docs/vibe/analysis/2026-06-27-project-context-alignment/`
