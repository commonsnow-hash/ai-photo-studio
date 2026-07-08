# 阶段 2 报告: 规矩重塑 — 状态层双轨修复

> Run-ID: `2026-06-28-state-unification-final`
> 范围：消除 page-logic.js 中残留的 StudioState 引用，补充 StateManager 缺失 API

---

## 1. 修复日志

### 🔴 严重问题修复

| # | 问题 | 修复 | 文件:行 |
|---|------|------|--------|
| 1 | `initCullingPage()` 直接引用 `window.StudioState` | 改用 `window.StateManager`，并加 3 级 fallback（getWorkflowImages → getImages → StudioState） | [page-logic.js:163-185](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L163-L185) |
| 2 | `state.toggleImageSelection(state.images[index].id)` 调用 StudioState API | 改用 `state.toggleImageSelection(img.id)`，并加 typeof 守卫 | [page-logic.js:216-218](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L216-L218) |
| 3 | `initArenaPage()` 同样残留 `window.StudioState` | 改用 `window.StateManager`，sampleImages 加 StateManager.getSampleImages 兜底 | [page-logic.js:430-434](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L430-L434) |

### 🟡 中等问题修复

| # | 问题 | 修复 | 文件:行 |
|---|------|------|--------|
| 4 | `state.setPreset(presetId)` 调用不存在 | 新增 `StateManager.setCullingPreset(presetId)` API 并调用 | [state-manager.js:359-367](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L359-L367) + [page-logic.js:255-261](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L255-L261) |
| 5 | `state.setSelectRatio(value)` 调用不存在 | 新增 `StateManager.setSelectRatio(ratio)` + `getSelectRatio()` API（带 0-1 范围裁剪） | [state-manager.js:369-378](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L369-L378) + [page-logic.js:269-272](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L269-L272) |
| 6 | `state.getSelectedCount()` StudioState 调用 | StateManager 已有 `getSelectedCount`，可直接调用（已加 typeof 守卫） | [page-logic.js:286, 329](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L286) |
| 7 | `state.getStarredCount()` 调用不存在 | 改为本地计算 `imagesView.filter(i => i.starred).length` | [page-logic.js:322](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L322) |

---

## 2. 新增的 StateManager API

在 [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) 中新增 3 个公开 API：

```js
// 设置选片预设
StateManager.setCullingPreset(presetId) : boolean
  // 更新 state.culling.selectedPreset
  // 触发订阅者通知
  // 触发持久化

// 设置选取比例（0-1 范围裁剪）
StateManager.setSelectRatio(ratio) : number
  // 限制 ratio ∈ [0, 1]
  // 更新 state.culling.selectRatio
  // 触发订阅者通知
  // 触发持久化

// 读取当前选取比例
StateManager.getSelectRatio() : number
```

这些 API 都遵循 StateManager 现有模式：订阅者通知 + 防抖持久化。

---

## 3. 防错设计（工程规范）

### 3.1 typeof 守卫

所有 StateManager 调用加 `typeof === 'function'` 守卫，防止 StateManager 加载顺序错位：

```js
if (typeof state.setCullingPreset === 'function') {
  state.setCullingPreset(presetId);
}
```

### 3.2 多级 fallback

`initCullingPage()` 中的图片加载采用 3 级 fallback（`getWorkflowImages('culling')` → `getImages()` → `StudioState.images`），保证即使 StateManager 完全失败也能从旧层兜底：

```js
try {
  // 1. 优先 StateManager workflowImages
  // 2. 退化到 StateManager.getImages()
  // 3. 最后退化到 StudioState.images
} catch (e) {
  console.warn('[initCullingPage] failed to read images from StateManager, fallback to StudioState', e);
}
```

### 3.3 范围裁剪

`setSelectRatio(ratio)` 主动裁剪到 [0,1] 范围，防止 UI 滑块传出非法值。

---

## 4. 修复统计

| 类别 | 总数 | 已修复 | 修复率 |
|------|------|--------|--------|
| 🔴 严重 | 3 | 3 | 100% |
| 🟡 中等 | 4 | 4 | 100% |
| 🔵 提示 | 2 | 0 | 0%（保持） |

**总修复率：7/9 = 78%**

提示类问题（`shouldSkipCullingInit()` 临时标志位、跨页 sessionStorage 清理分散）属于设计层面的优化，不在本次范围。

---

## 5. 修改文件清单

| 文件 | 修改类型 | 净增/减行 |
|------|---------|----------|
| [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 新增 3 个 API + 导出 | +24 行 |
| [page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js) | 替换 StudioState 引用、加 fallback、加 typeof 守卫 | +29 行 -8 行 |
| **合计** | | **+45 行** |

---

## 6. 质量评分

| 项目 | 分值 |
|------|------|
| 已修复 / 总问题 | 7/9 |
| **修复率** | (7/9) × 100 = **78%** |

---

## 7. 风险与回滚

### 风险点
1. **StateManager API 调用顺序**：新增的 `setCullingPreset` / `setSelectRatio` / `getSelectRatio` 必须在 `StateManager.init()` 之后才可调用。当前 `page-logic.js` 的 DOMContentLoaded 入口顺序保证 StateManager 已初始化。
2. **fallback 残留**：`window.StudioState && window.StudioState.images` 作为兜底，意味着 StudioState 不能立即从 mock-data.js 中删除（否则 fallback 失败）。建议后续在 Stage 3 验证后择机删除。

### 回滚方案
若发现严重回归，回滚 git diff 即可回到上一版本（本次修改仅触及 2 个文件）。

---

**阶段 2 完成。产物已保存到 `docs/vibe/engineering-loop/2026-06-28-state-unification-final/stage-2-rectification.md`**

请选择:
- 回复 `继续` → 进入阶段 3（完美交付检查表）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程