# Stage 3: 问题修复

## 修复清单

### 问题 1: 示例项目缺少 settings 配置 ⚠️ 轻微
- **状态**: ✅ 已修复
- **严重级别**: 🟢 轻微
- **现象**: 切换项目后，精修参数和调色参数没有变化
- **原因**: 示例项目的 `settings` 对象中没有 `retouchParams`、`colorPreset`、`colorParams` 等字段

**修复内容**:

#### 1.1 更新 `initSampleData()` 函数
为三个示例项目添加了完整的 settings 配置：

**张晨 & 李薇 婚礼跟拍**（婚礼场景）:
```javascript
settings: {
  cullingPreset: 'score-based',
  retouchParams: {
    smoothStrength: 0.6,
    whitenStrength: 0.5,
    blemishSensitivity: 0.4,
    enhanceSharpness: 0.3,
    codeformerFidelity: 0.8,
    wbTemperature: 0.15,
    wbTint: 0.05
  },
  colorPreset: 'warm',
  colorParams: {
    strength: 0.6,
    skinProtect: 0.8,
    neutralProtect: 0.3,
    localConsistency: 0.6
  }
}
```

**王小姐 个人写真**（人像场景）:
```javascript
settings: {
  cullingPreset: 'portrait-optimized',
  retouchParams: {
    smoothStrength: 0.8,
    whitenStrength: 0.7,
    blemishSensitivity: 0.6,
    enhanceSharpness: 0.2,
    codeformerFidelity: 0.9,
    wbTemperature: -0.1,
    wbTint: 0
  },
  colorPreset: 'soft',
  colorParams: {
    strength: 0.4,
    skinProtect: 0.9,
    neutralProtect: 0.5,
    localConsistency: 0.8
  }
}
```

**2026 春季新品发布会**（商业场景）:
```javascript
settings: {
  cullingPreset: 'commercial',
  retouchParams: {
    smoothStrength: 0.3,
    whitenStrength: 0.4,
    blemishSensitivity: 0.3,
    enhanceSharpness: 0.7,
    codeformerFidelity: 0.6,
    wbTemperature: 0,
    wbTint: 0
  },
  colorPreset: 'vibrant',
  colorParams: {
    strength: 0.8,
    skinProtect: 0.5,
    neutralProtect: 0.2,
    localConsistency: 0.4
  }
}
```

#### 1.2 更新 `upgradeExistingProjects()` 函数
- 添加了 `projectUpgradeMap` 来存储每个项目的完整升级配置
- 添加了 settings 升级逻辑：如果项目缺少 `retouchParams` 或 `colorParams`，自动补充

#### 1.3 更新 `createProjectInternal()` 调用
- 添加了 `settings: p.settings` 参数

**修改文件**: `js/modules/project-manager.js`

---

### 问题 2: StateManager 未处理 colorParams ⚠️ 轻微
- **状态**: ✅ 已修复
- **严重级别**: 🟢 轻微
- **现象**: 即使项目有 colorParams 设置，也不会被应用

**修复内容**:

在 `applyProjectSettings()` 函数中添加了 `colorParams` 的处理：

```javascript
if (settings.colorParams && typeof settings.colorParams === 'object') {
  Object.assign(state.color.params, settings.colorParams);
  notifySubscribers('color.params', deepClone(state.color.params), null);
}
```

**修改文件**: `js/state-manager.js`

---

### 版本号更新
所有 HTML 页面更新了以下脚本版本号：
- `project-manager.js`: `20260628-fix1` → `20260628-fix2`
- `state-manager.js`: `20260628-fix1` → `20260628-fix2`

**修改文件**:
- `pages/workflow.html`
- `pages/culling.html`
- `pages/arena.html`
- `pages/retouching.html`
- `pages/colorgrading.html`
- `pages/projects.html`

---

## 关于问题 "批量工作流页面切换项目后内容变化不明显"

经过分析，这个不是 bug，而是设计如此：
- Workflow 页面的 `listenProjectChange` 只做了两件事：
  1. 调用 `StateManager.applyProjectSettings(project)`
  2. 显示 toast 提示
- Workflow 页面没有显示项目名称/客户名称的 UI 元素
- Workflow 页面的主要功能是批量处理，不需要随项目变化而更新页面内容

**建议**: 如果未来需要在 workflow 页面显示项目相关信息，可以在 UI 中添加相应元素，并监听 `projectchanged` 事件来更新。

---

## 修复验证计划

1. 清除浏览器缓存
2. 访问任意业务页面（加载新脚本）
3. 切换项目
4. 验证精修参数和调色参数是否更新
5. 验证其他页面状态是否正确

---

## 修复统计

| 指标 | 数值 |
|------|------|
| 修复问题数 | 2 |
| 修改文件数 | 8 |
| 代码行变更 | ~150 行 |
| 严重问题修复 | 0 |
| 中等问题修复 | 0 |
| 轻微问题修复 | 2 |
